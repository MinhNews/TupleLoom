import {
  Activity,
  BookmarkPlus,
  Check,
  Clock,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Kbd } from '@/components/ui/Kbd';
import { formatSql } from '@/core/sql/sqlFormatter';
import { useCollabStore } from '@/stores/useCollabStore';
import { useEngineStore } from '@/stores/useEngineStore';
import { useQueryStore } from '@/stores/useQueryStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';
import { CodeMirrorSqlEditor } from './CodeMirrorSqlEditor';

export function SqlPlayground() {
  const { t } = useTranslation();
  const schema = useSchemaStore((s) => s.schema);
  const queryTimeoutMs = useSettingsStore((s) => s.settings.engine.queryTimeoutMs);
  const autoFormatOnSave = useSettingsStore((s) => s.settings.editor.autoFormatOnSave);

  const sql = useQueryStore((s) => s.sql);
  const setSql = useQueryStore((s) => s.setSql);
  const history = useQueryStore((s) => s.history);
  const addHistory = useQueryStore((s) => s.addHistory);
  const clearHistory = useQueryStore((s) => s.clearHistory);
  const saveCurrentQuery = useQueryStore((s) => s.saveCurrentQuery);

  const engineStatus = useEngineStore((s) => s.status);
  const versionByEngine = useEngineStore((s) => s.versionByEngine);
  const bootstrapEngine = useEngineStore((s) => s.bootstrapEngine);
  const syncSchema = useEngineStore((s) => s.syncSchema);
  const runSql = useEngineStore((s) => s.runSql);
  const runExplain = useEngineStore((s) => s.runExplain);
  const resetDatabase = useEngineStore((s) => s.resetDatabase);

  const setBottomTab = useUiStore((s) => s.setBottomTab);
  const pushToast = useUiStore((s) => s.pushToast);
  const isReadOnly = useCollabStore((s) => s.myRole === 'viewer');

  const [showHistory, setShowHistory] = useState(false);
  const [showSaveBar, setShowSaveBar] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveFolder, setSaveFolder] = useState('Custom');

  const isBusy = engineStatus === 'initializing' || engineStatus === 'executing';

  // Auto-initialize active WASM engine & sync starter schema on mount or engine switch
  useEffect(() => {
    void bootstrapEngine(schema);
  }, [bootstrapEngine, schema.engine, schema.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRun = async (sqlToExecute?: string) => {
    if (isBusy) return;
    const queryText = (sqlToExecute ?? sql).trim();
    if (!queryText) {
      pushToast(t('sqlPlayground.emptyQueryWarning'), 'warning');
      return;
    }

    await bootstrapEngine(schema);
    const report = await runSql(schema.engine, queryText, queryTimeoutMs);
    setBottomTab('results');

    const totalRows = report.results.reduce((acc, r) => acc + r.rowCount, 0);
    addHistory({
      sql: queryText,
      engine: schema.engine,
      durationMs: report.totalDurationMs,
      rowCount: totalRows,
      status: report.error ? 'error' : 'success',
      error: report.error,
      executedAt: report.executedAt,
    });
  };

  const handleExplain = async () => {
    if (isBusy) return;
    const queryText = sql.trim();
    if (!queryText) {
      pushToast(t('sqlPlayground.emptyQueryWarning'), 'warning');
      return;
    }
    await bootstrapEngine(schema);
    const report = await runExplain(schema.engine, queryText);
    if (report) {
      setBottomTab('explain');
    } else {
      setBottomTab('console');
      pushToast('EXPLAIN failed — check Console for details.', 'warning');
    }
  };

  const handleFormat = () => {
    const formatted = formatSql(sql);
    if (formatted) {
      setSql(formatted);
      pushToast(t('sqlPlayground.formatted'), 'info');
    }
  };

  const handleEditorSave = () => {
    if (autoFormatOnSave) {
      const formatted = formatSql(sql);
      if (formatted && formatted !== sql) {
        setSql(formatted);
        pushToast(t('sqlPlayground.formatted'), 'info');
      }
    }
  };

  const handleSyncSchema = async () => {
    if (isReadOnly) return;
    const res = await syncSchema(schema, { dropExisting: true, seedDemo: true });
    if (res.ok) {
      pushToast(t('sqlPlayground.schemaSynced', { engine: schema.engine.toUpperCase() }), 'success');
    } else {
      pushToast(res.error ?? 'Schema sync failed', 'warning');
    }
  };

  const handleResetDb = async () => {
    if (isReadOnly) return;
    const res = await resetDatabase(schema);
    if (res.ok) {
      pushToast(t('sqlPlayground.dbReset', { engine: schema.engine.toUpperCase() }), 'info');
    } else {
      pushToast(res.error ?? 'Database reset failed', 'warning');
    }
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveName.trim()) return;
    if (autoFormatOnSave) {
      const formatted = formatSql(sql);
      if (formatted) setSql(formatted);
    }
    const saved = saveCurrentQuery(saveName, saveFolder);
    setSaveName('');
    setShowSaveBar(false);
    pushToast(t('sqlPlayground.querySaved', { name: saved.name }), 'success');
  };

  const versionLabel = versionByEngine[schema.engine];

  return (
    <div className="flex h-full flex-col bg-[var(--tl-bg)]">
      {/* Precision SQL Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-3 py-1.5 select-none">
        <div className="flex items-center gap-1.5">
          <Button
            variant="primary"
            size="sm"
            onClick={() => void handleRun()}
            disabled={isBusy}
          >
            {isBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span>{t('sqlPlayground.run')}</span>
            <Kbd className="ml-1 border-white/25 bg-white/15 text-white/90">Ctrl ↵</Kbd>
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleExplain()}
            disabled={isBusy}
            title={t('explain.analyzeBtnTooltip')}
          >
            <Activity className="h-3.5 w-3.5 text-amber-400" />
            <span>EXPLAIN</span>
          </Button>

          <Button variant="secondary" size="sm" onClick={handleFormat} title={t('sqlPlayground.format')}>
            <Sparkles className="h-3.5 w-3.5 text-[var(--tl-accent-text)]" />
            <span className="hidden sm:inline">{t('sqlPlayground.format')}</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowSaveBar((v) => !v)}
            title={t('sqlPlayground.saveQuery')}
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{t('sqlPlayground.saveQuery')}</span>
          </Button>

          <div className="h-4 w-px bg-[var(--tl-border)] mx-0.5" />

          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handleSyncSchema()}
            disabled={isBusy}
            title={t('sqlPlayground.syncSchemaTooltip')}
          >
            <RefreshCw className={cn('h-3.5 w-3.5', engineStatus === 'initializing' && 'animate-spin')} />
            <span className="hidden lg:inline">{t('sqlPlayground.syncSchema')}</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handleResetDb()}
            disabled={isBusy}
            title={t('sqlPlayground.resetDbTooltip')}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">{t('sqlPlayground.resetDb')}</span>
          </Button>
        </div>

        {/* Right: Engine runtime badge + History drawer toggle */}
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1.5 rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2 py-1 text-[11px] font-mono tabular-nums text-[var(--tl-text-muted)]">
            <span
              className={cn(
                'h-1.5 w-1.5 shrink-0 rounded-full',
                engineStatus === 'ready' && 'bg-emerald-400',
                (engineStatus === 'initializing' || engineStatus === 'executing') && 'bg-amber-400 animate-pulse',
                engineStatus === 'error' && 'bg-rose-400',
                engineStatus === 'idle' && 'bg-[var(--tl-text-subtle)]',
              )}
            />
            <span className="truncate max-w-[190px]">
              {engineStatus === 'initializing'
                ? t('sqlPlayground.initializing', { engine: schema.engine.toUpperCase() })
                : (versionLabel ?? schema.engine.toUpperCase())}
            </span>
          </div>

          <Button
            variant={showHistory ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setShowHistory((v) => !v)}
          >
            <Clock className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('sqlPlayground.history')}</span>
            <span className="font-mono text-[10px] tabular-nums text-[var(--tl-text-subtle)]">
              {history.length}
            </span>
          </Button>
        </div>
      </div>

      {/* Inline Save Query Bar */}
      {showSaveBar && (
        <form
          onSubmit={handleSaveSubmit}
          className="flex flex-wrap items-center gap-2 border-b border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-3 py-2 text-xs"
        >
          <input
            type="text"
            autoFocus
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder={t('sqlPlayground.saveNamePlaceholder')}
            className="flex-1 min-w-[180px] rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
          />
          <input
            type="text"
            value={saveFolder}
            onChange={(e) => setSaveFolder(e.target.value)}
            placeholder={t('sqlPlayground.saveFolderPlaceholder')}
            className="w-36 rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
          />
          <Button type="submit" variant="primary" size="xs" disabled={!saveName.trim()}>
            <Check className="h-3 w-3" />
            <span>{t('sqlPlayground.saveConfirm')}</span>
          </Button>
          <Button type="button" variant="ghost" size="xs" onClick={() => setShowSaveBar(false)}>
            <X className="h-3 w-3" />
          </Button>
        </form>
      )}

      {/* Editor + Optional History Side Panel */}
      <div className="flex flex-1 min-h-0">
        <div className="flex-1 min-w-0 h-full">
          <CodeMirrorSqlEditor
            value={sql}
            onChange={setSql}
            onExecute={(text) => void handleRun(text)}
            onSave={handleEditorSave}
            engine={schema.engine}
            schema={schema}
          />
        </div>

        {showHistory && (
          <aside className="flex w-72 shrink-0 flex-col border-l border-[var(--tl-border)] bg-[var(--tl-bg-panel)]">
            <div className="flex items-center justify-between border-b border-[var(--tl-border)] px-3 py-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tl-text-muted)]">
                {t('sqlPlayground.history')}
              </span>
              {history.length > 0 && (
                <Button variant="ghost" size="xs" onClick={clearHistory} title={t('sqlPlayground.clearHistory')}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[var(--tl-border)]">
              {history.length === 0 ? (
                <p className="p-4 text-xs text-[var(--tl-text-subtle)]">
                  {t('sqlPlayground.emptyHistory')}
                </p>
              ) : (
                history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSql(item.sql)}
                    className="w-full p-2.5 text-left hover:bg-[var(--tl-bg-hover)] transition-colors cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                      <span
                        className={cn(
                          'rounded px-1.5 py-0.5 uppercase font-semibold',
                          item.status === 'success'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-rose-500/15 text-rose-400',
                        )}
                      >
                        {item.engine}
                      </span>
                      <span className="text-[var(--tl-text-subtle)]">
                        {item.durationMs} ms · {item.rowCount}r
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-[var(--tl-text)] line-clamp-2">
                      {item.sql}
                    </p>
                  </button>
                ))
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
