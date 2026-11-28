import type { ColumnDataType, ColumnDef, EngineType, RelationDef, SchemaModel, TableDef } from '@tupleloom/shared';
import {
  parsePostgresExplainJson,
  parseSqliteExplainRows,
  type ParsedExplainReport,
} from '@/core/analyzer/explainParser';
import { generateDropSchemaDdl, generateSchemaDdl } from '@/core/sql/ddlGenerator';
import { splitSqlStatements } from '@/core/sql/querySplitter';
import { generateStarterDemoSeedSql } from '@/core/templates/starterSeedSql';
import type {
  EngineInitInfo,
  IDatabaseEngine,
  QueryExecutionReport,
  QueryResultSet,
} from '@/core/types/engine';
import { DuckDBAdapter } from './DuckDBAdapter';
import { PGliteAdapter } from './PGliteAdapter';
import { SQLiteAdapter } from './SQLiteAdapter';

export interface DryRunReport {
  ok: boolean;
  engine: 'postgresql' | 'sqlite';
  durationMs: number;
  statementsChecked: number;
  error?: string;
}

/**
 * Coordinates lazy initialization, schema synchronization, and query execution
 * across all in-browser WASM database adapters.
 */
class EngineManager {
  private readonly adapters: Map<EngineType, IDatabaseEngine> = new Map();
  private readonly initPromises: Map<EngineType, Promise<EngineInitInfo>> = new Map();

  private getOrCreateAdapter(engine: EngineType): IDatabaseEngine {
    let adapter = this.adapters.get(engine);
    if (!adapter) {
      if (engine === 'postgresql') {
        adapter = new PGliteAdapter();
      } else if (engine === 'sqlite') {
        adapter = new SQLiteAdapter();
      } else {
        adapter = new DuckDBAdapter();
      }
      this.adapters.set(engine, adapter);
    }
    return adapter;
  }

  async ensureInitialized(engine: EngineType): Promise<EngineInitInfo> {
    const existingPromise = this.initPromises.get(engine);
    if (existingPromise) {
      return existingPromise;
    }

    const adapter = this.getOrCreateAdapter(engine);
    const promise = adapter.init().catch((err: unknown) => {
      this.initPromises.delete(engine);
      throw err;
    });
    this.initPromises.set(engine, promise);
    return promise;
  }

  async syncSchema(
    schema: SchemaModel,
    options: { dropExisting?: boolean; seedStarterDemo?: boolean } = {},
  ): Promise<{ statementsExecuted: number; durationMs: number }> {
    const engine = schema.engine;
    await this.ensureInitialized(engine);
    const adapter = this.getOrCreateAdapter(engine);

    const start = performance.now();
    let count = 0;

    if (options.dropExisting) {
      const dropSql = generateDropSchemaDdl(schema, engine);
      const dropRes = await adapter.executeScript(dropSql);
      count += dropRes.length;
    }

    const ddlSql = generateSchemaDdl(schema, engine);
    const ddlRes = await adapter.executeScript(ddlSql);
    count += ddlRes.length;

    if (options.seedStarterDemo && schema.id === 'ws_ecommerce_starter') {
      // Only insert starter demo rows when the users table is empty (preserves IndexedDB persisted data!)
      let existingUsers = 0;
      try {
        const check = await adapter.executeStatement('SELECT COUNT(*) AS cnt FROM "users";');
        existingUsers = Number(check.rows[0]?.cnt ?? 0);
      } catch {
        existingUsers = 0;
      }

      if (existingUsers === 0) {
        const seedSql = generateStarterDemoSeedSql(engine);
        const seedRes = await adapter.executeScript(seedSql);
        count += seedRes.length;
      }
    }

    await adapter.flushPersistence?.();

    return {
      statementsExecuted: count,
      durationMs: Number((performance.now() - start).toFixed(2)),
    };
  }

  async flushPersistence(engine: EngineType): Promise<void> {
    const adapter = this.adapters.get(engine);
    await adapter?.flushPersistence?.();
  }

