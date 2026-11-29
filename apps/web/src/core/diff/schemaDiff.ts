import type { ColumnDef, RelationDef, SchemaModel, TableDef } from '@tupleloom/shared';

export interface TableColumnDiff {
  added: ColumnDef[];
  removed: ColumnDef[];
  modified: { before: ColumnDef; after: ColumnDef; changes: string[] }[];
}

export interface DiagramDiffSummary {
  addedPages: string[];
  removedPages: string[];
  addedNodes: { page: string; label: string; kind: string }[];
  removedNodes: { page: string; label: string; kind: string }[];
  modifiedNodes: { page: string; label: string }[];
  addedEdgesCount: number;
  removedEdgesCount: number;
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
  diagramDiff?: DiagramDiffSummary;
  totalChanges: number;
}

/**
 * Computes a structured visual diff between a baseline snapshot and the current SchemaModel.
 * Supports both Database (ERD) and Visual Diagram projects.
 */
export function diffSchemas(base: SchemaModel, current: SchemaModel): SchemaDiffResult {
  if (current.projectType === 'diagram' || base.projectType === 'diagram') {
    const basePages = base.diagram?.pages ?? [];
    const currPages = current.diagram?.pages ?? [];
    const basePageMap = new Map(basePages.map((p) => [p.id, p]));
    const currPageMap = new Map(currPages.map((p) => [p.id, p]));

    const addedPages = currPages.filter((p) => !basePageMap.has(p.id)).map((p) => p.name);
    const removedPages = basePages.filter((p) => !currPageMap.has(p.id)).map((p) => p.name);

    const addedNodes: DiagramDiffSummary['addedNodes'] = [];
    const removedNodes: DiagramDiffSummary['removedNodes'] = [];
    const modifiedNodes: DiagramDiffSummary['modifiedNodes'] = [];
    let addedEdgesCount = 0;
    let removedEdgesCount = 0;

    for (const cp of currPages) {
      const bp = basePageMap.get(cp.id);
      if (!bp) {
        for (const n of cp.nodes) {
          addedNodes.push({ page: cp.name, label: n.label || n.kind, kind: n.kind });
        }
        addedEdgesCount += cp.edges.length;
        continue;
      }
      const bNodeMap = new Map(bp.nodes.map((n) => [n.id, n]));
      const cNodeMap = new Map(cp.nodes.map((n) => [n.id, n]));

      for (const n of cp.nodes) {
        const prev = bNodeMap.get(n.id);
        if (!prev) {
          addedNodes.push({ page: cp.name, label: n.label || n.kind, kind: n.kind });
        } else if (
          prev.label !== n.label ||
          prev.kind !== n.kind ||
          prev.codeSource !== n.codeSource ||
          JSON.stringify(prev.attributes ?? []) !== JSON.stringify(n.attributes ?? []) ||
          JSON.stringify(prev.methods ?? []) !== JSON.stringify(n.methods ?? [])
        ) {
          modifiedNodes.push({ page: cp.name, label: n.label || n.kind });
        }
      }
      for (const n of bp.nodes) {
        if (!cNodeMap.has(n.id)) {
          removedNodes.push({ page: bp.name, label: n.label || n.kind, kind: n.kind });
        }
      }

      const bEdgeIds = new Set(bp.edges.map((e) => `${e.source}->${e.target}:${e.label ?? ''}`));
      const cEdgeIds = new Set(cp.edges.map((e) => `${e.source}->${e.target}:${e.label ?? ''}`));
      for (const id of cEdgeIds) {
        if (!bEdgeIds.has(id)) addedEdgesCount++;
      }
      for (const id of bEdgeIds) {
        if (!cEdgeIds.has(id)) removedEdgesCount++;
      }
    }

    for (const bp of basePages) {
      if (!currPageMap.has(bp.id)) {
        for (const n of bp.nodes) {
          removedNodes.push({ page: bp.name, label: n.label || n.kind, kind: n.kind });
        }
        removedEdgesCount += bp.edges.length;
      }
    }

    const totalChanges =
      addedPages.length +
      removedPages.length +
      addedNodes.length +
      removedNodes.length +
      modifiedNodes.length +
      addedEdgesCount +
      removedEdgesCount;

    return {
      addedTables: [],
      removedTables: [],
      modifiedTables: [],
      addedRelations: [],
      removedRelations: [],
      diagramDiff: {
        addedPages,
        removedPages,
        addedNodes,
        removedNodes,
        modifiedNodes,
        addedEdgesCount,
        removedEdgesCount,
      },
      totalChanges,
    };
  }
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
