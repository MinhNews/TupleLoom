import dagre from '@dagrejs/dagre';
import type { LayoutDirection, Position, RelationDef, TableDef } from '@tupleloom/shared';

const TABLE_CARD_WIDTH = 272;
const TABLE_HEADER_HEIGHT = 40;
const TABLE_ROW_HEIGHT = 28;
const TABLE_FOOTER_HEIGHT = 30;

export function estimateTableHeight(table: TableDef): number {
  return TABLE_HEADER_HEIGHT + Math.max(1, table.columns.length) * TABLE_ROW_HEIGHT + TABLE_FOOTER_HEIGHT;
}

/**
 * Computes clean, non-overlapping ERD positions for tables using Dagre directed graph layout.
 */
export function computeAutoLayout(
  tables: TableDef[],
  relations: RelationDef[],
  direction: LayoutDirection = 'LR',
): Record<string, Position> {
  const graph = new dagre.graphlib.Graph();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({
    rankdir: direction,
    nodesep: 64,
    ranksep: 110,
    edgesep: 32,
    marginx: 60,
    marginy: 60,
  });

  const tableIds = new Set(tables.map((t) => t.id));

  for (const table of tables) {
    graph.setNode(table.id, {
      width: TABLE_CARD_WIDTH,
      height: estimateTableHeight(table),
    });
  }

  for (const rel of relations) {
    if (
      rel.sourceTableId !== rel.targetTableId &&
      tableIds.has(rel.sourceTableId) &&
      tableIds.has(rel.targetTableId)
    ) {
      // Parent -> Child gives natural left-to-right or top-to-bottom hierarchy
      graph.setEdge(rel.targetTableId, rel.sourceTableId);
    }
  }

  dagre.layout(graph);

  const positions: Record<string, Position> = {};
  for (const table of tables) {
    const node = graph.node(table.id) as { x: number; y: number; width: number; height: number } | undefined;
    if (node && Number.isFinite(node.x) && Number.isFinite(node.y)) {
      positions[table.id] = {
        x: Math.round(node.x - node.width / 2),
        y: Math.round(node.y - node.height / 2),
      };
    } else {
      positions[table.id] = table.position;
    }
  }

  return positions;
}
