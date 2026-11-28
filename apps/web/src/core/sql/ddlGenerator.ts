import type { ColumnDef, EngineType, RelationDef, SchemaModel, TableDef } from '@tupleloom/shared';
import { topologicalSortTables } from '@/core/graph/topologicalSort';

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

function mapColumnType(col: ColumnDef, engine: EngineType): string {
  if (col.isAutoIncrement) {
    if (engine === 'postgresql') {
      if (col.type === 'BIGINT') return 'BIGSERIAL';
      if (col.type === 'SMALLINT') return 'SMALLSERIAL';
      return 'SERIAL';
    }
    if (engine === 'sqlite') {
      return 'INTEGER';
    }
    if (engine === 'duckdb') {
      return col.type === 'BIGINT' ? 'BIGINT' : 'INTEGER';
    }
  }

  switch (col.type) {
    case 'INTEGER':
      return 'INTEGER';
    case 'BIGINT':
      return engine === 'sqlite' ? 'INTEGER' : 'BIGINT';
    case 'SMALLINT':
      return engine === 'sqlite' ? 'INTEGER' : 'SMALLINT';
    case 'DECIMAL': {
      const p = col.precision ?? 12;
      const s = col.scale ?? 2;
      return engine === 'sqlite' ? 'REAL' : `DECIMAL(${p}, ${s})`;
    }
    case 'FLOAT':
      return engine === 'sqlite' ? 'REAL' : 'DOUBLE PRECISION';
    case 'BOOLEAN':
      return engine === 'sqlite' ? 'INTEGER' : 'BOOLEAN';
    case 'VARCHAR':
      return engine === 'sqlite'
        ? 'TEXT'
        : col.length
          ? `VARCHAR(${col.length})`
          : 'VARCHAR(255)';
    case 'TEXT':
      return 'TEXT';
    case 'UUID':
      return engine === 'sqlite' ? 'TEXT' : 'UUID';
    case 'DATE':
      return engine === 'sqlite' ? 'TEXT' : 'DATE';
    case 'TIME':
      return engine === 'sqlite' ? 'TEXT' : 'TIME';
    case 'TIMESTAMP':
      return engine === 'sqlite' ? 'TEXT' : 'TIMESTAMP';
    case 'JSON':
      return engine === 'sqlite' ? 'TEXT' : 'JSON';
    case 'JSONB':
      if (engine === 'postgresql') return 'JSONB';
      if (engine === 'duckdb') return 'JSON';
      return 'TEXT';
    case 'BYTEA':
      return engine === 'postgresql' ? 'BYTEA' : 'BLOB';
  }
}

function unwrapOuterParens(expr: string): string {
  let out = expr.trim();
  while (out.startsWith('(') && out.endsWith(')')) {
    const inner = out.slice(1, -1).trim();
    // Ensure balanced parens inside before unwrapping
    let depth = 0;
    let balanced = true;
    for (const ch of inner) {
      if (ch === '(') depth++;
      else if (ch === ')') {
        depth--;
        if (depth < 0) {
          balanced = false;
          break;
        }
      }
    }
    if (!balanced || depth !== 0) break;
    out = inner;
  }
  return out;
}

/**
 * Translates dialect-specific DEFAULT expressions (e.g. SQL Server GETDATE(), NEWID(), N'...')
 * into valid syntax for PostgreSQL, SQLite, DuckDB, MySQL, or SQL Server.
 */
