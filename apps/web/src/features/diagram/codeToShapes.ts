import dagre from '@dagrejs/dagre';
import type { DiagramEdgeDef, DiagramNodeDef, DiagramShapeKind, SchemaModel } from '@tupleloom/shared';
import { createDiagramNodeFromKind } from './shapeCatalog';

export interface ParsedDiagramGraph {
  nodes: DiagramNodeDef[];
  edges: DiagramEdgeDef[];
}

function layoutGraph(nodes: DiagramNodeDef[], edges: DiagramEdgeDef[]): ParsedDiagramGraph {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', nodesep: 56, ranksep: 84 });

  for (const n of nodes) {
    g.setNode(n.id, { width: n.size.width, height: n.size.height });
  }
  for (const e of edges) {
    if (g.hasNode(e.source) && g.hasNode(e.target)) {
      g.setEdge(e.source, e.target);
    }
  }
  dagre.layout(g);

  return {
    nodes: nodes.map((n) => {
      const pos = g.node(n.id) as { x: number; y: number } | undefined;
      if (!pos) return n;
      return {
        ...n,
        position: {
          x: Math.round(pos.x - n.size.width / 2) + 80,
          y: Math.round(pos.y - n.size.height / 2) + 80,
        },
      };
    }),
    edges,
  };
}

function parseMermaidToken(raw: string): { id: string; label: string; kind: DiagramShapeKind } {
  const trimmed = raw.trim();
  const diamond = trimmed.match(/^([A-Za-z0-9_]+)\{([^}]+)\}$/);
  if (diamond) return { id: diamond[1]!, label: diamond[2]!.trim(), kind: 'decision' };

  const pill = trimmed.match(/^([A-Za-z0-9_]+)\(\[([^\]]+)\]\)$/);
  if (pill) return { id: pill[1]!, label: pill[2]!.trim(), kind: 'terminator' };

  const circle = trimmed.match(/^([A-Za-z0-9_]+)\(\(([^)]+)\)\)$/);
  if (circle) return { id: circle[1]!, label: circle[2]!.trim(), kind: 'ellipse' };

  const rounded = trimmed.match(/^([A-Za-z0-9_]+)\(([^)]+)\)$/);
  if (rounded) return { id: rounded[1]!, label: rounded[2]!.trim(), kind: 'roundedRect' };

  const cylinder = trimmed.match(/^([A-Za-z0-9_]+)\[\(([^)]+)\)\]$/);
  if (cylinder) return { id: cylinder[1]!, label: cylinder[2]!.trim(), kind: 'cylinder' };

  const rect = trimmed.match(/^([A-Za-z0-9_]+)\[([^\]]+)\]$/);
  if (rect) return { id: rect[1]!, label: rect[2]!.trim(), kind: 'process' };

  const bare = trimmed.replace(/[^A-Za-z0-9_]/g, '') || `node_${Math.random().toString(36).slice(2, 6)}`;
  return { id: bare, label: trimmed, kind: 'process' };
}

/**
 * Parses common Mermaid (flowchart/graph/classDiagram) or PlantUML (usecase/class/arrow) syntax
 * into editable DiagramNodeDef + DiagramEdgeDef graphs.
 */
