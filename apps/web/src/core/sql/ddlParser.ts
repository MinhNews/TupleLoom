import type {
  ColumnDataType,
  ColumnDef,
  IndexDef,
  ReferentialAction,
  RelationDef,
  TableDef,
} from '@tupleloom/shared';
import { splitSqlStatements } from './querySplitter';

export interface ParsedDdlResult {
  tables: TableDef[];
  relations: RelationDef[];
  warnings: string[];
}

const TABLE_PALETTE = ['#6366f1', '#10b981', '#f59e0b', '#06b6d4', '#8b5cf6', '#f43f5e'];

function stripIdentQuotes(raw: string): string {
  const trimmed = raw.trim();
  // Strip optional schema prefix like public.users -> users
  const lastSegment = trimmed.includes('.') ? (trimmed.split('.').pop() ?? trimmed) : trimmed;
  return lastSegment.replace(/^["`[]|["`\]]$/g, '').trim();
}

function mapRawTypeToCanonical(rawType: string): {
  type: ColumnDataType;
  length?: number;
  precision?: number;
  scale?: number;
  isAutoIncrement: boolean;
} {
  const cleaned = rawType.trim().toUpperCase();
  const match = /^([A-Z0-9_\s]+?)(?:\s*\(\s*(\d+)(?:\s*,\s*(\d+))?\s*\))?$/.exec(cleaned);
  const base = (match?.[1] ?? cleaned).trim();
  const n1 = match?.[2] ? Number(match[2]) : undefined;
  const n2 = match?.[3] ? Number(match[3]) : undefined;

  if (base === 'BIGSERIAL') return { type: 'BIGINT', isAutoIncrement: true };
  if (base === 'SMALLSERIAL') return { type: 'SMALLINT', isAutoIncrement: true };
  if (base === 'SERIAL') return { type: 'INTEGER', isAutoIncrement: true };
  if (base === 'BIGINT' || base === 'INT8') return { type: 'BIGINT', isAutoIncrement: false };
  if (base === 'SMALLINT' || base === 'INT2' || base === 'TINYINT') {
    return { type: 'SMALLINT', isAutoIncrement: false };
  }
  if (base === 'INT' || base === 'INTEGER' || base === 'INT4' || base === 'MEDIUMINT') {
    return { type: 'INTEGER', isAutoIncrement: false };
  }
  if (base === 'DECIMAL' || base === 'NUMERIC' || base === 'MONEY') {
    return { type: 'DECIMAL', precision: n1 ?? 12, scale: n2 ?? 2, isAutoIncrement: false };
  }
  if (
    base === 'FLOAT' ||
    base === 'REAL' ||
    base === 'DOUBLE' ||
    base === 'DOUBLE PRECISION' ||
    base === 'FLOAT4' ||
    base === 'FLOAT8'
  ) {
    return { type: 'FLOAT', isAutoIncrement: false };
  }
  if (base === 'BOOL' || base === 'BOOLEAN' || base === 'BIT') {
    return { type: 'BOOLEAN', isAutoIncrement: false };
  }
  if (base === 'UUID' || base === 'UNIQUEIDENTIFIER') {
    return { type: 'UUID', isAutoIncrement: false };
  }
  if (base === 'JSONB') return { type: 'JSONB', isAutoIncrement: false };
  if (base === 'JSON') return { type: 'JSON', isAutoIncrement: false };
  if (base === 'BYTEA' || base === 'BLOB' || base === 'BINARY' || base === 'VARBINARY') {
    return { type: 'BYTEA', isAutoIncrement: false };
  }
  if (base === 'DATE') return { type: 'DATE', isAutoIncrement: false };
  if (base === 'TIME' || base.startsWith('TIME ')) return { type: 'TIME', isAutoIncrement: false };
  if (
    base === 'TIMESTAMP' ||
    base.startsWith('TIMESTAMP') ||
    base === 'DATETIME' ||
    base === 'DATETIME2'
  ) {
    return { type: 'TIMESTAMP', isAutoIncrement: false };
  }
  if (
    base === 'VARCHAR' ||
    base === 'NVARCHAR' ||
    base === 'CHARACTER VARYING' ||
    base === 'CHAR' ||
    base === 'CHARACTER'
  ) {
    return { type: 'VARCHAR', length: n1 ?? 255, isAutoIncrement: false };
  }
  return { type: 'TEXT', isAutoIncrement: false };
}

function parseReferentialAction(raw?: string): ReferentialAction {
  const norm = raw?.trim().toUpperCase();
  if (
    norm === 'CASCADE' ||
    norm === 'RESTRICT' ||
    norm === 'SET NULL' ||
    norm === 'SET DEFAULT' ||
    norm === 'NO ACTION'
  ) {
    return norm;
  }
  return 'NO ACTION';
}

/**
 * Splits a comma-separated SQL body respecting nested parentheses and string quotes.
 */
function splitTopLevelCommas(body: string): string[] {
  const items: string[] = [];
  let current = '';
  let depth = 0;
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < body.length; i++) {
    const ch = body[i] ?? '';
    const next = body[i + 1] ?? '';

    if (inSingle) {
      current += ch;
      if (ch === "'" && next === "'") {
        current += "'";
        i++;
      } else if (ch === "'") {
        inSingle = false;
      }
      continue;
    }

    if (inDouble) {
      current += ch;
      if (ch === '"' && next === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inDouble = false;
      }
      continue;
    }

    if (ch === "'") {
      inSingle = true;
      current += ch;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      current += ch;
      continue;
    }
    if (ch === '(') {
      depth++;
      current += ch;
      continue;
    }
    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      current += ch;
      continue;
    }
    if (ch === ',' && depth === 0) {
      if (current.trim()) items.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }

  if (current.trim()) items.push(current.trim());
  return items;
}

interface PendingForeignKey {
  name?: string;
  sourceTableName: string;
  sourceColumnName: string;
  targetTableName: string;
  targetColumnName: string;
  onDelete: ReferentialAction;
  onUpdate: ReferentialAction;
}

interface PendingIndex {
  name: string;
  tableName: string;
  columnNames: string[];
  isUnique: boolean;
}

/**
 * Parses SQL DDL statements (CREATE TABLE / CREATE INDEX) from PostgreSQL, MySQL, SQLite,
 * DuckDB, or SQL Server into TupleLoom's canonical TableDef[] and RelationDef[] models.
 */
export function parseSqlToSchema(sql: string): ParsedDdlResult {
  const statements = splitSqlStatements(sql);
  const tables: TableDef[] = [];
  const pendingFks: PendingForeignKey[] = [];
  const pendingIndexes: PendingIndex[] = [];
  const warnings: string[] = [];

  for (const rawStmt of statements) {
    // Strip leading comments
    const stmt = rawStmt
      .replace(/^\s*(--[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*/g, '')
      .trim();
    if (!stmt) continue;

    // 1) CREATE TABLE
    const createTableMatch =
      /^CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([^\s(]+)\s*\(([\s\S]+)\)\s*[^)]*$/i.exec(
        stmt,
      );

    if (createTableMatch) {
      const tableName = stripIdentQuotes(createTableMatch[1] ?? '');
      const body = createTableMatch[2] ?? '';
      if (!tableName) continue;

      const tableId = `tbl_${tableName.toLowerCase().replace(/[^a-z0-9_]/g, '_')}_${tables.length + 1}`;
      const columns: ColumnDef[] = [];
      const tablePkNames = new Set<string>();
      const tableUniqueNames = new Set<string>();

      const clauses = splitTopLevelCommas(body);
      for (const rawClause of clauses) {
        // Strip inline comments inside table body
        const clause = rawClause.replace(/--[^\n]*/g, '').trim();
        if (!clause) continue;

        // Table-level PRIMARY KEY (...)
        const pkMatch =
          /^(?:CONSTRAINT\s+[^\s]+\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)/i.exec(clause);
        if (pkMatch) {
          const cols = (pkMatch[1] ?? '').split(',').map(stripIdentQuotes);
          cols.forEach((c) => tablePkNames.add(c.toLowerCase()));
          continue;
        }

        // Table-level FOREIGN KEY (...) REFERENCES ...
        const fkMatch =
          /^(?:CONSTRAINT\s+([^\s]+)\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s*REFERENCES\s+([^\s(]+)\s*\(([^)]+)\)([\s\S]*)$/i.exec(
            clause,
          );
        if (fkMatch) {
          const fkName = fkMatch[1] ? stripIdentQuotes(fkMatch[1]) : undefined;
          const srcCol = stripIdentQuotes((fkMatch[2] ?? '').split(',')[0] ?? '');
          const tgtTable = stripIdentQuotes(fkMatch[3] ?? '');
          const tgtCol = stripIdentQuotes((fkMatch[4] ?? '').split(',')[0] ?? '');
          const rest = fkMatch[5] ?? '';
          const onDeleteMatch = /ON\s+DELETE\s+(CASCADE|RESTRICT|SET\s+NULL|SET\s+DEFAULT|NO\s+ACTION)/i.exec(rest);
          const onUpdateMatch = /ON\s+UPDATE\s+(CASCADE|RESTRICT|SET\s+NULL|SET\s+DEFAULT|NO\s+ACTION)/i.exec(rest);

          if (srcCol && tgtTable && tgtCol) {
            pendingFks.push({
              name: fkName,
              sourceTableName: tableName,
              sourceColumnName: srcCol,
              targetTableName: tgtTable,
              targetColumnName: tgtCol,
              onDelete: parseReferentialAction(onDeleteMatch?.[1]),
              onUpdate: parseReferentialAction(onUpdateMatch?.[1]),
            });
          }
          continue;
        }

        // Table-level UNIQUE (...)
        const uniqueMatch =
          /^(?:CONSTRAINT\s+[^\s]+\s+)?UNIQUE(?:\s+KEY|\s+INDEX)?(?:\s+[^\s(]+)?\s*\(([^)]+)\)/i.exec(
            clause,
          );
        if (uniqueMatch) {
          const cols = (uniqueMatch[1] ?? '').split(',').map(stripIdentQuotes);
          if (cols.length === 1 && cols[0]) {
            tableUniqueNames.add(cols[0].toLowerCase());
          }
          continue;
        }

        // Skip CHECK / KEY / INDEX clauses inside CREATE TABLE
        if (/^(?:CONSTRAINT\s+[^\s]+\s+)?(?:CHECK|INDEX|KEY)\b/i.test(clause)) {
          continue;
        }

        // Column definition: <colName> <dataType[(args)]> [constraints...]
        const colMatch =
          /^("[^"]+"|`[^`]+`|\[[^\]]+\]|[A-Za-z_][A-Za-z0-9_$]*)\s+([A-Za-z][A-Za-z0-9_]*(?:\s+(?:VARYING|PRECISION|WITHOUT\s+TIME\s+ZONE|WITH\s+TIME\s+ZONE))?(?:\s*\([^)]+\))?)([\s\S]*)$/i.exec(
            clause,
          );

        if (!colMatch) {
          warnings.push(`Skipped unrecognized clause in "${tableName}": ${clause.slice(0, 60)}`);
          continue;
        }

        const colName = stripIdentQuotes(colMatch[1] ?? '');
        const rawType = colMatch[2] ?? 'TEXT';
        const rest = colMatch[3] ?? '';

        const typeInfo = mapRawTypeToCanonical(rawType);
        const isPrimaryKey = /\bPRIMARY\s+KEY\b/i.test(rest);
        const isNotNull = /\bNOT\s+NULL\b/i.test(rest) || isPrimaryKey;
        const isUnique = /\bUNIQUE\b/i.test(rest) || isPrimaryKey;
        const isAutoIncrement =
          typeInfo.isAutoIncrement ||
          /\b(?:AUTOINCREMENT|AUTO_INCREMENT|IDENTITY)\b/i.test(rest);

        // Extract DEFAULT value cleanly (supports N'...' Unicode strings with spaces, (GETDATE()), numbers)
        let defaultValue: string | undefined;
        const defaultMatch =
          /\bDEFAULT\s+((?:\(\s*)?N?'(?:''|[^'])*'(?:\s*\))?|(?:\(\s*)?[A-Za-z_][A-Za-z0-9_]*\([^)]*\)(?:\s*\))?|\([^)]+\)|[^\s,]+)/i.exec(
            rest,
          );
        if (defaultMatch?.[1]) {
          defaultValue = defaultMatch[1].trim();
        }

        // Inline REFERENCES targetTable(targetCol)
        const inlineRefMatch =
          /\bREFERENCES\s+([^\s(]+)\s*\(([^)]+)\)([\s\S]*)$/i.exec(rest);
        if (inlineRefMatch) {
          const tgtTable = stripIdentQuotes(inlineRefMatch[1] ?? '');
          const tgtCol = stripIdentQuotes(inlineRefMatch[2] ?? '');
          const refRest = inlineRefMatch[3] ?? '';
          const onDeleteMatch = /ON\s+DELETE\s+(CASCADE|RESTRICT|SET\s+NULL|SET\s+DEFAULT|NO\s+ACTION)/i.exec(refRest);
          const onUpdateMatch = /ON\s+UPDATE\s+(CASCADE|RESTRICT|SET\s+NULL|SET\s+DEFAULT|NO\s+ACTION)/i.exec(refRest);
          if (tgtTable && tgtCol) {
            pendingFks.push({
              sourceTableName: tableName,
              sourceColumnName: colName,
              targetTableName: tgtTable,
              targetColumnName: tgtCol,
              onDelete: parseReferentialAction(onDeleteMatch?.[1]),
              onUpdate: parseReferentialAction(onUpdateMatch?.[1]),
            });
          }
        }

        columns.push({
          id: `${tableId}_col_${columns.length + 1}`,
          name: colName,
          type: typeInfo.type,
          length: typeInfo.length,
          precision: typeInfo.precision,
          scale: typeInfo.scale,
          isPrimaryKey,
          isNullable: !isNotNull,
          isUnique,
          isAutoIncrement,
          defaultValue,
        });
      }

      // Apply table-level PK / UNIQUE flags
      for (const col of columns) {
        if (tablePkNames.has(col.name.toLowerCase())) {
          col.isPrimaryKey = true;
          col.isNullable = false;
        }
        if (tableUniqueNames.has(col.name.toLowerCase())) {
          col.isUnique = true;
        }
      }

      const idx = tables.length;
      tables.push({
        id: tableId,
        name: tableName,
        color: TABLE_PALETTE[idx % TABLE_PALETTE.length] ?? '#6366f1',
        position: { x: 80 + (idx % 3) * 340, y: 80 + Math.floor(idx / 3) * 280 },
        columns,
        indexes: [],
      });
      continue;
    }

    // 2) CREATE [UNIQUE] INDEX
    const indexMatch =
      /^CREATE\s+(UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?([^\s]+)\s+ON\s+([^\s(]+)\s*\(([^)]+)\)/i.exec(
        stmt,
      );
    if (indexMatch) {
      pendingIndexes.push({
        isUnique: Boolean(indexMatch[1]),
        name: stripIdentQuotes(indexMatch[2] ?? ''),
        tableName: stripIdentQuotes(indexMatch[3] ?? ''),
        columnNames: (indexMatch[4] ?? '')
          .split(',')
          .map((c) => stripIdentQuotes(c.replace(/\s+(?:ASC|DESC)\b/i, ''))),
      });
    }
  }

  // Resolve pending indexes onto parsed tables
  const tableByLowerName = new Map(tables.map((t) => [t.name.toLowerCase(), t]));
  for (const pIdx of pendingIndexes) {
    const table = tableByLowerName.get(pIdx.tableName.toLowerCase());
    if (!table) continue;
    const colIds = pIdx.columnNames
      .map((cn) => table.columns.find((c) => c.name.toLowerCase() === cn.toLowerCase())?.id)
      .filter((id): id is string => Boolean(id));
    if (colIds.length === 0) continue;

    const indexDef: IndexDef = {
      id: `idx_${table.id}_${table.indexes.length + 1}`,
      name: pIdx.name || `idx_${table.name}_${pIdx.columnNames.join('_')}`,
      columnIds: colIds,
      isUnique: pIdx.isUnique,
    };
    table.indexes.push(indexDef);
  }

  // Resolve pending foreign keys into RelationDef[]
  const relations: RelationDef[] = [];
  for (const fk of pendingFks) {
    const srcTable = tableByLowerName.get(fk.sourceTableName.toLowerCase());
    const tgtTable = tableByLowerName.get(fk.targetTableName.toLowerCase());
    if (!srcTable || !tgtTable) {
      warnings.push(
        `Could not resolve foreign key ${fk.sourceTableName}.${fk.sourceColumnName} -> ${fk.targetTableName}.${fk.targetColumnName}`,
      );
      continue;
    }
    const srcCol = srcTable.columns.find(
      (c) => c.name.toLowerCase() === fk.sourceColumnName.toLowerCase(),
    );
    const tgtCol = tgtTable.columns.find(
      (c) => c.name.toLowerCase() === fk.targetColumnName.toLowerCase(),
    );
    if (!srcCol || !tgtCol) continue;

    relations.push({
      id: `rel_${srcTable.id}_${srcCol.id}_${relations.length + 1}`,
      name: fk.name ?? `fk_${srcTable.name}_${srcCol.name}`,
      sourceTableId: srcTable.id,
      sourceColumnId: srcCol.id,
      targetTableId: tgtTable.id,
      targetColumnId: tgtCol.id,
      cardinality: srcCol.isUnique ? '1-1' : 'N-1',
      onDelete: fk.onDelete,
      onUpdate: fk.onUpdate,
    });
  }

  return { tables, relations, warnings };
}
