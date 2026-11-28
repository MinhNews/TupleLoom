import { del as idbDel, get as idbGet, set as idbSet } from 'idb-keyval';
import type { Database, SqlJsStatic } from 'sql.js';
import { splitSqlStatements } from '@/core/sql/querySplitter';
import type { EngineInitInfo, IDatabaseEngine, QueryResultSet } from '@/core/types/engine';

const IDB_SQLITE_KEY = 'tupleloom-sqlite-v1';
const MUTATING_SQL_RE = /^(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|REPLACE|TRUNCATE)\b/i;

/**
 * SQLite WASM adapter powered by sql.js.
 * Loads sql-wasm.wasm locally via Vite asset URL (100% offline, no external CDN)
 * and persists the binary database cleanly to IndexedDB across page reloads.
 */
export class SQLiteAdapter implements IDatabaseEngine {
  readonly engineType = 'sqlite' as const;
  readonly displayName = 'SQLite (WASM)';

  private readonly persistEnabled: boolean;
  private sqlJs: SqlJsStatic | null = null;
  private db: Database | null = null;
  private version = 'SQLite WASM';
  private persistTimer: number | null = null;

  constructor(options: { persist?: boolean } = { persist: true }) {
    this.persistEnabled = options.persist ?? true;
  }

  private shouldPersist(): boolean {
    return (
      this.persistEnabled &&
      typeof window !== 'undefined' &&
      typeof window.indexedDB !== 'undefined'
    );
  }

  private schedulePersist(): void {
    if (!this.shouldPersist()) return;
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
    }
    this.persistTimer = window.setTimeout(() => {
      this.persistTimer = null;
      void this.flushPersistence();
    }, 250);
  }

  async flushPersistence(): Promise<void> {
    if (!this.shouldPersist() || !this.db) return;
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    try {
      const bytes = this.db.export();
      await idbSet(IDB_SQLITE_KEY, bytes);
    } catch {
      // Ignore IndexedDB quota/private-mode errors gracefully
    }
  }

  async init(): Promise<EngineInitInfo> {
    if (this.db) {
      return { version: this.version, initTimeMs: 0 };
    }

    const start = performance.now();
    const [{ default: initSqlJs }, wasmUrlMod] = await Promise.all([
      import('sql.js'),
      import('sql.js/dist/sql-wasm.wasm?url'),
    ]);

    const SQL = await initSqlJs({
      locateFile: () => wasmUrlMod.default,
    });

    let savedBytes: Uint8Array | undefined;
    if (this.shouldPersist()) {
      try {
        const stored = await idbGet<Uint8Array>(IDB_SQLITE_KEY);
        if (stored instanceof Uint8Array && stored.byteLength > 0) {
          savedBytes = stored;
        }
      } catch {
        // Start fresh if IndexedDB read fails
      }
    }

    const instance = savedBytes ? new SQL.Database(savedBytes) : new SQL.Database();
    instance.run('PRAGMA foreign_keys = ON;');

    const verExec = instance.exec('SELECT sqlite_version() AS version;');
    const verVal = verExec[0]?.values[0]?.[0];
    this.version = typeof verVal === 'string' ? `SQLite ${verVal}` : 'SQLite WASM';

    this.sqlJs = SQL;
    this.db = instance;

    return {
      version: this.version,
      initTimeMs: Math.round(performance.now() - start),
    };
  }

  private requireDb(): Database {
    if (!this.db) {
      throw new Error('SQLite engine is not initialized. Call init() first.');
    }
    return this.db;
  }

  async executeStatement(sql: string): Promise<QueryResultSet> {
    const db = this.requireDb();
    const start = performance.now();
    const execResults = db.exec(sql);
    const durationMs = Number((performance.now() - start).toFixed(2));
    const command = extractCommandWord(sql);

    if (MUTATING_SQL_RE.test(command)) {
      this.schedulePersist();
    }

    const first = execResults[0];
    if (!first) {
      return {
        statement: sql,
        columns: [],
        rows: [],
        rowCount: 0,
        affectedRows: db.getRowsModified(),
        durationMs,
        command,
      };
    }

    const columns = first.columns;
    const rows: Record<string, unknown>[] = first.values.map((tuple) => {
      const record: Record<string, unknown> = {};
      columns.forEach((colName, idx) => {
        record[colName] = tuple[idx] ?? null;
      });
      return record;
    });

    return {
      statement: sql,
      columns,
      rows,
      rowCount: rows.length,
      durationMs,
      command,
    };
  }

  async executeScript(sql: string): Promise<QueryResultSet[]> {
    const statements = splitSqlStatements(sql);
    const results: QueryResultSet[] = [];
    for (const stmt of statements) {
      results.push(await this.executeStatement(stmt));
    }
    return results;
  }

  async reset(): Promise<void> {
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (this.shouldPersist()) {
      try {
        await idbDel(IDB_SQLITE_KEY);
      } catch {
        // Ignore IndexedDB cleanup errors
      }
    }
    if (this.db) {
      this.db.close();
      this.db = null;
    }
    if (this.sqlJs) {
      const instance = new this.sqlJs.Database();
      instance.run('PRAGMA foreign_keys = ON;');
      this.db = instance;
      return;
    }
    await this.init();
  }

  async dispose(): Promise<void> {
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  async exportBinary(): Promise<Uint8Array | null> {
    if (!this.db) return null;
    return this.db.export();
  }

  async importBinary(data: Uint8Array): Promise<void> {
    if (!this.sqlJs) {
      await this.init();
    }
    if (!this.sqlJs) return;
    if (this.db) {
      this.db.close();
    }
    const instance = new this.sqlJs.Database(data);
    instance.run('PRAGMA foreign_keys = ON;');
    this.db = instance;
    await this.flushPersistence();
  }
}

function extractCommandWord(sql: string): string {
  const cleaned = sql
    .replace(/^\s*(--[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*/g, '')
    .trim();
  return cleaned.split(/\s+/)[0]?.toUpperCase() ?? 'SQL';
}
