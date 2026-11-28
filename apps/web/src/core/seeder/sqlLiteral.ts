import type { ColumnDataType, EngineType } from '@tupleloom/shared';

export function quoteSqlIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

export function escapeSqlString(raw: string): string {
  return `'${raw.replace(/'/g, "''")}'`;
}

/**
 * Formats a JS value into a dialect-safe SQL literal for PostgreSQL, SQLite, or DuckDB.
 */
export function formatSqlLiteral(
  value: unknown,
  colType: ColumnDataType,
  engine: EngineType,
): string {
  if (value === null || value === undefined) {
    return 'NULL';
  }

  if (typeof value === 'boolean') {
    if (engine === 'sqlite') return value ? '1' : '0';
    return value ? 'TRUE' : 'FALSE';
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'NULL';
    return String(value);
  }

  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (colType === 'JSON' || colType === 'JSONB') {
    const jsonStr = typeof value === 'string' ? value : JSON.stringify(value);
    if (engine === 'postgresql') {
      return `${escapeSqlString(jsonStr)}::${colType.toLowerCase()}`;
    }
    return escapeSqlString(jsonStr);
  }

  const str = String(value);

  if (colType === 'TIMESTAMP' && engine !== 'sqlite') {
    return `TIMESTAMP ${escapeSqlString(str)}`;
  }

  if (colType === 'DATE' && engine !== 'sqlite') {
    return `DATE ${escapeSqlString(str)}`;
  }

  return escapeSqlString(str);
}
