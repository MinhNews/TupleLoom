import type { SchemaModel } from '@tupleloom/shared';
import { useMemo } from 'react';

/**
 * Renders a crisp live SVG Mini-ERD thumbnail for Figma-style project cards.
 */
export function MiniErdPreview({ schema }: { schema: SchemaModel }) {
  const layout = useMemo(() => {
    if (schema.tables.length === 0) return null;

    const CARD_W = 140;
    const CARD_H = 72;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const t of schema.tables) {
      minX = Math.min(minX, t.position.x);
      minY = Math.min(minY, t.position.y);
      maxX = Math.max(maxX, t.position.x + CARD_W);
      maxY = Math.max(maxY, t.position.y + CARD_H);
    }

    const pad = 40;
    const width = Math.max(320, maxX - minX + pad * 2);
    const height = Math.max(180, maxY - minY + pad * 2);

    return {
      viewBox: `${minX - pad} ${minY - pad} ${width} ${height}`,
      cardW: CARD_W,
      cardH: CARD_H,
    };
  }, [schema.tables]);

  if (!layout) {
    return (
      <div className="flex h-full w-full items-center justify-center text-[11px] font-mono text-[var(--tl-text-subtle)]">
        Empty Canvas
      </div>
    );
  }

  const tableById = new Map(schema.tables.map((t) => [t.id, t]));

  return (
    <svg
      viewBox={layout.viewBox}
      className="h-full w-full"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      {/* Foreign Key Wires */}
      {schema.relations.map((rel) => {
        const src = tableById.get(rel.sourceTableId);
        const tgt = tableById.get(rel.targetTableId);
        if (!src || !tgt) return null;
        const x1 = src.position.x + layout.cardW / 2;
        const y1 = src.position.y + layout.cardH / 2;
        const x2 = tgt.position.x + layout.cardW / 2;
        const y2 = tgt.position.y + layout.cardH / 2;
        return (
          <line
            key={rel.id}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="var(--tl-border-strong)"
            strokeWidth={3}
            strokeLinecap="round"
          />
        );
      })}

      {/* Mini Table Cards */}
      {schema.tables.map((table) => (
        <g key={table.id} transform={`translate(${table.position.x}, ${table.position.y})`}>
          <rect
            width={layout.cardW}
            height={layout.cardH}
            rx={10}
            fill="var(--tl-bg-elevated)"
            stroke="var(--tl-border-strong)"
            strokeWidth={2}
          />
          <rect width={layout.cardW} height={18} rx={8} fill={table.color} fillOpacity={0.85} />
          <rect x={12} y={30} width={82} height={7} rx={3} fill="var(--tl-border-strong)" />
          <rect x={12} y={44} width={104} height={6} rx={3} fill="var(--tl-border)" />
          <rect x={12} y={56} width={64} height={6} rx={3} fill="var(--tl-border)" />
        </g>
      ))}
    </svg>
  );
}
