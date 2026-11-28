import type * as duckdbTypes from '@duckdb/duckdb-wasm';
import { del as idbDel, get as idbGet, set as idbSet } from 'idb-keyval';
import { splitSqlStatements } from '@/core/sql/querySplitter';
import type { EngineInitInfo, IDatabaseEngine, QueryResultSet } from '@/core/types/engine';

const IDB_DUCKDB_KEY = 'tupleloom-duckdb-v1';
const MUTATING_SQL_RE = /^(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|REPLACE|COPY|TRUNCATE)\b/i;

interface PersistedDuckTable {
  name: string;
  sql: string;
  parquet: Uint8Array;
}

interface PersistedDuckSnapshot {
  tables: PersistedDuckTable[];
}

/**
 * DuckDB OLAP WASM adapter powered by @duckdb/duckdb-wasm.
 * Bundles MVP & EH WASM + Workers via Vite ?url imports for 100% local offline execution
 * and snapshots tables (DDL + Parquet binary) to IndexedDB so data survives page reloads.
 */
export class DuckDBAdapter implements IDatabaseEngine {
  readonly engineType = 'duckdb' as const;
  readonly displayName = 'DuckDB (OLAP)';

  private readonly persistEnabled: boolean;
  private db: duckdbTypes.AsyncDuckDB | null = null;
  private conn: duckdbTypes.AsyncDuckDBConnection | null = null;
  private worker: Worker | null = null;
  private version = 'DuckDB WASM';
  private persistTimer: number | null = null;
  private persistInFlight: Promise<void> | null = null;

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
    }, 350);
  }

  async flushPersistence(): Promise<void> {
    if (!this.shouldPersist() || !this.db || !this.conn) return;
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (this.persistInFlight) {
      return this.persistInFlight;
    }

    const db = this.db;
    const conn = this.conn;
    const task = (async () => {
      try {
        const metaArrow = await conn.query(
          `SELECT table_name, sql FROM duckdb_tables() WHERE NOT internal AND NOT temporary;`,
        );
        const rawMeta = metaArrow.toArray().map((r) => r.toJSON() as { table_name?: string; sql?: string });
        const tables: PersistedDuckTable[] = [];

        for (let i = 0; i < rawMeta.length; i++) {
          const name = rawMeta[i]?.table_name;
          const sql = rawMeta[i]?.sql;
          if (!name || !sql) continue;
          const safeName = name.replace(/"/g, '""');
          const fileName = `__tl_snap_${i}.parquet`;
          try {
            await conn.query(`COPY "${safeName}" TO '${fileName}' (FORMAT PARQUET);`);
            const parquet = await db.copyFileToBuffer(fileName);
            await db.dropFile(fileName);
            tables.push({ name, sql, parquet });
          } catch {
            // Skip transient table export failure without crashing user queries
          }
        }

        await idbSet(IDB_DUCKDB_KEY, { tables } satisfies PersistedDuckSnapshot);
      } catch {
        // Ignore IndexedDB quota/private-mode errors gracefully
      } finally {
        this.persistInFlight = null;
      }
    })();

    this.persistInFlight = task;
    return task;
  }

  private async restoreFromIndexedDb(
    db: duckdbTypes.AsyncDuckDB,
    conn: duckdbTypes.AsyncDuckDBConnection,
  ): Promise<void> {
    if (!this.shouldPersist()) return;
    try {
      const snapshot = await idbGet<PersistedDuckSnapshot>(IDB_DUCKDB_KEY);
      if (!snapshot?.tables || snapshot.tables.length === 0) return;

      // Pass 1: Create all tables in FK-safe retry order (parents before children)
      let pendingDdl = [...snapshot.tables];
      for (let pass = 0; pass < snapshot.tables.length && pendingDdl.length > 0; pass++) {
        const nextPending: PersistedDuckTable[] = [];
        for (const tbl of pendingDdl) {
          try {
            await conn.query(tbl.sql);
          } catch {
            nextPending.push(tbl);
          }
        }
        if (nextPending.length === pendingDdl.length) break;
        pendingDdl = nextPending;
      }

      // Pass 2: Load Parquet rows in FK-safe retry order (parents before children)
      const registeredFiles: { tbl: PersistedDuckTable; fileName: string }[] = [];
      for (let i = 0; i < snapshot.tables.length; i++) {
        const tbl = snapshot.tables[i]!;
        if (!(tbl.parquet instanceof Uint8Array) || tbl.parquet.byteLength === 0) continue;
        const fileName = `__tl_restore_${i}.parquet`;
        await db.registerFileBuffer(fileName, tbl.parquet);
        registeredFiles.push({ tbl, fileName });
      }

      let pendingRows = [...registeredFiles];
      for (let pass = 0; pass < registeredFiles.length && pendingRows.length > 0; pass++) {
        const nextPending: typeof registeredFiles = [];
        for (const item of pendingRows) {
          const safeName = item.tbl.name.replace(/"/g, '""');
          try {
            await conn.query(
              `INSERT INTO "${safeName}" SELECT * FROM read_parquet('${item.fileName}');`,
            );
          } catch {
            nextPending.push(item);
          }
        }
        if (nextPending.length === pendingRows.length) break;
        pendingRows = nextPending;
      }

      for (const item of registeredFiles) {
        try {
          await db.dropFile(item.fileName);
        } catch {
          // Ignore temp file cleanup failure
        }
      }
    } catch {
      // Fall back to fresh database cleanly if stored snapshot was incompatible
    }
  }

  async init(): Promise<EngineInitInfo> {
    if (this.db && this.conn) {
      return { version: this.version, initTimeMs: 0 };
    }

    const start = performance.now();
    const [duckdb, mvpWasm, mvpWorker, ehWasm, ehWorker] = await Promise.all([
      import('@duckdb/duckdb-wasm'),
      import('@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm?url'),
      import('@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js?url'),
      import('@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url'),
      import('@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url'),
    ]);

    const manualBundles: duckdbTypes.DuckDBBundles = {
      mvp: {
        mainModule: mvpWasm.default,
        mainWorker: mvpWorker.default,
      },
      eh: {
        mainModule: ehWasm.default,
        mainWorker: ehWorker.default,
      },
    };

    const bundle = await duckdb.selectBundle(manualBundles);
    if (!bundle.mainWorker) {
      throw new Error('Could not resolve DuckDB Web Worker bundle.');
    }

    const worker = new Worker(bundle.mainWorker);
    const logger = new duckdb.VoidLogger();
    const db = new duckdb.AsyncDuckDB(logger, worker);
    await db.instantiate(bundle.mainModule, bundle.pthreadWorker);

    const conn = await db.connect();
    const verTable = await conn.query('SELECT version() AS version;');
    const verRow = verTable.toArray()[0]?.toJSON() as { version?: string } | undefined;
    this.version = verRow?.version ? `DuckDB ${verRow.version}` : 'DuckDB WASM';

    await this.restoreFromIndexedDb(db, conn);

    this.worker = worker;
    this.db = db;
    this.conn = conn;

    return {
      version: this.version,
      initTimeMs: Math.round(performance.now() - start),
    };
  }

  private requireConn(): duckdbTypes.AsyncDuckDBConnection {
    if (!this.conn) {
      throw new Error('DuckDB engine is not initialized. Call init() first.');
    }
    return this.conn;
  }

  async executeStatement(sql: string): Promise<QueryResultSet> {
    const conn = this.requireConn();
    const start = performance.now();
    const arrowTable = await conn.query(sql);
    const durationMs = Number((performance.now() - start).toFixed(2));
    const command = extractCommandWord(sql);

    if (MUTATING_SQL_RE.test(command)) {
      this.schedulePersist();
    }

    const columns = arrowTable.schema.fields.map((field) => field.name);
    const rawRows = arrowTable.toArray();
    const rows: Record<string, unknown>[] = rawRows.map((row) => {
      const jsonObj = row.toJSON() as Record<string, unknown>;
      const normalized: Record<string, unknown> = {};
      for (const col of columns) {
        normalized[col] = jsonObj[col] ?? null;
      }
      return normalized;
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
        await idbDel(IDB_DUCKDB_KEY);
      } catch {
        // Ignore IndexedDB cleanup errors
      }
    }
    await this.dispose();
    await this.init();
  }

  async dispose(): Promise<void> {
    if (this.persistTimer !== null) {
      window.clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (this.conn) {
      await this.conn.close();
      this.conn = null;
    }
    if (this.db) {
      await this.db.terminate();
      this.db = null;
    }
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }

  /**
   * Registers a CSV or JSON file in DuckDB's virtual filesystem and creates a queryable table.
   */
  async registerDataFile(
    fileName: string,
    tableName: string,
    content: string,
    format: 'csv' | 'json',
  ): Promise<{ columns: { name: string; type: string }[]; rowCount: number }> {
    await this.init();
    if (!this.db || !this.conn) {
      throw new Error('DuckDB is not ready');
    }
    const safeTable = tableName.replace(/[^a-zA-Z0-9_]/g, '_') || 'imported_data';
    await this.db.registerFileText(fileName, content);

    const readerFn =
      format === 'csv'
        ? `read_csv_auto('${fileName.replace(/'/g, "''")}')`
        : `read_json_auto('${fileName.replace(/'/g, "''")}')`;

    await this.conn.query(`CREATE OR REPLACE TABLE "${safeTable}" AS SELECT * FROM ${readerFn};`);

    const descRes = await this.executeStatement(`DESCRIBE "${safeTable}";`);
    const countRes = await this.executeStatement(`SELECT COUNT(*)::INTEGER AS cnt FROM "${safeTable}";`);

    const columns = descRes.rows.map((r) => ({
      name: String(r.column_name ?? 'col'),
      type: String(r.column_type ?? 'VARCHAR'),
    }));
    const rowCount = Number(countRes.rows[0]?.cnt ?? 0);

    await this.flushPersistence();

    return { columns, rowCount };
  }
}

function extractCommandWord(sql: string): string {
  const cleaned = sql
    .replace(/^\s*(--[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*/g, '')
    .trim();
  return cleaned.split(/\s+/)[0]?.toUpperCase() ?? 'SQL';
}
