import type { ColumnDataType, ColumnDef, RelationDef, SchemaModel, TableDef } from '@tupleloom/shared';
import { topologicalSortTables } from '@/core/graph/topologicalSort';

export type LintSeverity = 'error' | 'warning';

export type LintCode =
  | 'EMPTY_TABLE_NAME'
  | 'DUPLICATE_TABLE_NAME'
  | 'EMPTY_TABLE_COLUMNS'
  | 'DUPLICATE_COLUMN_NAME'
  | 'FK_TYPE_MISMATCH'
  | 'FK_TARGET_NOT_UNIQUE'
  | 'MANY_TO_MANY_UNRESOLVED'
  | 'FK_SET_NULL_ON_NOT_NULL'
  | 'FK_CYCLE_NON_NULLABLE'
  | 'MISSING_PRIMARY_KEY'
  | 'UNINDEXED_FOREIGN_KEY'
  | 'RESERVED_SQL_KEYWORD'
  | 'MIXED_NAMING_STYLE';

export type QuickFixKind =
  | 'SYNC_FK_TYPE'
  | 'MARK_TARGET_UNIQUE'
  | 'GENERATE_JUNCTION_TABLE'
  | 'MAKE_FK_NULLABLE'
  | 'ADD_PRIMARY_KEY'
  | 'ADD_FK_INDEX';

export interface SchemaLintIssue {
  id: string;
  severity: LintSeverity;
  code: LintCode;
  tableId?: string;
  columnId?: string;
  relationId?: string;
  title: string;
  description: string;
  fixKind?: QuickFixKind;
  fixLabel?: string;
}

export const SQL_RESERVED_WORDS = new Set([
  'user',
  'order',
  'group',
  'select',
  'table',
  'where',
  'from',
  'join',
  'index',
  'key',
  'primary',
  'foreign',
  'references',
  'default',
  'check',
  'limit',
  'offset',
  'union',
  'grant',
  'create',
  'drop',
  'alter',
  'values',
]);

function areTypesCompatible(a: ColumnDataType, b: ColumnDataType): boolean {
  if (a === b) return true;
  const intGroup = new Set<ColumnDataType>(['INTEGER', 'BIGINT', 'SMALLINT']);
  const strGroup = new Set<ColumnDataType>(['VARCHAR', 'TEXT']);
  if (intGroup.has(a) && intGroup.has(b)) return true;
  if (strGroup.has(a) && strGroup.has(b)) return true;
  return false;
}

/**
 * Tier 2 Real-Time Schema Guard & Linter.
 * Separates blocking SQL errors (will fail on execution) from best-practice warnings,
 * attaching deterministic 1-click Quick Fixes whenever possible.
 */
