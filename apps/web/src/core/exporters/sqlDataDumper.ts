import type { ColumnDef, SchemaModel } from '@tupleloom/shared';
import { topologicalSortTables } from '@/core/graph/topologicalSort';

export type SqlDumpDialect = 'postgresql' | 'mysql' | 'sqlserver' | 'sqlite';

function quoteIdent(name: string, dialect: SqlDumpDialect): string {
  if (dialect === 'mysql') return `\`${name.replace(/`/g, '``')}\``;
  if (dialect === 'sqlserver') return `[${name.replace(/\]/g, ']]')}]`;
  return `"${name.replace(/"/g, '""')}"`;
}

function escapeString(raw: string): string {
  return `'${raw.replace(/'/g, "''")}'`;
}

function formatDumpValue(value: unknown, col: ColumnDef, dialect: SqlDumpDialect): string {
  if (value === null || value === undefined) return 'NULL';

  if (col.type === 'BOOLEAN') {
    const boolVal =
      typeof value === 'boolean'
        ? value
        : typeof value === 'number' || typeof value === 'bigint'
          ? Number(value) !== 0
          : String(value).toLowerCase() === 'true' || String(value) === '1';
    if (dialect === 'sqlite' || dialect === 'sqlserver') return boolVal ? '1' : '0';
    return boolVal ? 'TRUE' : 'FALSE';
  }

  if (typeof value === 'boolean') {
    if (dialect === 'sqlite' || dialect === 'sqlserver') return value ? '1' : '0';
    return value ? 'TRUE' : 'FALSE';
  }

  if (value instanceof Uint8Array) {
    const hex = Array.from(value, (b) => b.toString(16).padStart(2, '0')).join('');
    if (dialect === 'postgresql') return `'\\x${hex}'::bytea`;
    if (dialect === 'sqlserver') return `0x${hex}`;
    return `X'${hex}'`;
  }

  if (value instanceof Date) {
    return escapeString(value.toISOString().replace('T', ' ').replace('Z', ''));
  }

  // DuckDB returns TIMESTAMP columns as epoch milliseconds (number/bigint)
  if ((col.type === 'TIMESTAMP' || col.type === 'DATE') && (typeof value === 'number' || typeof value === 'bigint')) {
    const ms = Number(value);
    if (Number.isFinite(ms)) {
      const iso = new Date(ms).toISOString();
      return escapeString(col.type === 'DATE' ? iso.slice(0, 10) : iso.replace('T', ' ').replace('Z', ''));
    }
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : 'NULL';
  }

  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (col.type === 'JSON' || col.type === 'JSONB') {
    const jsonStr = typeof value === 'string' ? value : JSON.stringify(value);
    if (dialect === 'postgresql') {
      return `${escapeString(jsonStr)}::${col.type.toLowerCase()}`;
    }
    return escapeString(jsonStr);
  }

  if (typeof value === 'object') {
    return escapeString(JSON.stringify(value));
  }

  return escapeString(String(value));
}

/**
 * Generates dialect-accurate, FK-topologically-ordered SQL INSERT statements
 * from live table rows so exported .sql files recreate both schema AND data.
 */
export function generateSqlDataDump(
  schema: SchemaModel,
  rowsByTable: Record<string, Record<string, unknown>[]>,
  dialect: SqlDumpDialect,
  batchSize = 50,
): { sql: string; totalRows: number } {
  const { orderedTables } = topologicalSortTables(schema.tables, schema.relations);
  const chunks: string[] = [];
  let totalRows = 0;

  for (const table of orderedTables) {
    const rows = rowsByTable[table.name] ?? [];
    if (rows.length === 0 || table.columns.length === 0) continue;

    totalRows += rows.length;
    const qTable = quoteIdent(table.name, dialect);
    const colList = table.columns.map((c) => quoteIdent(c.name, dialect)).join(', ');
    const hasIdentityCol =
      dialect === 'sqlserver' && table.columns.some((c) => c.isAutoIncrement);

    chunks.push(`-- Data for ${table.name} (${rows.length} rows)`);
    if (hasIdentityCol) {
      chunks.push(`SET IDENTITY_INSERT ${qTable} ON;`);
    }

    for (let i = 0; i < rows.length; i += batchSize) {
      const slice = rows.slice(i, i + batchSize);
      const tuples = slice.map((row) => {
        const vals = table.columns.map((col) => formatDumpValue(row[col.name], col, dialect));
        return `  (${vals.join(', ')})`;
      });
      chunks.push(`INSERT INTO ${qTable} (${colList}) VALUES\n${tuples.join(',\n')};`);
    }

    if (hasIdentityCol) {
      chunks.push(`SET IDENTITY_INSERT ${qTable} OFF;`);
    }
    chunks.push('');
  }

  if (totalRows === 0) {
    return { sql: '', totalRows: 0 };
  }

  const header = `-- =============================================================================\n-- Seed Data (${totalRows} rows · FK Topological Order)\n-- =============================================================================\n`;
  return {
    sql: `${header}\n${chunks.join('\n').trim()}\n`,
    totalRows,
  };
}
