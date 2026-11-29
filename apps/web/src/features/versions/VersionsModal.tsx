import { GitCompare, History, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { diffSchemas } from '@/core/diff/schemaDiff';
import { useCollabStore } from '@/stores/useCollabStore';
import { useEngineStore } from '@/stores/useEngineStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useUiStore } from '@/stores/useUiStore';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';
import { cn } from '@/utils/cn';

export function VersionsModal() {
  const { t } = useTranslation();
  const activeModal = useUiStore((s) => s.activeModal);
  const closeModal = useUiStore((s) => s.closeModal);
  const pushToast = useUiStore((s) => s.pushToast);

  const schema = useSchemaStore((s) => s.schema);
  const applyFixedSchema = useSchemaStore((s) => s.applyFixedSchema);
  const syncSchema = useEngineStore((s) => s.syncSchema);
  const isReadOnly = useCollabStore((s) => s.myRole === 'viewer');

  const activeProjectId = useWorkspaceStore((s) => s.activeProjectId) ?? schema.id;
  const projects = useWorkspaceStore((s) => s.projects);
  const saveActiveSchema = useWorkspaceStore((s) => s.saveActiveSchema);
  const createSnapshot = useWorkspaceStore((s) => s.createSnapshot);
  const autoCheckpointIfChanged = useWorkspaceStore((s) => s.autoCheckpointIfChanged);
  const deleteSnapshot = useWorkspaceStore((s) => s.deleteSnapshot);

  const project = projects.find((p) => p.id === activeProjectId);
  const snapshots = project?.snapshots ?? [];

  const [label, setLabel] = useState('');
  const [selectedSnapId, setSelectedSnapId] = useState<string | null>(null);

  const selectedSnapshot =
    snapshots.find((s) => s.id === selectedSnapId) ?? snapshots[0] ?? null;

  const diff = useMemo(
    () => (selectedSnapshot ? diffSchemas(selectedSnapshot.schema, schema) : null),
    [selectedSnapshot, schema],
  );

  const handleSaveSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    saveActiveSchema(schema);
    const snap = createSnapshot(
      activeProjectId,
      label.trim() || `v${snapshots.length + 1}.0`,
    );
    if (snap) {
      setSelectedSnapId(snap.id);
      setLabel('');
      pushToast(t('versions.savedToast', { label: snap.label }), 'success');
    }
  };

  const handleRestore = () => {
    if (!selectedSnapshot || isReadOnly) return;
    autoCheckpointIfChanged(activeProjectId, schema);
    const restored = structuredClone(selectedSnapshot.schema);
    applyFixedSchema(restored);
    if (restored.projectType !== 'diagram') {
      void syncSchema(restored, { dropExisting: true, seedDemo: false });
    }
    closeModal();
    pushToast(t('versions.restoredToast', { label: selectedSnapshot.label }), 'info');
  };

  return (
    <Modal
      open={activeModal === 'versions'}
      onClose={closeModal}
      title={t('versions.title')}
      subtitle={t('versions.subtitle')}
      maxWidthClass="max-w-3xl"
    >
      <div className="flex h-[480px] max-h-[75vh] flex-col sm:flex-row">
        {/* Left: Snapshot list + Create */}
        <div className="flex sm:w-64 shrink-0 flex-col border-b sm:border-b-0 sm:border-r border-[var(--tl-border)] bg-[var(--tl-bg-panel)]">
          {!isReadOnly && (
            <form onSubmit={handleSaveSnapshot} className="p-3 border-b border-[var(--tl-border)] flex gap-1.5">
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={`v${snapshots.length + 1}.0`}
                className="flex-1 min-w-0 rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1 text-xs font-mono focus:border-[var(--tl-accent)] focus:outline-none"
              />
              <Button type="submit" variant="primary" size="xs" title={t('versions.title')}>
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </form>
          )}

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {snapshots.length === 0 ? (
              <p className="p-3 text-xs text-[var(--tl-text-subtle)]">{t('versions.empty')}</p>
            ) : (
              snapshots.map((snap) => {
                const active = selectedSnapshot?.id === snap.id;
                return (
                  <div
                    key={snap.id}
                    onClick={() => setSelectedSnapId(snap.id)}
                    className={cn(
                      'group flex items-start justify-between gap-2 rounded-lg p-2.5 text-xs cursor-pointer',
                      active
                        ? 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)] font-medium'
                        : 'hover:bg-[var(--tl-bg-hover)] text-[var(--tl-text)]',
                    )}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <History className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{snap.label}</span>
                      </div>
                      <div className="font-mono text-[10px] tabular-nums text-[var(--tl-text-subtle)]">
                        {snap.schema.projectType === 'diagram'
                          ? `${snap.schema.diagram?.pages.reduce((acc, p) => acc + p.nodes.length, 0) ?? 0} nodes · ${snap.schema.diagram?.pages.length ?? 1}p`
                          : `${snap.schema.tables.length}T · ${snap.schema.relations.length}FK`}{' '}
                        ·{' '}
                        {new Date(snap.createdAt).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                    {!isReadOnly && (
                      <button
                        type="button"
                        title={t('comments.delete')}
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSnapshot(activeProjectId, snap.id);
                          pushToast(
                            `${t('comments.delete')}: "${snap.label}"`,
                            'info',
                          );
                        }}
                        className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 text-[var(--tl-text-subtle)] hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Visual Schema Diff vs Current */}
        <div className="flex-1 flex flex-col min-w-0">
          {selectedSnapshot && diff ? (
            <>
              <div className="flex items-center justify-between border-b border-[var(--tl-border)] px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2 font-mono">
                  <GitCompare className="h-4 w-4 text-[var(--tl-accent-text)]" />
                  <span>
                    {selectedSnapshot.label} → <strong>Current</strong> ({diff.totalChanges}{' '}
                    {t('versions.changes')})
                  </span>
                </div>
                {!isReadOnly && (
                  <Button variant="secondary" size="xs" onClick={handleRestore}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{t('versions.restoreBtn')}</span>
                  </Button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 font-mono text-xs">
                {diff.totalChanges === 0 ? (
                  <p className="font-sans text-xs text-[var(--tl-text-muted)]">
                    {t('versions.noDiff')}
                  </p>
                ) : (
                  <>
                    {diff.diagramDiff ? (
                      <>
                        {diff.diagramDiff.addedPages.map((pg) => (
                          <div
                            key={`ap-${pg}`}
                            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-emerald-500 dark:text-emerald-300"
                          >
                            + PAGE {pg}
                          </div>
                        ))}
                        {diff.diagramDiff.removedPages.map((pg) => (
                          <div
                            key={`rp-${pg}`}
                            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-rose-500 dark:text-rose-300"
                          >
                            - PAGE {pg}
                          </div>
                        ))}
                        {diff.diagramDiff.addedNodes.map((n, i) => (
                          <div
                            key={`an-${i}`}
                            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-emerald-600 dark:text-emerald-300"
                          >
                            + [{n.page}] {n.kind}: &quot;{n.label}&quot;
                          </div>
                        ))}
                        {diff.diagramDiff.modifiedNodes.map((n, i) => (
                          <div
                            key={`mn-${i}`}
                            className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-amber-600 dark:text-amber-300"
                          >
                            ~ [{n.page}] Modified: &quot;{n.label}&quot;
                          </div>
                        ))}
                        {diff.diagramDiff.removedNodes.map((n, i) => (
                          <div
                            key={`rn-${i}`}
                            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-rose-600 dark:text-rose-300"
                          >
                            - [{n.page}] {n.kind}: &quot;{n.label}&quot;
                          </div>
                        ))}
                        {diff.diagramDiff.addedEdgesCount > 0 && (
                          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-emerald-600 dark:text-emerald-300">
                            + {diff.diagramDiff.addedEdgesCount} connector(s)
                          </div>
                        )}
                        {diff.diagramDiff.removedEdgesCount > 0 && (
                          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-rose-600 dark:text-rose-300">
                            - {diff.diagramDiff.removedEdgesCount} connector(s)
                          </div>
                        )}
                      </>
                    ) : null}
                    {diff.addedTables.map((tb) => (
                      <div
                        key={tb.id}
                        className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-emerald-300"
                      >
                        + TABLE {tb.name} ({tb.columns.length} columns)
                      </div>
                    ))}
                    {diff.removedTables.map((tb) => (
                      <div
                        key={tb.id}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-rose-300"
                      >
                        - TABLE {tb.name}
                      </div>
                    ))}
                    {diff.modifiedTables.map((mt) => (
                      <div
                        key={mt.tableName}
                        className="rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-3 space-y-1.5"
                      >
                        <div className="font-semibold text-[var(--tl-text)]">~ TABLE {mt.tableName}</div>
                        {mt.columnDiff.added.map((c) => (
                          <div key={c.id} className="text-emerald-400 pl-3">
                            + column {c.name} {c.type}
                          </div>
                        ))}
                        {mt.columnDiff.removed.map((c) => (
                          <div key={c.id} className="text-rose-400 pl-3">
                            - column {c.name}
                          </div>
                        ))}
                        {mt.columnDiff.modified.map((m) => (
                          <div key={m.after.id} className="text-amber-300 pl-3">
                            ~ column {m.after.name}: {m.changes.join(', ')}
                          </div>
                        ))}
                      </div>
                    ))}
                    {diff.addedRelations.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-emerald-300"
                      >
                        + FK {r.name ?? r.id} ({r.cardinality})
                      </div>
                    ))}
                    {diff.removedRelations.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-rose-300"
                      >
                        - FK {r.name ?? r.id}
                      </div>
                    ))}
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-6 text-xs text-[var(--tl-text-muted)]">
              {t('versions.createHint')}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