export function lintSchema(schema: SchemaModel): SchemaLintIssue[] {
  const issues: SchemaLintIssue[] = [];
  const tableById = new Map<string, TableDef>(schema.tables.map((t) => [t.id, t]));
  const seenTableNames = new Map<string, string>();

  let hasSnake = false;
  let hasCamel = false;

  for (const table of schema.tables) {
    const trimmedName = table.name.trim();
    const lowerName = trimmedName.toLowerCase();

    if (!trimmedName) {
      issues.push({
        id: `empty_tbl_${table.id}`,
        severity: 'error',
        code: 'EMPTY_TABLE_NAME',
        tableId: table.id,
        title: 'Empty table name',
        description: 'A table cannot have an empty name in SQL DDL.',
      });
    } else {
      if (seenTableNames.has(lowerName)) {
        issues.push({
          id: `dup_tbl_${table.id}`,
          severity: 'error',
          code: 'DUPLICATE_TABLE_NAME',
          tableId: table.id,
          title: `Duplicate table "${trimmedName}"`,
          description: `Another table already uses the name "${trimmedName}". Table names must be unique.`,
        });
      } else {
        seenTableNames.set(lowerName, table.id);
      }

      if (SQL_RESERVED_WORDS.has(lowerName)) {
        issues.push({
          id: `reserved_tbl_${table.id}`,
          severity: 'warning',
          code: 'RESERVED_SQL_KEYWORD',
          tableId: table.id,
          title: `Table "${trimmedName}" is a SQL reserved keyword`,
          description: `TupleLoom quotes "${trimmedName}" automatically, but renaming (e.g. "${trimmedName}s") avoids friction in raw SQL queries.`,
        });
      }

      if (trimmedName.includes('_')) hasSnake = true;
      if (/[a-z][A-Z]/.test(trimmedName)) hasCamel = true;
    }

    if (table.columns.length === 0) {
      issues.push({
        id: `empty_cols_${table.id}`,
        severity: 'error',
        code: 'EMPTY_TABLE_COLUMNS',
        tableId: table.id,
        title: `Table "${table.name}" has no columns`,
        description: 'SQL CREATE TABLE requires at least one column definition.',
        fixKind: 'ADD_PRIMARY_KEY',
        fixLabel: 'Add id PK column',
      });
    } else if (!table.columns.some((c) => c.isPrimaryKey)) {
      issues.push({
        id: `missing_pk_${table.id}`,
        severity: 'warning',
        code: 'MISSING_PRIMARY_KEY',
        tableId: table.id,
        title: `Table "${table.name}" is missing a Primary Key`,
        description:
          'Every relational table should have a Primary Key for reliable JOINs, indexing, and inline editing.',
        fixKind: 'ADD_PRIMARY_KEY',
        fixLabel: 'Add UUID Primary Key',
      });
    }

    // Check duplicate column names inside this table
    const seenCols = new Set<string>();
    for (const col of table.columns) {
      const colLower = col.name.trim().toLowerCase();
      if (!colLower || seenCols.has(colLower)) {
        issues.push({
          id: `dup_col_${table.id}_${col.id}`,
          severity: 'error',
          code: 'DUPLICATE_COLUMN_NAME',
          tableId: table.id,
          columnId: col.id,
          title: `Duplicate or empty column "${col.name}" in "${table.name}"`,
          description: 'Every column within a table must have a unique, non-empty name.',
        });
      }
      seenCols.add(colLower);

      if (col.name.includes('_')) hasSnake = true;
      if (/[a-z][A-Z]/.test(col.name)) hasCamel = true;
    }
  }

  // Relation checks (FK type match, target uniqueness, N-N, SET NULL conflict, FK indexing)
  for (const rel of schema.relations) {
    const srcTable = tableById.get(rel.sourceTableId);
    const tgtTable = tableById.get(rel.targetTableId);
    if (!srcTable || !tgtTable) continue;

    const srcCol = srcTable.columns.find((c) => c.id === rel.sourceColumnId);
    const tgtCol = tgtTable.columns.find((c) => c.id === rel.targetColumnId);
    if (!srcCol || !tgtCol) continue;

    if (rel.cardinality === 'N-N') {
      issues.push({
        id: `nn_${rel.id}`,
        severity: 'error',
        code: 'MANY_TO_MANY_UNRESOLVED',
        tableId: srcTable.id,
        relationId: rel.id,
        title: `Direct Many-to-Many (N-N): ${srcTable.name} ↔ ${tgtTable.name}`,
        description:
          'Relational SQL databases cannot store N-N relationships directly without a Junction (bridge) table.',
        fixKind: 'GENERATE_JUNCTION_TABLE',
        fixLabel: `Create "${srcTable.name}_${tgtTable.name}" junction table`,
      });
    }

    if (!areTypesCompatible(srcCol.type, tgtCol.type)) {
      issues.push({
        id: `fk_type_${rel.id}`,
        severity: 'error',
        code: 'FK_TYPE_MISMATCH',
        tableId: srcTable.id,
        columnId: srcCol.id,
        relationId: rel.id,
        title: `FK type mismatch: ${srcTable.name}.${srcCol.name} (${srcCol.type}) → ${tgtTable.name}.${tgtCol.name} (${tgtCol.type})`,
        description:
          'PostgreSQL & MySQL reject Foreign Keys whose column data type does not match the referenced column.',
        fixKind: 'SYNC_FK_TYPE',
        fixLabel: `Change ${srcCol.name} to ${tgtCol.type}`,
      });
    }

    if (!tgtCol.isPrimaryKey && !tgtCol.isUnique) {
      issues.push({
        id: `fk_unique_${rel.id}`,
        severity: 'error',
        code: 'FK_TARGET_NOT_UNIQUE',
        tableId: tgtTable.id,
        columnId: tgtCol.id,
        relationId: rel.id,
        title: `FK target ${tgtTable.name}.${tgtCol.name} is not PK or UNIQUE`,
        description:
          'SQL requires the referenced column of a Foreign Key to have a PRIMARY KEY or UNIQUE constraint.',
        fixKind: 'MARK_TARGET_UNIQUE',
        fixLabel: `Mark ${tgtTable.name}.${tgtCol.name} as UNIQUE`,
      });
    }

    if (rel.onDelete === 'SET NULL' && !srcCol.isNullable) {
      issues.push({
        id: `fk_setnull_${rel.id}`,
        severity: 'error',
        code: 'FK_SET_NULL_ON_NOT_NULL',
        tableId: srcTable.id,
        columnId: srcCol.id,
        relationId: rel.id,
        title: `ON DELETE SET NULL conflicts with NOT NULL on ${srcTable.name}.${srcCol.name}`,
        description:
          'Deleting a parent row will fail at runtime if the child FK column forbids NULL values.',
        fixKind: 'MAKE_FK_NULLABLE',
        fixLabel: `Allow NULL on ${srcCol.name}`,
      });
    }

    // Best practice: Check if FK column is covered by an index or PK
    const isIndexed =
      srcCol.isPrimaryKey ||
      srcCol.isUnique ||
      srcTable.indexes.some((idx) => idx.columnIds[0] === srcCol.id);

    if (!isIndexed) {
      issues.push({
        id: `fk_idx_${rel.id}`,
        severity: 'warning',
        code: 'UNINDEXED_FOREIGN_KEY',
        tableId: srcTable.id,
        columnId: srcCol.id,
        relationId: rel.id,
        title: `Foreign key ${srcTable.name}.${srcCol.name} has no index`,
        description:
          'Unindexed foreign keys often cause slow Sequential Scans during JOINs and cascading deletes.',
        fixKind: 'ADD_FK_INDEX',
        fixLabel: `Add index idx_${srcTable.name}_${srcCol.name}`,
      });
    }
  }

  // Circular FK dependency check via Kahn's Topological Sort
  const topo = topologicalSortTables(schema.tables, schema.relations);
  if (topo.hasCycle) {
    const cycleSet = new Set(topo.cycleTableIds);
    const cycleRels = schema.relations.filter(
      (r) => cycleSet.has(r.sourceTableId) && cycleSet.has(r.targetTableId),
    );
    const hasNullableBreak = cycleRels.some((r) => {
      const col = tableById
        .get(r.sourceTableId)
        ?.columns.find((c) => c.id === r.sourceColumnId);
      return col?.isNullable === true;
    });

    if (!hasNullableBreak && cycleRels[0]) {
      const cycleNames = topo.cycleTableIds
        .map((id) => tableById.get(id)?.name ?? id)
        .join(' ↔ ');
      issues.push({
        id: `fk_cycle_${topo.cycleTableIds.join('_')}`,
        severity: 'error',
        code: 'FK_CYCLE_NON_NULLABLE',
        tableId: cycleRels[0].sourceTableId,
        columnId: cycleRels[0].sourceColumnId,
        relationId: cycleRels[0].id,
        title: `Circular non-nullable FK cycle: ${cycleNames}`,
        description:
          'Inserting rows into mutually dependent NOT NULL tables is impossible without making at least one FK nullable.',
        fixKind: 'MAKE_FK_NULLABLE',
        fixLabel: 'Make cycle FK nullable',
      });
    }
  }

  if (hasSnake && hasCamel) {
    issues.push({
      id: 'mixed_naming_convention',
      severity: 'warning',
      code: 'MIXED_NAMING_STYLE',
      title: 'Mixed naming convention (snake_case & camelCase)',
      description:
        'Consistent snake_case identifiers are recommended across PostgreSQL, MySQL, and SQLite schemas.',
    });
  }

  return issues;
}

