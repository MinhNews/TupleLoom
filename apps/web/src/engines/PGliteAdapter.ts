import type { PGlite } from '@electric-sql/pglite';
import { splitSqlStatements } from '@/core/sql/querySplitter';
import type { EngineInitInfo, IDatabaseEngine, QueryResultSet } from '@/core/types/engine';

/**
 * PostgreSQL WASM adapter powered by @electric-sql/pglite.
 * Uses IndexedDB (`idb://...`) in browsers so seeded rows & edits persist across F5 reloads,
 * and falls back to in-memory storage automatically in Node/Vitest environments.
 */
export class PGliteAdapter implements IDatabaseEngine {
  readonly engineType = 'postgresql' as const;
  readonly displayName = 'PostgreSQL (PGlite)';

  private db: PGlite | null = null;
  private version = 'PostgreSQL (PGlite)';
  private readonly storageUri: string | undefined;

  constructor(storageKey = 'tupleloom-pg-v1') {
    this.storageUri =
      typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined'
        ? `idb://${storageKey}`
        : undefined;
  }

  async init(): Promise<EngineInitInfo> {
    if (this.db) {
      return { version: this.version, initTimeMs: 0 };
    }

    const start = performance.now();
    const { PGlite: PGliteCtor } = await import('@electric-sql/pglite');
    const instance = this.storageUri
      ? await PGliteCtor.create(this.storageUri)
      : await PGliteCtor.create();

    const verRes = await instance.query<{ version: string }>('SELECT version() AS version;');
    const rawVersion = verRes.rows[0]?.version ?? 'PostgreSQL WASM';
    this.version = rawVersion.split(' on ')[0] ?? rawVersion;
    this.db = instance;

    return {
      version: this.version,
      initTimeMs: Math.round(performance.now() - start),
    };
  }

  private requireDb(): PGlite {
    if (!this.db) {
      throw new Error('PostgreSQL engine is not initialized. Call init() first.');
    }
    return this.db;
  }

  async executeStatement(sql: string): Promise<QueryResultSet> {
    const db = this.requireDb();
    const start = performance.now();
    const result = await db.query<Record<string, unknown>>(sql);
    const durationMs = Number((performance.now() - start).toFixed(2));

    const columns = result.fields.map((f) => f.name);
    const rows = result.rows ?? [];

    return {
      statement: sql,
      columns,
      rows,
      rowCount: rows.length,
      affectedRows: result.affectedRows,
      durationMs,
      command: extractCommandWord(sql),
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
    const db = this.requireDb();
    await db.exec('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  }

  async dispose(): Promise<void> {
    if (this.db) {
      await this.db.close();
      this.db = null;
    }
  }
}

function extractCommandWord(sql: string): string {
  const cleaned = sql
    .replace(/^\s*(--[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*/g, '')
    .trim();
  return cleaned.split(/\s+/)[0]?.toUpperCase() ?? 'SQL';
}