export function parseCodeToEditableShapes(
  language: 'mermaid' | 'plantuml',
  code: string,
): ParsedDiagramGraph {
  const nodeMap = new Map<string, DiagramNodeDef>();
  const edges: DiagramEdgeDef[] = [];

  const ensureNode = (key: string, label: string, kind: DiagramShapeKind): DiagramNodeDef => {
    const existing = nodeMap.get(key);
    if (existing) {
      if (label && existing.label === key && label !== key) {
        existing.label = label;
      }
      return existing;
    }
    const created = createDiagramNodeFromKind(kind, { x: 100, y: 100 });
    created.label = label.replace(/^["']|["']$/g, '');
    nodeMap.set(key, created);
    return created;
  };

  const lines = code
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%') && !l.startsWith("'") && !l.startsWith('@'));

  for (const line of lines) {
    if (/^(flowchart|graph|sequenceDiagram|classDiagram|stateDiagram|direction)\b/i.test(line)) {
      continue;
    }

    if (language === 'plantuml') {
      const actorMatch = line.match(/^actor\s+["']?([^"'\s]+)["']?(?:\s+as\s+(\w+))?/i);
      if (actorMatch) {
        ensureNode(actorMatch[2] ?? actorMatch[1]!, actorMatch[1]!, 'actor');
        continue;
      }
      const ucMatch = line.match(/^usecase\s+["']([^"']+)["'](?:\s+as\s+(\w+))?/i);
      if (ucMatch) {
        ensureNode(ucMatch[2] ?? ucMatch[1]!, ucMatch[1]!, 'useCase');
        continue;
      }
      const classMatch = line.match(/^class\s+(\w+)/i);
      if (classMatch) {
        ensureNode(classMatch[1]!, classMatch[1]!, 'umlClass');
        continue;
      }
    }

    // Generic arrow pattern: A -->|label| B  or  A --> B : label  or  A -.-> B
    const arrowMatch = line.match(
      /^(.+?)\s*(-->|\.\.>|-\.->|-->|--|->|<--|<-->)\s*(?:\|([^|]+)\|)?\s*(.+?)(?:\s*:\s*(.+))?$/,
    );
    if (arrowMatch) {
      const srcInfo = parseMermaidToken(arrowMatch[1]!);
      const arrowToken = arrowMatch[2]!;
      const pipeLabel = arrowMatch[3]?.trim();
      const tgtInfo = parseMermaidToken(arrowMatch[4]!);
      const colonLabel = arrowMatch[5]?.trim();

      const srcNode = ensureNode(srcInfo.id, srcInfo.label, srcInfo.kind);
      const tgtNode = ensureNode(tgtInfo.id, tgtInfo.label, tgtInfo.kind);

      edges.push({
        id: `de_${Date.now().toString(36)}_${edges.length}_${Math.random().toString(36).slice(2, 5)}`,
        source: srcNode.id,
        target: tgtNode.id,
        label: pipeLabel || colonLabel || undefined,
        edgeType: 'smoothstep',
        lineStyle: arrowToken.includes('.') ? 'dashed' : 'solid',
        stroke: '#818cf8',
        strokeWidth: 2,
        startArrow: arrowToken.startsWith('<') ? 'arrow' : 'none',
        endArrow: arrowToken.endsWith('>') ? 'arrow' : 'none',
      });
    }
  }

  return layoutGraph([...nodeMap.values()], edges);
}

/**
 * Converts a Database ERD SchemaModel into an editable UML Class Diagram graph (1-click bridge).
 */
export function convertErdToClassDiagram(schema: SchemaModel): ParsedDiagramGraph {
  const nodes: DiagramNodeDef[] = [];
  const tableToNodeId = new Map<string, string>();

  for (const table of schema.tables) {
    const node = createDiagramNodeFromKind('umlClass', { ...table.position });
    const pascalName = table.name
      .split(/[_\s-]+/)
      .filter(Boolean)
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join('');
    node.label = pascalName || table.name;
    node.attributes = table.columns.map((c) => {
      const vis = c.isPrimaryKey ? '+' : '-';
      const nullSuffix = c.isNullable ? '?' : '';
      return `${vis} ${c.name}${nullSuffix}: ${c.type.toLowerCase()}`;
    });
    node.methods = [
      `+ create(): ${node.label}`,
      `+ findById(id): ${node.label}`,
      `+ update(): void`,
      `+ delete(): void`,
    ];
    node.size = {
      width: 240,
      height: Math.max(150, 72 + node.attributes.length * 18 + node.methods.length * 18),
    };
    node.style = {
      ...node.style,
      stroke: table.color || '#6366f1',
    };
    nodes.push(node);
    tableToNodeId.set(table.id, node.id);
  }

  const edges: DiagramEdgeDef[] = schema.relations
    .map((rel, idx): DiagramEdgeDef | null => {
      const src = tableToNodeId.get(rel.sourceTableId);
      const tgt = tableToNodeId.get(rel.targetTableId);
      if (!src || !tgt) return null;
      return {
        id: `de_erd_${idx}_${Date.now().toString(36)}`,
        source: src,
        target: tgt,
        label: rel.cardinality,
        edgeType: 'smoothstep',
        lineStyle: 'solid',
        stroke: '#818cf8',
        strokeWidth: 2,
        startArrow: rel.cardinality === '1-N' ? 'diamondHollow' : 'none',
        endArrow: 'arrow',
      };
    })
    .filter((e): e is DiagramEdgeDef => e !== null);

  return layoutGraph(nodes, edges);
}
