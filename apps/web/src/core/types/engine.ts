import type { EngineType } from '@tupleloom/shared';

export type EngineStatus = 'idle' | 'initializing' | 'ready' | 'executing' | 'error';

export interface QueryResultSet {
  statement: string;
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  affectedRows?: number;
  durationMs: number;
  command?: string;
}

export interface QueryExecutionReport {
  engine: EngineType;
  results: QueryResultSet[];
  totalDurationMs: number;
  executedAt: string;
  error?: string;
  failedStatementIndex?: number;
}

export interface ConsoleLogEntry {
  id: string;
  level: 'info' | 'success' | 'warn' | 'error';
  timestamp: string;
  source: 'engine' | 'sql' | 'schema';
  message: string;
  durationMs?: number;
}

export interface EngineInitInfo {
  version: string;
  initTimeMs: number;
}

/**
 * Adapter Pattern interface decoupling TupleLoom Studio from specific WASM SQL engines.
 * Every engine (PostgreSQL/PGlite, SQLite/sql.js, DuckDB-WASM) implements this contract.
 */
export interface IDatabaseEngine {
  readonly engineType: EngineType;
  readonly displayName: string;
  init(): Promise<EngineInitInfo>;
  executeStatement(sql: string): Promise<QueryResultSet>;
  executeScript(sql: string): Promise<QueryResultSet[]>;
  reset(): Promise<void>;
  dispose(): Promise<void>;
  exportBinary?(): Promise<Uint8Array | null>;
  importBinary?(data: Uint8Array): Promise<void>;
  flushPersistence?(): Promise<void>;
}
