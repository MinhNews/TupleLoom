import type { ColumnDef, RelationDef, SchemaModel, TableDef } from '@tupleloom/shared';

export interface TableColumnDiff {
  added: ColumnDef[];
  removed: ColumnDef[];
  modified: { before: ColumnDef; after: ColumnDef; changes: string[] }[];
}

export interface SchemaDiffResult {
  addedTables: TableDef[];
  removedTables: TableDef[];
  modifiedTables: {
    tableName: string;
    columnDiff: TableColumnDiff;
  }[];
  addedRelations: RelationDef[];
  removedRelations: RelationDef[];
  totalChanges: number;
}

/**
 * Computes a structured visual diff between a baseline snapshot and the current SchemaModel.
 */
export function diffSchemas(base: SchemaModel, current: SchemaModel): SchemaDiffResult {
  const baseTables = new Map(base.tables.map((t) => [t.name.toLowerCase(), t]));
  const currTables = new Map(current.tables.map((t) => [t.name.toLowerCase(), t]));

  const addedTables = current.tables.filter((t) => !baseTables.has(t.name.toLowerCase()));
  const removedTables = base.tables.filter((t) => !currTables.has(t.name.toLowerCase()));

  const modifiedTables: SchemaDiffResult['modifiedTables'] = [];

  for (const currTable of current.tables) {
    const prevTable = baseTables.get(currTable.name.toLowerCase());
    if (!prevTable) continue;

    const prevCols = new Map(prevTable.columns.map((c) => [c.name.toLowerCase(), c]));
    const currCols = new Map(currTable.columns.map((c) => [c.name.toLowerCase(), c]));

    const added = currTable.columns.filter((c) => !prevCols.has(c.name.toLowerCase()));
    const removed = prevTable.columns.filter((c) => !currCols.has(c.name.toLowerCase()));
    const modified: TableColumnDiff['modified'] = [];

    for (const c of currTable.columns) {
      const prev = prevCols.get(c.name.toLowerCase());
      if (!prev) continue;
      const changes: string[] = [];
      if (prev.type !== c.type) changes.push(`type: ${prev.type} → ${c.type}`);
      if (prev.length !== c.length) changes.push(`length: ${prev.length ?? '-'} → ${c.length ?? '-'}`);
      if (prev.isPrimaryKey !== c.isPrimaryKey) changes.push(`PK: ${prev.isPrimaryKey} → ${c.isPrimaryKey}`);
      if (prev.isNullable !== c.isNullable) changes.push(`nullable: ${prev.isNullable} → ${c.isNullable}`);
      if (prev.isUnique !== c.isUnique) changes.push(`unique: ${prev.isUnique} → ${c.isUnique}`);
      if (prev.isAutoIncrement !== c.isAutoIncrement) {
        changes.push(`AI: ${prev.isAutoIncrement} → ${c.isAutoIncrement}`);
      }
      if (prev.precision !== c.precision || prev.scale !== c.scale) {
        changes.push(`precision: ${prev.precision ?? '-'}/${prev.scale ?? '-'} → ${c.precision ?? '-'}/${c.scale ?? '-'}`);
      }
      if (prev.defaultValue !== c.defaultValue) {
        changes.push(`default: ${prev.defaultValue ?? 'none'} → ${c.defaultValue ?? 'none'}`);
      }
      if (changes.length > 0) {
        modified.push({ before: prev, after: c, changes });
      }
    }

    if (added.length > 0 || removed.length > 0 || modified.length > 0) {
      modifiedTables.push({
        tableName: currTable.name,
        columnDiff: { added, removed, modified },
      });
    }
  }

  const relKey = (s: SchemaModel, r: RelationDef) => {
    const st = s.tables.find((t) => t.id === r.sourceTableId)?.name ?? r.sourceTableId;
    const sc =
      s.tables.find((t) => t.id === r.sourceTableId)?.columns.find((c) => c.id === r.sourceColumnId)
        ?.name ?? r.sourceColumnId;
    const tt = s.tables.find((t) => t.id === r.targetTableId)?.name ?? r.targetTableId;
    const tc =
      s.tables.find((t) => t.id === r.targetTableId)?.columns.find((c) => c.id === r.targetColumnId)
        ?.name ?? r.targetColumnId;
    return `${st}.${sc}->${tt}.${tc}:${r.cardinality}:${r.onDelete}:${r.onUpdate}`;
  };

  const baseRelKeys = new Set(base.relations.map((r) => relKey(base, r)));
  const currRelKeys = new Set(current.relations.map((r) => relKey(current, r)));

  const addedRelations = current.relations.filter((r) => !baseRelKeys.has(relKey(current, r)));
  const removedRelations = base.relations.filter((r) => !currRelKeys.has(relKey(base, r)));

  const totalChanges =
    addedTables.length +
    removedTables.length +
    modifiedTables.reduce(
      (acc, mt) =>
        acc +
        mt.columnDiff.added.length +
        mt.columnDiff.removed.length +
        mt.columnDiff.modified.length,
      0,
    ) +
    addedRelations.length +
    removedRelations.length;

  return {
    addedTables,
    removedTables,
    modifiedTables,
    addedRelations,
    removedRelations,
    totalChanges,
  };
}
