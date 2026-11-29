import type { SchemaModel } from '@tupleloom/shared';

interface MiniDiagramPreviewProps {
  schema: SchemaModel;
}

export function MiniDiagramPreview({ schema }: MiniDiagramPreviewProps) {
  const activePage =
    schema.diagram?.pages.find((p) => p.id === schema.diagram?.activePageId) ??
    schema.diagram?.pages[0];
  const nodes = activePage?.nodes ?? [];
  const edges = activePage?.edges ?? [];

  if (nodes.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center text-[11px] text-[var(--tl-text-subtle)]">
        Empty diagram canvas
      </div>
    );
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    minX = Math.min(minX, n.position.x);
    minY = Math.min(minY, n.position.y);
    maxX = Math.max(maxX, n.position.x + n.size.width);
    maxY = Math.max(maxY, n.position.y + n.size.height);
  }

  const pad = 40;
  const vbX = minX - pad;
  const vbY = minY - pad;
  const vbW = Math.max(260, maxX - minX + pad * 2);
  const vbH = Math.max(160, maxY - minY + pad * 2);

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  return (
    <svg
      viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
      className="h-full w-full"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      {edges.map((e) => {
        const src = nodeMap.get(e.source);
        const tgt = nodeMap.get(e.target);
        if (!src || !tgt) return null;
        const x1 = src.position.x + src.size.width / 2;
        const y1 = src.position.y + src.size.height / 2;
        const x2 = tgt.position.x + tgt.size.width / 2;
        const y2 = tgt.position.y + tgt.size.height / 2;
        return (
          <line
            key={e.id}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={e.stroke ?? '#818cf8'}
            strokeWidth={Math.max(2, vbW / 240)}
            strokeOpacity={0.6}
            strokeDasharray={e.lineStyle === 'dashed' ? '8 6' : undefined}
          />
        );
      })}

      {nodes.map((n) => {
        const fill = n.style?.fill ?? '#1e2436';
        const stroke = n.style?.stroke ?? '#818cf8';
        const rx =
          n.kind === 'ellipse' || n.kind === 'useCase' || n.kind === 'terminator'
            ? Math.min(n.size.width, n.size.height) / 2
            : 8;

        if (n.kind === 'diamond' || n.kind === 'decision') {
          const cx = n.position.x + n.size.width / 2;
          const cy = n.position.y + n.size.height / 2;
          const pts = `${cx},${n.position.y} ${n.position.x + n.size.width},${cy} ${cx},${n.position.y + n.size.height} ${n.position.x},${cy}`;
          return (
            <polygon
              key={n.id}
              points={pts}
              fill={fill}
              stroke={stroke}
              strokeWidth={Math.max(2, vbW / 220)}
            />
          );
        }

        return (
          <rect
            key={n.id}
            x={n.position.x}
            y={n.position.y}
            width={n.size.width}
            height={n.size.height}
            rx={rx}
            fill={fill}
            stroke={stroke}
            strokeWidth={Math.max(2, vbW / 220)}
          />
        );
      })}
    </svg>
  );
}
