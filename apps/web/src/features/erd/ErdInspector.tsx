import {
  ColumnDataTypeSchema,
  type Cardinality,
  type ColumnDataType,
  type ReferentialAction,
} from '@tupleloom/shared';
import {
  ArrowDown,
  ArrowUp,
  GitFork,
  KeyRound,
  ListTree,
  Plus,
  StickyNote,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useCollabStore } from '@/stores/useCollabStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { cn } from '@/utils/cn';

const SWATCH_COLORS = [
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#06b6d4',
  '#8b5cf6',
  '#f43f5e',
  '#3b82f6',
  '#64748b',
];

const DATA_TYPES: ColumnDataType[] = ColumnDataTypeSchema.options;
const CARDINALITIES: Cardinality[] = ['1-1', '1-N', 'N-1', 'N-N'];
const REF_ACTIONS: ReferentialAction[] = [
  'NO ACTION',
  'CASCADE',
  'RESTRICT',
  'SET NULL',
  'SET DEFAULT',
];

export function ErdInspector() {
  const { t } = useTranslation();
  const isReadOnly = useCollabStore((s) => s.myRole === 'viewer');
  const schema = useSchemaStore((s) => s.schema);
  const selectedTableId = useSchemaStore((s) => s.selectedTableId);
  const selectedRelationId = useSchemaStore((s) => s.selectedRelationId);
  const selectedGroupId = useSchemaStore((s) => s.selectedGroupId);
  const selectedNoteId = useSchemaStore((s) => s.selectedNoteId);
  const clearSelection = useSchemaStore((s) => s.clearSelection);

  const updateTable = useSchemaStore((s) => s.updateTable);
  const removeTable = useSchemaStore((s) => s.removeTable);
  const addColumn = useSchemaStore((s) => s.addColumn);
  const updateColumn = useSchemaStore((s) => s.updateColumn);
  const removeColumn = useSchemaStore((s) => s.removeColumn);
  const moveColumn = useSchemaStore((s) => s.moveColumn);
  const addIndex = useSchemaStore((s) => s.addIndex);
  const removeIndex = useSchemaStore((s) => s.removeIndex);

  const updateRelation = useSchemaStore((s) => s.updateRelation);
  const removeRelation = useSchemaStore((s) => s.removeRelation);
  const updateGroup = useSchemaStore((s) => s.updateGroup);
  const removeGroup = useSchemaStore((s) => s.removeGroup);
  const updateNote = useSchemaStore((s) => s.updateNote);
  const removeNote = useSchemaStore((s) => s.removeNote);

  const [newIndexColId, setNewIndexColId] = useState('');
  const [newIndexUnique, setNewIndexUnique] = useState(false);
  const [confirmDeleteTable, setConfirmDeleteTable] = useState(false);

  const selectedTable = schema.tables.find((tb) => tb.id === selectedTableId);
  const selectedRelation = schema.relations.find((r) => r.id === selectedRelationId);
  const selectedGroup = schema.groups.find((g) => g.id === selectedGroupId);
  const selectedNote = schema.notes.find((n) => n.id === selectedNoteId);

  if (!selectedTable && !selectedRelation && !selectedGroup && !selectedNote) {
    return null;
  }

  return (
    <aside className="fixed inset-x-0 bottom-0 z-30 flex h-[72dvh] w-full flex-col rounded-t-2xl border-t border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] shadow-2xl select-none md:static md:z-auto md:h-full md:w-80 md:shrink-0 md:rounded-none md:border-t-0 md:border-l md:border-[var(--tl-border)] md:shadow-none">
      <div className="flex justify-center pt-2 pb-0.5 md:hidden" aria-hidden="true">
        <span className="h-1 w-10 rounded-full bg-[var(--tl-border-strong)]" />
      </div>
      {isReadOnly && (
        <div className="flex items-center justify-between border-b border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-[11px] font-medium text-amber-400">
          <span>{t('share.viewerReadOnlyBanner')}</span>
          <Button variant="ghost" size="xs" onClick={clearSelection}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
      <fieldset
        disabled={isReadOnly}
        className={cn(
          'flex flex-1 min-h-0 flex-col border-0 p-0 m-0 min-w-0',
          isReadOnly && 'pointer-events-none opacity-80',
        )}
      >
      {/* TABLE INSPECTOR */}
      {selectedTable && (
        <>
          <div className="flex items-center justify-between border-b border-[var(--tl-border)] px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Table2 className="h-4 w-4 shrink-0" style={{ color: selectedTable.color }} />
              <span className="truncate text-xs font-semibold">
                {t('erd.inspector.tableTitle')}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="danger"
                size="xs"
                onClick={() => setConfirmDeleteTable(true)}
                title={t('erd.inspector.deleteTable')}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="xs" onClick={clearSelection}>
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
            {/* Table Identity */}
            <div className="space-y-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                  {t('erd.inspector.tableName')}
                </label>
                <input
                  type="text"
                  value={selectedTable.name}
                  onChange={(e) => updateTable(selectedTable.id, { name: e.target.value })}
                  className="w-full rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1.5 font-mono text-xs focus:border-[var(--tl-accent)] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                  {t('erd.inspector.comment')}
                </label>
                <input
                  type="text"
                  value={selectedTable.comment ?? ''}
                  onChange={(e) => updateTable(selectedTable.id, { comment: e.target.value })}
                  placeholder={t('erd.inspector.commentPlaceholder')}
                  className="w-full rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2.5 py-1.5 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                  {t('erd.inspector.color')}
                </label>
                <div className="flex items-center gap-1.5">
                  {SWATCH_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateTable(selectedTable.id, { color: hex })}
                      className={cn(
                        'h-5 w-5 rounded-full cursor-pointer transition-transform hover:scale-110',
                        selectedTable.color === hex &&
                          'ring-2 ring-offset-2 ring-offset-[var(--tl-bg-panel)] ring-[var(--tl-text)]',
                      )}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Columns Section */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tl-text-muted)]">
                  {t('erd.inspector.columns')} ({selectedTable.columns.length})
                </span>
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={() => {
                    const existingCols = new Set(
                      selectedTable.columns.map((c) => c.name.toLowerCase()),
                    );
                    let nextIdx = selectedTable.columns.length + 1;
                    while (existingCols.has(`column_${nextIdx}`)) nextIdx++;
                    addColumn(selectedTable.id, {
                      id: `${selectedTable.id}_col_${Date.now().toString(36)}`,
                      name: `column_${nextIdx}`,
                      type: 'VARCHAR',
                      length: 255,
                      isPrimaryKey: false,
                      isNullable: true,
                      isUnique: false,
                      isAutoIncrement: false,
                    });
                  }}
                >
                  <Plus className="h-3 w-3" />
                  <span>{t('erd.inspector.addColumn')}</span>
                </Button>
              </div>

              <div className="space-y-2">
                {selectedTable.columns.map((col, idx) => (
                  <div
                    key={col.id}
                    className="rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] p-2.5 space-y-2"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={col.name}
                        onChange={(e) =>
                          updateColumn(selectedTable.id, col.id, { name: e.target.value })
                        }
                        className="flex-1 min-w-0 rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2 py-1 font-mono text-[11px] focus:border-[var(--tl-accent)] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveColumn(selectedTable.id, col.id, 'up')}
                        className="p-1 text-[var(--tl-text-subtle)] hover:text-[var(--tl-text)] disabled:opacity-25 cursor-pointer"
                        title="Move up"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === selectedTable.columns.length - 1}
                        onClick={() => moveColumn(selectedTable.id, col.id, 'down')}
                        className="p-1 text-[var(--tl-text-subtle)] hover:text-[var(--tl-text)] disabled:opacity-25 cursor-pointer"
                        title="Move down"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeColumn(selectedTable.id, col.id)}
                        className="p-1 text-[var(--tl-text-subtle)] hover:text-rose-400 cursor-pointer"
                        title="Delete column"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        value={col.type}
                        onChange={(e) => {
                          const nextType = e.target.value as ColumnDataType;
                          updateColumn(selectedTable.id, col.id, {
                            type: nextType,
                            length: nextType === 'VARCHAR' ? (col.length ?? 255) : undefined,
                          });
                        }}
                        className="flex-1 rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2 py-1 font-mono text-[11px]"
                      >
                        {DATA_TYPES.map((dt) => (
                          <option key={dt} value={dt}>
                            {dt}
                          </option>
                        ))}
                      </select>

                      {col.type === 'VARCHAR' && (
                        <input
                          type="number"
                          min={1}
                          max={65535}
                          value={col.length ?? ''}
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            updateColumn(selectedTable.id, col.id, {
                              length: raw ? Math.min(65535, Math.max(1, Number(raw) || 1)) : undefined,
                            });
                          }}
                          onBlur={() => {
                            if (!col.length) {
                              updateColumn(selectedTable.id, col.id, { length: 255 });
                            }
                          }}
                          placeholder="255"
                          title="Length"
                          className="w-16 rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-1.5 py-1 font-mono text-[11px] tabular-nums"
                        />
                      )}
                    </div>

                    {/* Constraint Pills + Default */}
                    <div className="flex flex-wrap items-center gap-1">
                      <ConstraintToggle
                        active={col.isPrimaryKey}
                        activeClass="bg-amber-500/20 text-amber-400 border-amber-500/40"
                        onClick={() =>
                          updateColumn(selectedTable.id, col.id, {
                            isPrimaryKey: !col.isPrimaryKey,
                          })
                        }
                      >
                        <KeyRound className="h-2.5 w-2.5" />
                        PK
                      </ConstraintToggle>

                      <ConstraintToggle
                        active={!col.isNullable}
                        disabled={col.isPrimaryKey}
                        title={col.isPrimaryKey ? 'Primary Key is always NOT NULL' : 'NOT NULL'}
                        activeClass="bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)] border-[var(--tl-accent)]/40"
                        onClick={() =>
                          updateColumn(selectedTable.id, col.id, {
                            isNullable: !col.isNullable,
                          })
                        }
                      >
                        NN
                      </ConstraintToggle>

                      <ConstraintToggle
                        active={col.isUnique}
                        activeClass="bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                        onClick={() =>
                          updateColumn(selectedTable.id, col.id, {
                            isUnique: !col.isUnique,
                          })
                        }
                      >
                        UQ
                      </ConstraintToggle>

                      <ConstraintToggle
                        active={col.isAutoIncrement}
                        activeClass="bg-cyan-500/20 text-cyan-400 border-cyan-500/40"
                        onClick={() =>
                          updateColumn(selectedTable.id, col.id, {
                            isAutoIncrement: !col.isAutoIncrement,
                          })
                        }
                      >
                        AI
                      </ConstraintToggle>

                      <input
                        type="text"
                        value={col.defaultValue ?? ''}
                        onChange={(e) =>
                          updateColumn(selectedTable.id, col.id, {
                            defaultValue: e.target.value || undefined,
                          })
                        }
                        placeholder="DEFAULT"
                        className="ml-auto w-24 rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-1.5 py-0.5 font-mono text-[10px] placeholder:text-[var(--tl-text-subtle)] focus:border-[var(--tl-accent)] focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Indexes Section */}
            <div className="space-y-2 border-t border-[var(--tl-border)] pt-4">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--tl-text-muted)]">
                <ListTree className="h-3.5 w-3.5" />
                <span>
                  {t('erd.inspector.indexes')} ({selectedTable.indexes.length})
                </span>
              </div>

              {selectedTable.indexes.map((idx) => {
                const colNames = idx.columnIds
                  .map((cid) => selectedTable.columns.find((c) => c.id === cid)?.name)
                  .filter(Boolean)
                  .join(', ');
                return (
                  <div
                    key={idx.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-2.5 py-1.5 text-[11px] font-mono"
                  >
                    <div className="min-w-0 truncate">
                      <span className="text-[var(--tl-text)]">{idx.name}</span>
                      <span className="ml-1.5 text-[10px] text-[var(--tl-text-subtle)]">
                        ({colNames}) {idx.isUnique ? 'UQ' : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeIndex(selectedTable.id, idx.id)}
                      className="text-[var(--tl-text-subtle)] hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}

              {selectedTable.columns.length > 0 && (() => {
                const effectiveIndexColId = selectedTable.columns.some((c) => c.id === newIndexColId)
                  ? newIndexColId
                  : (selectedTable.columns[0]?.id ?? '');
                return (
                <div className="flex items-center gap-1.5">
                  <select
                    value={effectiveIndexColId}
                    onChange={(e) => setNewIndexColId(e.target.value)}
                    className="flex-1 rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2 py-1 font-mono text-[11px]"
                  >
                    {selectedTable.columns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <ConstraintToggle
                    active={newIndexUnique}
                    activeClass="bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                    onClick={() => setNewIndexUnique((v) => !v)}
                  >
                    UQ
                  </ConstraintToggle>
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={() => {
                      const col = selectedTable.columns.find((c) => c.id === effectiveIndexColId);
                      if (!col) return;
                      const dup = selectedTable.indexes.some(
                        (idx) =>
                          idx.columnIds.length === 1 &&
                          idx.columnIds[0] === col.id &&
                          idx.isUnique === newIndexUnique,
                      );
                      if (dup) return;
                      const baseName = `idx_${selectedTable.name}_${col.name}`;
                      let idxName = baseName;
                      let n = 2;
                      while (selectedTable.indexes.some((i) => i.name === idxName)) {
                        idxName = `${baseName}_${n++}`;
                      }
                      addIndex(selectedTable.id, {
                        id: `idx_${Date.now().toString(36)}`,
                        name: idxName,
                        columnIds: [col.id],
                        isUnique: newIndexUnique,
                      });
                    }}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
                );
              })()}
            </div>
          </div>
        </>
      )}

      {/* RELATION INSPECTOR */}
      {selectedRelation && (
        <>
          <div className="flex items-center justify-between border-b border-[var(--tl-border)] px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <GitFork className="h-4 w-4 text-cyan-400" />
              <span className="text-xs font-semibold">{t('erd.inspector.relationTitle')}</span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="danger"
                size="xs"
                onClick={() => removeRelation(selectedRelation.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="xs" onClick={clearSelection}>
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="p-3.5 space-y-4 text-xs">
            <div className="rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] p-3 font-mono text-[11px] space-y-1">
              <div className="text-[var(--tl-text-subtle)]">Foreign Key Reference</div>
              <div className="text-[var(--tl-text)] font-semibold">
                {schema.tables.find((tb) => tb.id === selectedRelation.sourceTableId)?.name}.
                {
                  schema.tables
                    .find((tb) => tb.id === selectedRelation.sourceTableId)
                    ?.columns.find((c) => c.id === selectedRelation.sourceColumnId)?.name
                }
                {' → '}
                {schema.tables.find((tb) => tb.id === selectedRelation.targetTableId)?.name}.
                {
                  schema.tables
                    .find((tb) => tb.id === selectedRelation.targetTableId)
                    ?.columns.find((c) => c.id === selectedRelation.targetColumnId)?.name
                }
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                {t('erd.inspector.cardinality')}
              </label>
              <div className="grid grid-cols-4 gap-1">
                {CARDINALITIES.map((card) => (
                  <button
                    key={card}
                    type="button"
                    onClick={() => updateRelation(selectedRelation.id, { cardinality: card })}
                    className={cn(
                      'tl-pressable rounded-md border py-1.5 font-mono text-xs cursor-pointer',
                      selectedRelation.cardinality === card
                        ? 'border-[var(--tl-accent)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)] font-semibold'
                        : 'border-[var(--tl-border)] bg-[var(--tl-bg)] text-[var(--tl-text-muted)]',
                    )}
                  >
                    {card}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                ON DELETE
              </label>
              <select
                value={selectedRelation.onDelete}
                onChange={(e) =>
                  updateRelation(selectedRelation.id, {
                    onDelete: e.target.value as ReferentialAction,
                  })
                }
                className="w-full rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1.5 font-mono text-xs"
              >
                {REF_ACTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                ON UPDATE
              </label>
              <select
                value={selectedRelation.onUpdate}
                onChange={(e) =>
                  updateRelation(selectedRelation.id, {
                    onUpdate: e.target.value as ReferentialAction,
                  })
                }
                className="w-full rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1.5 font-mono text-xs"
              >
                {REF_ACTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </>
      )}

      {/* GROUP FRAME INSPECTOR */}
      {selectedGroup && (
        <>
          <div className="flex items-center justify-between border-b border-[var(--tl-border)] px-3.5 py-2.5">
            <span className="text-xs font-semibold">{t('erd.inspector.groupTitle')}</span>
            <div className="flex items-center gap-1">
              <Button variant="danger" size="xs" onClick={() => removeGroup(selectedGroup.id)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="xs" onClick={clearSelection}>
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
          <div className="p-3.5 space-y-4">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                {t('erd.inspector.groupName')}
              </label>
              <input
                type="text"
                value={selectedGroup.name}
                onChange={(e) => updateGroup(selectedGroup.id, { name: e.target.value })}
                className="w-full rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1.5 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5">
              {SWATCH_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => updateGroup(selectedGroup.id, { color: hex })}
                  className={cn(
                    'h-5 w-5 rounded-full cursor-pointer',
                    selectedGroup.color === hex &&
                      'ring-2 ring-offset-2 ring-offset-[var(--tl-bg-panel)] ring-[var(--tl-text)]',
                  )}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        </>
      )}

      {/* STICKY NOTE INSPECTOR */}
      {selectedNote && (
        <>
          <div className="flex items-center justify-between border-b border-[var(--tl-border)] px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <StickyNote className="h-4 w-4 text-amber-400" />
              <span className="text-xs font-semibold">{t('erd.inspector.noteTitle')}</span>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="danger" size="xs" onClick={() => removeNote(selectedNote.id)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="xs" onClick={clearSelection}>
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
          <div className="p-3.5 space-y-4">
            <textarea
              rows={5}
              value={selectedNote.content}
              onChange={(e) => updateNote(selectedNote.id, { content: e.target.value })}
              className="w-full rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] p-2.5 text-xs leading-relaxed focus:border-[var(--tl-accent)] focus:outline-none"
            />
            <div className="flex items-center gap-1.5">
              {SWATCH_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => updateNote(selectedNote.id, { color: hex })}
                  className={cn(
                    'h-5 w-5 rounded-full cursor-pointer',
                    selectedNote.color === hex &&
                      'ring-2 ring-offset-2 ring-offset-[var(--tl-bg-panel)] ring-[var(--tl-text)]',
                  )}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        </>
      )}

      {/* Delete Table Confirmation Modal */}
      {selectedTable && (
        <Modal
          open={confirmDeleteTable}
          onClose={() => setConfirmDeleteTable(false)}
          title={t('erd.inspector.confirmDeleteTableTitle')}
          maxWidthClass="max-w-sm"
        >
          <div className="p-5 space-y-4">
            <p className="text-xs text-[var(--tl-text-muted)] leading-relaxed">
              {t('erd.inspector.confirmDeleteTableDesc', { name: selectedTable.name })}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteTable(false)}>
                {t('seeder.cancel')}
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  removeTable(selectedTable.id);
                  setConfirmDeleteTable(false);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t('erd.inspector.deleteTable')}</span>
              </Button>
            </div>
          </div>
        </Modal>
      )}
      </fieldset>
    </aside>
  );
}

function ConstraintToggle({
  active,
  activeClass,
  disabled,
  title,
  onClick,
  children,
}: {
  active: boolean;
  activeClass: string;
  disabled?: boolean;
  title?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={cn(
        'tl-pressable inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold',
        disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer',
        active
          ? activeClass
          : 'border-[var(--tl-border)] bg-[var(--tl-bg)] text-[var(--tl-text-subtle)] hover:text-[var(--tl-text)]',
      )}
    >
      {children}
    </button>
  );
}
