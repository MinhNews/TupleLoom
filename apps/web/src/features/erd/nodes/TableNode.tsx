import type { TableDef } from '@tupleloom/shared';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { AlertTriangle, GitFork, KeyRound, Link2, ListTree, Plus, XCircle } from 'lucide-react';
import { memo } from 'react';
import { useCollabStore } from '@/stores/useCollabStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { cn } from '@/utils/cn';

export interface TableNodeData extends Record<string, unknown> {
  table: TableDef;
  fkColumnIds: string[];
  outgoingTargets: string[];
  errorCount?: number;
  warningCount?: number;
}

export type ErdTableNode = Node<TableNodeData, 'tableNode'>;

export const TableNode = memo(function TableNode({ data, selected }: NodeProps<ErdTableNode>) {
  const { table, fkColumnIds, outgoingTargets, errorCount = 0, warningCount = 0 } = data;
  const showColumnTypes = useSettingsStore((s) => s.settings.canvas.showColumnTypes);
  const addColumn = useSchemaStore((s) => s.addColumn);
  const selectTable = useSchemaStore((s) => s.selectTable);
  const isReadOnly = useCollabStore((s) => s.myRole === 'viewer');

  const fkSet = new Set(fkColumnIds);

  const handleQuickAddColumn = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isReadOnly) return;
    const existingCols = new Set(table.columns.map((c) => c.name.toLowerCase()));
    let nextIdx = table.columns.length + 1;
    while (existingCols.has(`column_${nextIdx}`)) nextIdx++;
    addColumn(table.id, {
      id: `${table.id}_col_${Date.now().toString(36)}`,
      name: `column_${nextIdx}`,
      type: 'VARCHAR',
      length: 255,
      isPrimaryKey: false,
      isNullable: true,
      isUnique: false,
      isAutoIncrement: false,
    });
    selectTable(table.id);
  };

  return (
    <div
      className={cn(
        'w-[272px] rounded-xl border bg-[var(--tl-bg-elevated)] text-[var(--tl-text)] shadow-sm',
        selected
          ? 'border-[var(--tl-accent)] ring-2 ring-[var(--tl-accent-ring)] shadow-lg'
          : 'border-[var(--tl-border-strong)] hover:border-[var(--tl-text-subtle)]',
      )}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between gap-2 rounded-t-[11px] border-b border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-3 py-2 cursor-grab active:cursor-grabbing"
        style={{
          borderTopWidth: '3px',
          borderTopColor: table.color,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: table.color }}
          />
          <span className="truncate font-mono text-xs font-semibold tracking-[-0.01em]">
            {table.name}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {errorCount > 0 && (
            <span
              title={`${errorCount} SQL blocking error(s)`}
              className="inline-flex items-center gap-0.5 rounded bg-rose-500/20 px-1 py-0.5 font-mono text-[9px] font-semibold tabular-nums text-rose-400"
            >
              <XCircle className="h-2.5 w-2.5" />
              {errorCount}
            </span>
          )}
          {errorCount === 0 && warningCount > 0 && (
            <span
              title={`${warningCount} design warning(s)`}
              className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1 py-0.5 font-mono text-[9px] font-semibold tabular-nums text-amber-400"
            >
              <AlertTriangle className="h-2.5 w-2.5" />
              {warningCount}
            </span>
          )}
          <span className="rounded bg-[var(--tl-bg)] border border-[var(--tl-border)] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--tl-text-muted)]">
            {table.columns.length}
          </span>
          {!isReadOnly && (
            <button
              type="button"
              onClick={handleQuickAddColumn}
              title="Add column"
              className="nodrag tl-pressable flex h-5 w-5 items-center justify-center rounded text-[var(--tl-text-muted)] hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-accent-text)] cursor-pointer"
            >
              <Plus className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Column Rows with Left (Target) & Right (Source) Handles for FK dragging */}
      <div className="divide-y divide-[var(--tl-border)]/60">
        {table.columns.length === 0 ? (
          <div className="px-3 py-2.5 text-[11px] italic text-[var(--tl-text-subtle)]">
            No columns yet
          </div>
        ) : (
          table.columns.map((col) => {
            const isFk = fkSet.has(col.id);
            return (
              <div
                key={col.id}
                className="group relative flex h-7 items-center justify-between gap-2 px-3 text-[11px] hover:bg-[var(--tl-bg-hover)]/70"
              >
                <Handle
                  type="target"
                  position={Position.Left}
                  id={`${col.id}:target`}
                  className="!h-2.5 !w-2.5 !-left-[6px] !border-[1.5px] !border-[var(--tl-bg-elevated)] !bg-[var(--tl-border-strong)] group-hover:!bg-[var(--tl-accent)] !transition-colors"
                />

                <div className="flex items-center gap-1.5 min-w-0">
                  {col.isPrimaryKey ? (
                    <KeyRound className="h-3 w-3 shrink-0 text-amber-400" />
                  ) : isFk ? (
                    <Link2 className="h-3 w-3 shrink-0 text-cyan-400" />
                  ) : (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--tl-border-strong)] ml-0.5 mr-0.5" />
                  )}
                  <span
                    className={cn(
                      'truncate font-mono',
                      col.isPrimaryKey && 'font-semibold text-[var(--tl-text)]',
                      !col.isPrimaryKey && 'text-[var(--tl-text)]/90',
                    )}
                  >
                    {col.name}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0 tabular-nums">
                  {!col.isNullable && !col.isPrimaryKey && (
                    <span
                      title="NOT NULL"
                      className="text-[9px] font-semibold text-[var(--tl-text-subtle)]"
                    >
                      NN
                    </span>
                  )}
                  {col.isPrimaryKey && (
                    <span className="rounded bg-amber-500/15 px-1 text-[9px] font-semibold text-amber-400">
                      PK
                    </span>
                  )}
                  {isFk && (
                    <span className="rounded bg-cyan-500/15 px-1 text-[9px] font-semibold text-cyan-400">
                      FK
                    </span>
                  )}
                  {showColumnTypes && (
                    <span className="font-mono text-[10px] text-[var(--tl-text-subtle)]">
                      {col.type}
                      {col.type === 'VARCHAR' && col.length ? `(${col.length})` : ''}
                    </span>
                  )}
                </div>

                <Handle
                  type="source"
                  position={Position.Right}
                  id={`${col.id}:source`}
                  className="!h-2.5 !w-2.5 !-right-[6px] !border-[1.5px] !border-[var(--tl-bg-elevated)] !bg-[var(--tl-border-strong)] group-hover:!bg-[var(--tl-accent)] !transition-colors"
                />
              </div>
            );
          })
        )}
      </div>

      {/* Footer Metadata Strip */}
      <div className="flex items-center justify-between gap-2 rounded-b-[11px] border-t border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-3 py-1.5 text-[10px] font-mono tabular-nums text-[var(--tl-text-subtle)]">
        <span className="inline-flex items-center gap-1 truncate">
          <GitFork className="h-3 w-3 shrink-0 text-cyan-400/80" />
          <span className="truncate">
            {outgoingTargets.length > 0 ? `→ ${outgoingTargets.join(', ')}` : 'root'}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 shrink-0">
          <ListTree className="h-3 w-3 shrink-0" />
          <span>{table.indexes.length} IDX</span>
        </span>
      </div>
    </div>
  );
});
