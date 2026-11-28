import type { RelationDef, TableDef } from '@tupleloom/shared';

export interface TopologicalSortResult {
  /** Tables ordered so parent (referenced) tables always precede child (referencing) tables */
  orderedTables: TableDef[];
  /** True if a circular foreign key dependency was detected between distinct tables */
  hasCycle: boolean;
  /** Table IDs participating in or blocked by a cycle */
  cycleTableIds: string[];
}

/**
 * Orders database tables using Kahn's Algorithm so DDL creation and FK-aware seeding
 * always process parent tables before child tables.
 * Self-referencing foreign keys (e.g. categories.parent_id -> categories.id) are allowed
 * without triggering a false cycle.
 */
export function topologicalSortTables(
  tables: TableDef[],
  relations: RelationDef[],
): TopologicalSortResult {
  const tableById = new Map<string, TableDef>();
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, Set<string>>();

  for (const table of tables) {
    tableById.set(table.id, table);
    inDegree.set(table.id, 0);
    dependents.set(table.id, new Set());
  }

  // Relation: sourceTable (child with FK) references targetTable (parent with PK)
  // Therefore targetTable must come BEFORE sourceTable (edge: target -> source)
  for (const rel of relations) {
    if (rel.sourceTableId === rel.targetTableId) {
      continue; // Self-reference is valid in SQL
    }
    if (!tableById.has(rel.sourceTableId) || !tableById.has(rel.targetTableId)) {
      continue;
    }
    const children = dependents.get(rel.targetTableId);
    if (children && !children.has(rel.sourceTableId)) {
      children.add(rel.sourceTableId);
      inDegree.set(rel.sourceTableId, (inDegree.get(rel.sourceTableId) ?? 0) + 1);
    }
  }

  // Seed queue with all root tables (in-degree === 0), preserving original order for determinism
  const queue: string[] = [];
  for (const table of tables) {
    if ((inDegree.get(table.id) ?? 0) === 0) {
      queue.push(table.id);
    }
  }

  const orderedIds: string[] = [];
  let head = 0;

  while (head < queue.length) {
    const currentId = queue[head++];
    if (!currentId) continue;
    orderedIds.push(currentId);

    const children = dependents.get(currentId);
    if (!children) continue;
    for (const childId of children) {
      const nextDegree = (inDegree.get(childId) ?? 1) - 1;
      inDegree.set(childId, nextDegree);
      if (nextDegree === 0) {
        queue.push(childId);
      }
    }
  }

  const orderedSet = new Set(orderedIds);
  const cycleTableIds = tables.filter((t) => !orderedSet.has(t.id)).map((t) => t.id);

  // Append any cyclic tables deterministically so callers never silently lose tables
  const finalIds = [...orderedIds, ...cycleTableIds];
  const orderedTables = finalIds
    .map((id) => tableById.get(id))
    .filter((t): t is TableDef => t !== undefined);

  return {
    orderedTables,
    hasCycle: cycleTableIds.length > 0,
    cycleTableIds,
  };
}