  async readAllTableRows(
    schema: SchemaModel,
    limitPerTable = 2000,
  ): Promise<Record<string, Record<string, unknown>[]>> {
    await this.ensureInitialized(schema.engine);
    const adapter = this.getOrCreateAdapter(schema.engine);
    const rowsByTable: Record<string, Record<string, unknown>[]> = {};

    for (const table of schema.tables) {
      const safeTable = table.name.replace(/"/g, '""');
      try {
        const res = await adapter.executeStatement(
          `SELECT * FROM "${safeTable}" LIMIT ${limitPerTable};`,
        );
        rowsByTable[table.name] = res.rows;
      } catch {
        rowsByTable[table.name] = [];
      }
    }
    return rowsByTable;
  }

  async executeScript(
    engine: EngineType,
    sql: string,
    timeoutMs = 15000,
  ): Promise<QueryExecutionReport> {
    await this.ensureInitialized(engine);
    const adapter = this.getOrCreateAdapter(engine);

    const statements = splitSqlStatements(sql);
    const results: QueryResultSet[] = [];
    const totalStart = performance.now();

    if (statements.length === 0) {
      return {
        engine,
        results: [],
        totalDurationMs: 0,
        executedAt: new Date().toISOString(),
      };
    }

    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      if (!stmt) continue;
      try {
        const res = await withTimeout(adapter.executeStatement(stmt), timeoutMs);
        results.push(res);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        return {
          engine,
          results,
          totalDurationMs: Number((performance.now() - totalStart).toFixed(2)),
          executedAt: new Date().toISOString(),
          error: message,
          failedStatementIndex: i,
        };
      }
    }

    return {
      engine,
      results,
      totalDurationMs: Number((performance.now() - totalStart).toFixed(2)),
      executedAt: new Date().toISOString(),
    };
  }

  async reset(engine: EngineType): Promise<void> {
    await this.ensureInitialized(engine);
    const adapter = this.getOrCreateAdapter(engine);
    this.initPromises.delete(engine);
    await adapter.reset();
    this.initPromises.set(engine, adapter.init());
  }

  async exportSqliteBinary(): Promise<Uint8Array | null> {
    await this.ensureInitialized('sqlite');
    const adapter = this.adapters.get('sqlite');
    if (!adapter?.exportBinary) return null;
    return adapter.exportBinary();
  }