/**
 * Pure 1-Click Quick Fix transformer: returns a new SchemaModel with the selected issue resolved.
 */
export function applyLintQuickFix(schema: SchemaModel, issue: SchemaLintIssue): SchemaModel {
  const now = new Date().toISOString();

  switch (issue.fixKind) {
    case 'SYNC_FK_TYPE': {
      const rel = schema.relations.find((r) => r.id === issue.relationId);
      if (!rel) return schema;
      const tgtCol = schema.tables
        .find((t) => t.id === rel.targetTableId)
        ?.columns.find((c) => c.id === rel.targetColumnId);
      if (!tgtCol) return schema;

      return {
        ...schema,
        tables: schema.tables.map((t) =>
          t.id !== rel.sourceTableId
            ? t
            : {
                ...t,
                columns: t.columns.map((c) =>
                  c.id !== rel.sourceColumnId
                    ? c
                    : {
                        ...c,
                        type: tgtCol.type,
                        length: tgtCol.length,
                        precision: tgtCol.precision,
                        scale: tgtCol.scale,
                      },
                ),
              },
        ),
        updatedAt: now,
      };
    }

    case 'MARK_TARGET_UNIQUE': {
      const rel = schema.relations.find((r) => r.id === issue.relationId);
      if (!rel) return schema;
      return {
        ...schema,
        tables: schema.tables.map((t) =>
          t.id !== rel.targetTableId
            ? t
            : {
                ...t,
                columns: t.columns.map((c) =>
                  c.id !== rel.targetColumnId ? c : { ...c, isUnique: true },
                ),
              },
        ),
        updatedAt: now,
      };
    }

    case 'MAKE_FK_NULLABLE': {
      if (!issue.tableId || !issue.columnId) return schema;
      return {
        ...schema,
        tables: schema.tables.map((t) =>
          t.id !== issue.tableId
            ? t
            : {
                ...t,
                columns: t.columns.map((c) =>
                  c.id !== issue.columnId || c.isPrimaryKey ? c : { ...c, isNullable: true },
                ),
              },
        ),
        updatedAt: now,
      };
    }

    case 'ADD_PRIMARY_KEY': {
      if (!issue.tableId) return schema;
      const targetTable = schema.tables.find((t) => t.id === issue.tableId);
      const existingIdCol = targetTable?.columns.find((c) => c.name.toLowerCase() === 'id');
      if (existingIdCol) {
        return {
          ...schema,
          tables: schema.tables.map((t) =>
            t.id !== issue.tableId
              ? t
              : {
                  ...t,
                  columns: t.columns.map((c) =>
                    c.id !== existingIdCol.id
                      ? c
                      : { ...c, isPrimaryKey: true, isNullable: false, isUnique: true },
                  ),
                },
          ),
          updatedAt: now,
        };
      }
      const newPk: ColumnDef = {
        id: `${issue.tableId}_id_${Date.now().toString(36)}`,
        name: 'id',
        type: 'UUID',
        isPrimaryKey: true,
        isNullable: false,
        isUnique: true,
        isAutoIncrement: false,
      };
      return {
        ...schema,
        tables: schema.tables.map((t) =>
          t.id !== issue.tableId ? t : { ...t, columns: [newPk, ...t.columns] },
        ),
        updatedAt: now,
      };
    }

    case 'ADD_FK_INDEX': {
      if (!issue.tableId || !issue.columnId) return schema;
      const tbl = schema.tables.find((t) => t.id === issue.tableId);
      const col = tbl?.columns.find((c) => c.id === issue.columnId);
      if (!tbl || !col) return schema;

      return {
        ...schema,
        tables: schema.tables.map((t) =>
          t.id !== tbl.id
            ? t
            : {
                ...t,
                indexes: [
                  ...t.indexes,
                  {
                    id: `idx_${Date.now().toString(36)}`,
                    name: `idx_${tbl.name}_${col.name}`,
                    columnIds: [col.id],
                    isUnique: false,
                  },
                ],
              },
        ),
        updatedAt: now,
      };
    }

    case 'GENERATE_JUNCTION_TABLE': {
      const rel = schema.relations.find((r) => r.id === issue.relationId);
      if (!rel) return schema;
      const srcTable = schema.tables.find((t) => t.id === rel.sourceTableId);
      const tgtTable = schema.tables.find((t) => t.id === rel.targetTableId);
      if (!srcTable || !tgtTable) return schema;

      const srcPk =
        srcTable.columns.find((c) => c.isPrimaryKey) ??
        srcTable.columns.find((c) => c.id === rel.sourceColumnId) ??
        srcTable.columns[0];
      const tgtPk =
        tgtTable.columns.find((c) => c.isPrimaryKey) ??
        tgtTable.columns.find((c) => c.id === rel.targetColumnId) ??
        tgtTable.columns[0];
      if (!srcPk || !tgtPk) return schema;

      const junctionId = `tbl_junc_${Date.now().toString(36)}`;
      const existingNames = new Set(schema.tables.map((t) => t.name.toLowerCase()));
      let junctionName = `${srcTable.name}_${tgtTable.name}`;
      let suffix = 2;
      while (existingNames.has(junctionName.toLowerCase())) {
        junctionName = `${srcTable.name}_${tgtTable.name}_${suffix++}`;
      }
      const isSelfRef = srcTable.id === tgtTable.id;
      const colAName = isSelfRef ? `source_${srcTable.name}_id` : `${srcTable.name}_id`;
      const colBName = isSelfRef ? `target_${tgtTable.name}_id` : `${tgtTable.name}_id`;
      const colAId = `${junctionId}_a`;
      const colBId = `${junctionId}_b`;

      const junctionTable: TableDef = {
        id: junctionId,
        name: junctionName,
        comment: `Junction table resolving N-N between ${srcTable.name} and ${tgtTable.name}`,
        color: '#8b5cf6',
        position: {
          x: Math.round((srcTable.position.x + tgtTable.position.x) / 2),
          y: Math.round((srcTable.position.y + tgtTable.position.y) / 2) + 90,
        },
        columns: [
          {
            id: colAId,
            name: colAName,
            type: srcPk.type,
            length: srcPk.length,
            isPrimaryKey: true,
            isNullable: false,
            isUnique: false,
            isAutoIncrement: false,
          },
          {
            id: colBId,
            name: colBName,
            type: tgtPk.type,
            length: tgtPk.length,
            isPrimaryKey: true,
            isNullable: false,
            isUnique: false,
            isAutoIncrement: false,
          },
        ],
        indexes: [
          {
            id: `idx_${junctionId}_b`,
            name: `idx_${junctionName}_${colBName}`,
            columnIds: [colBId],
            isUnique: false,
          },
        ],
      };

      const relA: RelationDef = {
        id: `rel_${junctionId}_a`,
        name: `fk_${junctionName}_${srcTable.name}`,
        sourceTableId: junctionId,
        sourceColumnId: colAId,
        targetTableId: srcTable.id,
        targetColumnId: srcPk.id,
        cardinality: 'N-1',
        onDelete: 'CASCADE',
        onUpdate: 'NO ACTION',
      };

      const relB: RelationDef = {
        id: `rel_${junctionId}_b`,
        name: `fk_${junctionName}_${tgtTable.name}`,
        sourceTableId: junctionId,
        sourceColumnId: colBId,
        targetTableId: tgtTable.id,
        targetColumnId: tgtPk.id,
        cardinality: 'N-1',
        onDelete: 'CASCADE',
        onUpdate: 'NO ACTION',
      };

      return {
        ...schema,
        tables: [...schema.tables, junctionTable],
        relations: [...schema.relations.filter((r) => r.id !== rel.id), relA, relB],
        updatedAt: now,
      };
    }

    default:
      return schema;
  }
}