export function translateDefaultValue(
  rawDefault: string | undefined,
  col: ColumnDef,
  targetDialect: EngineType | 'mysql' | 'sqlserver',
): string | null {
  if (!rawDefault || !rawDefault.trim()) return null;
  const cleaned = unwrapOuterParens(rawDefault);
  const upper = cleaned.toUpperCase();

  // Timestamp / Date functions (SQL Server GETDATE/SYSDATETIME/GETUTCDATE, MySQL NOW, SQL standard CURRENT_*)
  if (
    /^(GETDATE|GETUTCDATE|SYSDATETIME|SYSUTCDATETIME|NOW)\s*\(\s*\)$/.test(upper) ||
    upper === 'CURRENT_TIMESTAMP' ||
    upper === 'CURRENT_TIMESTAMP()' ||
    upper === 'CURRENT_DATE' ||
    upper === 'CURRENT_DATE()'
  ) {
    if (targetDialect === 'sqlserver') {
      return upper.includes('UTC') ? 'GETUTCDATE()' : 'GETDATE()';
    }
    if (col.type === 'DATE' || upper.startsWith('CURRENT_DATE')) {
      return 'CURRENT_DATE';
    }
    return 'CURRENT_TIMESTAMP';
  }

  // UUID generator functions (SQL Server NEWID(), PG gen_random_uuid(), MySQL UUID())
  if (/^(NEWID|NEWSEQUENTIALID|GEN_RANDOM_UUID|UUID_GENERATE_V4|UUID)\s*\(\s*\)$/.test(upper)) {
    if (targetDialect === 'postgresql') return 'gen_random_uuid()';
    if (targetDialect === 'sqlserver') return 'NEWID()';
    if (targetDialect === 'mysql') return '(UUID())';
    if (targetDialect === 'duckdb') return 'uuid()';
    // SQLite has no built-in UUID default function
    return null;
  }

  // SQL Server Unicode literal prefix N'...' -> standard UTF-8 '...' for non-T-SQL engines
  if (/^N'/i.test(cleaned)) {
    const withoutN = cleaned.slice(1);
    const quoteCount = (withoutN.match(/'/g) ?? []).length;
    const closed = quoteCount % 2 === 1 ? `${withoutN}'` : withoutN;
    return targetDialect === 'sqlserver' ? `N${closed}` : closed;
  }

  // Defensive auto-close if an imported default string had an unterminated single quote
  if (cleaned.startsWith("'")) {
    const quoteCount = (cleaned.match(/'/g) ?? []).length;
    return quoteCount % 2 === 1 ? `${cleaned}'` : cleaned;
  }

  // Boolean defaults on SQLite / SQL Server
  if (col.type === 'BOOLEAN') {
    if (upper === 'TRUE' || upper === '1') {
      return targetDialect === 'sqlite' || targetDialect === 'sqlserver' ? '1' : 'TRUE';
    }
    if (upper === 'FALSE' || upper === '0') {
      return targetDialect === 'sqlite' || targetDialect === 'sqlserver' ? '0' : 'FALSE';
    }
  }

  return cleaned;
}

function formatColumnDefinition(
  col: ColumnDef,
  engine: EngineType,
  singlePrimaryKeyId: string | null,
): string {
  const parts: string[] = [quoteIdent(col.name), mapColumnType(col, engine)];

  // SQLite requires inline PRIMARY KEY AUTOINCREMENT on INTEGER column
  if (engine === 'sqlite' && col.id === singlePrimaryKeyId) {
    parts.push(col.isAutoIncrement ? 'PRIMARY KEY AUTOINCREMENT' : 'PRIMARY KEY');
  }

  if (!col.isNullable && !(engine === 'sqlite' && col.id === singlePrimaryKeyId)) {
    parts.push('NOT NULL');
  }

  if (col.isUnique && !col.isPrimaryKey) {
    parts.push('UNIQUE');
  }

  const translatedDefault = translateDefaultValue(col.defaultValue, col, engine);
  if (translatedDefault !== null) {
    parts.push(`DEFAULT ${translatedDefault}`);
  }

  return parts.join(' ');
}

function buildCreateTableSql(
  table: TableDef,
  relations: RelationDef[],
  allTablesById: Map<string, TableDef>,
  engine: EngineType,
): string {
  const pkCols = table.columns.filter((c) => c.isPrimaryKey);
  const singlePkId = pkCols.length === 1 ? (pkCols[0]?.id ?? null) : null;

  const lines: string[] = table.columns.map(
    (col) => `  ${formatColumnDefinition(col, engine, singlePkId)}`,
  );

  // Table-level PRIMARY KEY (skipped for SQLite single-column PK since already declared inline)
  if (pkCols.length > 0 && !(engine === 'sqlite' && singlePkId !== null)) {
    const pkNames = pkCols.map((c) => quoteIdent(c.name)).join(', ');
    lines.push(`  PRIMARY KEY (${pkNames})`);
  }

  // Foreign key constraints belonging to this table
  const tableRels = relations.filter((r) => r.sourceTableId === table.id);
  for (const rel of tableRels) {
    const srcCol = table.columns.find((c) => c.id === rel.sourceColumnId);
    const tgtTable = allTablesById.get(rel.targetTableId);
    const tgtCol = tgtTable?.columns.find((c) => c.id === rel.targetColumnId);
    if (!srcCol || !tgtTable || !tgtCol) continue;

    let fkSql = `  FOREIGN KEY (${quoteIdent(srcCol.name)}) REFERENCES ${quoteIdent(tgtTable.name)}(${quoteIdent(tgtCol.name)})`;

    // DuckDB WASM has limited support for ON DELETE/ON UPDATE referential actions
    if (engine !== 'duckdb') {
      if (rel.onDelete !== 'NO ACTION') {
        fkSql += ` ON DELETE ${rel.onDelete}`;
      }
      if (rel.onUpdate !== 'NO ACTION') {
        fkSql += ` ON UPDATE ${rel.onUpdate}`;
      }
    }
    lines.push(fkSql);
  }

  return `CREATE TABLE IF NOT EXISTS ${quoteIdent(table.name)} (\n${lines.join(',\n')}\n);`;
}

/**
 * Generates executable DDL statements for the entire SchemaModel tailored to PostgreSQL, SQLite, or DuckDB.
 */
export function generateSchemaDdl(schema: SchemaModel, targetEngine?: EngineType): string {
  const engine = targetEngine ?? schema.engine;
  const { orderedTables } = topologicalSortTables(schema.tables, schema.relations);
  const tablesById = new Map(schema.tables.map((t) => [t.id, t]));

  const statements: string[] = [];

  if (engine === 'sqlite') {
    statements.push('PRAGMA foreign_keys = ON;');
  }

  for (const table of orderedTables) {
    statements.push(buildCreateTableSql(table, schema.relations, tablesById, engine));

    for (const idx of table.indexes) {
      const colNames = idx.columnIds
        .map((cid) => table.columns.find((c) => c.id === cid)?.name)
        .filter((n): n is string => Boolean(n))
        .map(quoteIdent);

      if (colNames.length === 0) continue;
      const uniqueKeyword = idx.isUnique ? 'UNIQUE ' : '';
      statements.push(
        `CREATE ${uniqueKeyword}INDEX IF NOT EXISTS ${quoteIdent(idx.name)} ON ${quoteIdent(table.name)} (${colNames.join(', ')});`,
      );
    }
  }

  return statements.join('\n\n');
}

/**
 * Generates DROP TABLE IF EXISTS statements in reverse topological order (children before parents).
 */
export function generateDropSchemaDdl(schema: SchemaModel, targetEngine?: EngineType): string {
  const engine = targetEngine ?? schema.engine;
  const { orderedTables } = topologicalSortTables(schema.tables, schema.relations);
  const reversed = [...orderedTables].reverse();
  const cascade = engine === 'postgresql' ? ' CASCADE' : '';

  return reversed
    .map((table) => `DROP TABLE IF EXISTS ${quoteIdent(table.name)}${cascade};`)
    .join('\n');
}