  /**
   * Imports a binary .sqlite/.db file into SQLiteAdapter and introspects its live tables & FKs.
   */
  async importSqliteBinary(
    data: Uint8Array,
  ): Promise<{ tables: TableDef[]; relations: RelationDef[] }> {
    await this.ensureInitialized('sqlite');
    const adapter = this.getOrCreateAdapter('sqlite') as SQLiteAdapter;
    await adapter.importBinary(data);

    const tablesRes = await adapter.executeStatement(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name;`,
    );
    const palette = ['#6366f1', '#10b981', '#f59e0b', '#06b6d4', '#8b5cf6', '#f43f5e'];
    const tables: TableDef[] = [];
    const tableByName = new Map<string, TableDef>();

    for (let i = 0; i < tablesRes.rows.length; i++) {
      const name = String(tablesRes.rows[i]?.name ?? '');
      if (!name) continue;
      const safeName = name.replace(/"/g, '""');
      const infoRes = await adapter.executeStatement(`PRAGMA table_info("${safeName}");`);

      const tableId = `tbl_sq_${name.replace(/[^a-zA-Z0-9_]/g, '_')}_${i + 1}`;
      const columns: ColumnDef[] = infoRes.rows.map((r, cIdx) => {
        const isPk = Number(r.pk ?? 0) > 0;
        const notNull = Number(r.notnull ?? 0) > 0 || isPk;
        return {
          id: `${tableId}_col_${cIdx + 1}`,
          name: String(r.name ?? `col_${cIdx + 1}`),
          type: mapIntrospectedType(String(r.type ?? 'TEXT')),
          isPrimaryKey: isPk,
          isNullable: !notNull,
          isUnique: isPk,
          isAutoIncrement: false,
          defaultValue: r.dflt_value != null ? String(r.dflt_value) : undefined,
        };
      });

      const tableDef: TableDef = {
        id: tableId,
        name,
        color: palette[i % palette.length] ?? '#6366f1',
        position: { x: 80 + (i % 3) * 340, y: 80 + Math.floor(i / 3) * 260 },
        columns,
        indexes: [],
      };
      tables.push(tableDef);
      tableByName.set(name.toLowerCase(), tableDef);
    }

    const relations: RelationDef[] = [];
    for (const table of tables) {
      const safeName = table.name.replace(/"/g, '""');
      const fkRes = await adapter.executeStatement(`PRAGMA foreign_key_list("${safeName}");`);
      for (const fkRow of fkRes.rows) {
        const tgtName = String(fkRow.table ?? '').toLowerCase();
        const fromColName = String(fkRow.from ?? '').toLowerCase();
        const toColName = String(fkRow.to ?? '').toLowerCase();
        const tgtTable = tableByName.get(tgtName);
        if (!tgtTable) continue;
        const srcCol = table.columns.find((c) => c.name.toLowerCase() === fromColName);
        const tgtCol = tgtTable.columns.find((c) => c.name.toLowerCase() === toColName);
        if (!srcCol || !tgtCol) continue;

        relations.push({
          id: `rel_sq_${table.id}_${srcCol.id}_${relations.length + 1}`,
          name: `fk_${table.name}_${srcCol.name}`,
          sourceTableId: table.id,
          sourceColumnId: srcCol.id,
          targetTableId: tgtTable.id,
          targetColumnId: tgtCol.id,
          cardinality: 'N-1',
          onDelete: 'NO ACTION',
          onUpdate: 'NO ACTION',
        });
      }
    }

    return { tables, relations };
  }

  /**
   * Loads a CSV or JSON file directly into DuckDB WASM as a real queryable table and returns its TableDef.
   */
  async importFileToDuckDb(
    fileName: string,
    tableName: string,
    content: string,
    format: 'csv' | 'json',
  ): Promise<{ table: TableDef; rowCount: number }> {
    await this.ensureInitialized('duckdb');
    const adapter = this.getOrCreateAdapter('duckdb') as DuckDBAdapter;
    const { columns, rowCount } = await adapter.registerDataFile(
      fileName,
      tableName,
      content,
      format,
    );

    const safeName = tableName.replace(/[^a-zA-Z0-9_]/g, '_') || 'imported_data';
    const tableId = `tbl_duck_${safeName}_${Date.now().toString(36)}`;
    const table: TableDef = {
      id: tableId,
      name: safeName,
      comment: `Imported from ${fileName} (${rowCount} rows in DuckDB)`,
      color: '#f59e0b',
      position: { x: 140, y: 140 },
      columns: columns.map((col, idx) => ({
        id: `${tableId}_col_${idx + 1}`,
        name: col.name,
        type: mapIntrospectedType(col.type),
        isPrimaryKey: idx === 0 && col.name.toLowerCase() === 'id',
        isNullable: true,
        isUnique: false,
        isAutoIncrement: false,
      })),
      indexes: [],
    };

    return { table, rowCount };
  }

  /**
   * Tier 3 Safety Net: Runs generated DDL inside an isolated temporary in-memory WASM database
   * to empirically prove the exported SQL executes cleanly without touching user data.
   */
  async dryRunSchemaDdl(
    schema: SchemaModel,
    targetEngine: 'postgresql' | 'sqlite' = 'postgresql',
  ): Promise<DryRunReport> {
    const ddl = generateSchemaDdl(schema, targetEngine);
    const statements = splitSqlStatements(ddl);
    const start = performance.now();

    if (targetEngine === 'sqlite') {
      const tempSqlite = new SQLiteAdapter({ persist: false });
      try {
        await tempSqlite.init();
        for (const stmt of statements) {
          await tempSqlite.executeStatement(stmt);
        }
        return {
          ok: true,
          engine: 'sqlite',
          durationMs: Number((performance.now() - start).toFixed(1)),
          statementsChecked: statements.length,
        };
      } catch (err: unknown) {
        return {
          ok: false,
          engine: 'sqlite',
          durationMs: Number((performance.now() - start).toFixed(1)),
          statementsChecked: statements.length,
          error: err instanceof Error ? err.message : String(err),
        };
      } finally {
        await tempSqlite.dispose();
      }
    }

    // Isolated in-memory PostgreSQL dry-run (never touches idb:// persisted DB)
    const { PGlite } = await import('@electric-sql/pglite');
    const tempPg = await PGlite.create();
    try {
      for (const stmt of statements) {
        await tempPg.query(stmt);
      }
      return {
        ok: true,
        engine: 'postgresql',
        durationMs: Number((performance.now() - start).toFixed(1)),
        statementsChecked: statements.length,
      };
    } catch (err: unknown) {
      return {
        ok: false,
        engine: 'postgresql',
        durationMs: Number((performance.now() - start).toFixed(1)),
        statementsChecked: statements.length,
        error: err instanceof Error ? err.message : String(err),
      };
    } finally {
      await tempPg.close();
    }
  }

  /**
   * Executes EXPLAIN ANALYZE (PostgreSQL) or EXPLAIN QUERY PLAN (SQLite) for visual inspection.
   */
  async explainQuery(engine: EngineType, rawSql: string): Promise<ParsedExplainReport> {
    await this.ensureInitialized(engine);
    const adapter = this.getOrCreateAdapter(engine);
    const firstStmt = splitSqlStatements(rawSql)[0]?.replace(/;+\s*$/, '').trim();
    if (!firstStmt) {
      throw new Error('No SQL statement provided to analyze.');
    }

    if (engine === 'postgresql') {
      const isMutating = /^\s*(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE)\b/i.test(firstStmt);
      const explainPrefix = isMutating ? 'EXPLAIN (FORMAT JSON)' : 'EXPLAIN (ANALYZE, FORMAT JSON)';
      const res = await adapter.executeStatement(`${explainPrefix} ${firstStmt}`);
      const jsonVal = res.rows[0]?.['QUERY PLAN'];
      return parsePostgresExplainJson(firstStmt, jsonVal);
    }

    if (engine === 'sqlite') {
      const res = await adapter.executeStatement(`EXPLAIN QUERY PLAN ${firstStmt}`);
      return parseSqliteExplainRows(firstStmt, res.rows, res.durationMs);
    }

    // DuckDB fallback: EXPLAIN returns plan text rows
    const res = await adapter.executeStatement(`EXPLAIN ${firstStmt}`);
    const planText = res.rows.map((r) => Object.values(r).join(' ')).join('\n');
    return {
      engine: 'duckdb',
      sql: firstStmt,
      executionTimeMs: res.durationMs,
      root: {
        id: 'duck_root',
        nodeType: 'DuckDB Physical Plan',
        filter: planText.slice(0, 220),
        actualTimeMs: res.durationMs,
        isSeqScanWarning: /SEQ_SCAN/i.test(planText),
        children: [],
      },
      recommendations: [],
      rawText: planText,
    };
  }
}

function mapIntrospectedType(raw: string): ColumnDataType {
  const upper = raw.toUpperCase();
  if (upper.includes('BIGINT') || upper.includes('HUGEINT')) return 'BIGINT';
  if (upper.includes('SMALLINT') || upper.includes('TINYINT')) return 'SMALLINT';
  if (upper.includes('INT')) return 'INTEGER';
  if (upper.includes('DEC') || upper.includes('NUM')) return 'DECIMAL';
  if (upper.includes('DOUBLE') || upper.includes('FLOAT') || upper.includes('REAL')) return 'FLOAT';
  if (upper.includes('BOOL')) return 'BOOLEAN';
  if (upper.includes('UUID')) return 'UUID';
  if (upper.includes('TIMESTAMP') || upper.includes('DATETIME')) return 'TIMESTAMP';
  if (upper.includes('DATE')) return 'DATE';
  if (upper.includes('TIME')) return 'TIME';
  if (upper.includes('JSONB')) return 'JSONB';
  if (upper.includes('JSON')) return 'JSON';
  if (upper.includes('BLOB') || upper.includes('BYTEA')) return 'BYTEA';
  if (upper.includes('VARCHAR') || upper.includes('CHAR')) return 'VARCHAR';
  return 'TEXT';
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`Query timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export const engineManager = new EngineManager();
