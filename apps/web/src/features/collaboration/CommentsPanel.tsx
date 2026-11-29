import {
  CheckCircle2,
  Circle,
  MessageSquarePlus,
  Send,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { useAuthStore } from '@/stores/useAuthStore';
import { useCollabStore } from '@/stores/useCollabStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';

export function CommentsPanel() {
  const { t } = useTranslation();
  const isCommentsOpen = useCollabStore((s) => s.isCommentsOpen);
  const setCommentsOpen = useCollabStore((s) => s.setCommentsOpen);
  const comments = useCollabStore((s) => s.comments);
  const myRole = useCollabStore((s) => s.myRole);
  const addComment = useCollabStore((s) => s.addComment);
  const toggleResolveComment = useCollabStore((s) => s.toggleResolveComment);
  const deleteComment = useCollabStore((s) => s.deleteComment);

  const user = useAuthStore((s) => s.user);
  const schema = useSchemaStore((s) => s.schema);
  const selectedTableId = useSchemaStore((s) => s.selectedTableId);
  const selectTable = useSchemaStore((s) => s.selectTable);
  const openModal = useUiStore((s) => s.openModal);
  const pushToast = useUiStore((s) => s.pushToast);

  const [filter, setFilter] = useState<'open' | 'resolved' | 'all'>('open');
  // null = auto-follow selected table; '' = explicitly General; tableId = specific table
  const [targetTableId, setTargetTableId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setTargetTableId(null);
  }, [schema.id]);

  const tableNameById = useMemo(
    () => new Map(schema.tables.map((tb) => [tb.id, tb.name])),
    [schema.tables],
  );

  const effectiveTableId =
    targetTableId !== null
      ? targetTableId === '' || tableNameById.has(targetTableId)
        ? targetTableId
        : ''
      : (selectedTableId ?? '');

  const filtered = useMemo(() => {
    return comments.filter((c) => {
      if (filter === 'open') return !c.resolved;
      if (filter === 'resolved') return c.resolved;
      return true;
    });
  }, [comments, filter]);

  if (!isCommentsOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    if (!user) {
      openModal('auth');
      return;
    }
    setSubmitting(true);
    try {
      await addComment({
        tableId: effectiveTableId || undefined,
        content: draft.trim(),
      });
      setDraft('');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : String(err), 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside className="fixed inset-x-0 bottom-0 z-30 flex h-[70dvh] w-full flex-col rounded-t-2xl border-t border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] shadow-2xl md:static md:z-auto md:h-full md:w-80 md:shrink-0 md:rounded-none md:border-t-0 md:border-l md:border-[var(--tl-border)] md:shadow-none">
      <div className="flex justify-center pt-2 pb-0.5 md:hidden" aria-hidden="true">
        <span className="h-1 w-10 rounded-full bg-[var(--tl-border-strong)]" />
      </div>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--tl-border)] px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <MessageSquarePlus className="h-4 w-4 text-[var(--tl-accent-text)]" />
          <span>{t('comments.title')}</span>
          <span className="rounded-full bg-[var(--tl-bg-panel)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--tl-text-muted)] tabular-nums">
            {comments.filter((c) => !c.resolved).length}
          </span>
        </div>
        <Button variant="ghost" size="icon" onClick={() => setCommentsOpen(false)}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 border-b border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-2.5 py-1.5">
        {(['open', 'resolved', 'all'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={cn(
              'tl-pressable rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer',
              filter === tab
                ? 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
            )}
          >
            {t(`comments.filters.${tab}`)}
          </button>
        ))}
      </div>

      {/* Comments List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--tl-border)] p-4 text-center text-[11px] text-[var(--tl-text-subtle)] leading-relaxed">
            {t('comments.empty')}
          </div>
        ) : (
          filtered.map((cmt) => {
            const tableName = cmt.tableId ? tableNameById.get(cmt.tableId) : undefined;
            const canResolve = Boolean(user && (myRole === 'owner' || myRole === 'editor'));
            const canDelete = Boolean(
              user && (cmt.authorId === user.id || myRole === 'owner'),
            );

            return (
              <div
                key={cmt.id}
                className={cn(
                  'rounded-lg border p-3 space-y-2 text-xs transition-colors',
                  cmt.resolved
                    ? 'border-[var(--tl-border)] bg-[var(--tl-bg-panel)]/60 opacity-75'
                    : 'border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)]',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserAvatar
                      displayName={cmt.authorName}
                      avatarUrl={cmt.authorAvatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="font-medium truncate">{cmt.authorName}</div>
                      <div className="text-[10px] text-[var(--tl-text-subtle)]">
                        {new Date(cmt.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {canResolve && (
                      <button
                        type="button"
                        onClick={() =>
                          void toggleResolveComment(cmt.id).catch((err: unknown) =>
                            pushToast(err instanceof Error ? err.message : String(err), 'warning'),
                          )
                        }
                        title={cmt.resolved ? t('comments.reopen') : t('comments.resolve')}
                        className="rounded p-1 text-[var(--tl-text-muted)] hover:bg-[var(--tl-bg-hover)] hover:text-emerald-400 cursor-pointer"
                      >
                        {cmt.resolved ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Circle className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() =>
                          void deleteComment(cmt.id).catch((err: unknown) =>
                            pushToast(err instanceof Error ? err.message : String(err), 'warning'),
                          )
                        }
                        title={t('comments.delete')}
                        className="rounded p-1 text-[var(--tl-text-muted)] hover:bg-rose-500/10 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {tableName && cmt.tableId && (
                  <button
                    type="button"
                    onClick={() => selectTable(cmt.tableId!)}
                    className="inline-flex items-center gap-1 rounded bg-[var(--tl-accent-soft)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--tl-accent-text)] hover:underline cursor-pointer"
                  >
                    <Table2 className="h-2.5 w-2.5" />
                    <span>{tableName}</span>
                  </button>
                )}

                <p className="text-xs text-[var(--tl-text)] whitespace-pre-wrap leading-relaxed">
                  {cmt.content}
                </p>
              </div>
            );
          })
        )}
      </div>

      {/* Add Comment Composer */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="border-t border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-3 space-y-2"
      >
        <select
          value={effectiveTableId}
          onChange={(e) => setTargetTableId(e.target.value)}
          className="w-full rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2 py-1 text-[11px]"
        >
          <option value="">{t('comments.generalTarget')}</option>
          {schema.projectType === 'diagram'
            ? (schema.diagram?.pages ?? []).map((pg) => (
                <option key={pg.id} value={pg.id}>
                  # {pg.name}
                </option>
              ))
            : schema.tables.map((tb) => (
                <option key={tb.id} value={tb.id}>
                  # {tb.name}
                </option>
              ))}
        </select>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              user ? t('comments.placeholder') : t('comments.signInToComment')
            }
            className="flex-1 rounded-lg border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1.5 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
          />
          <Button type="submit" variant="primary" size="sm" disabled={submitting || !draft.trim()}>
            <Send className="h-3.5 w-3.5" />
          </Button>
        </div>
      </form>
    </aside>
  );
}
