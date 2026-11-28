import { Activity, ChevronDown, TableProperties, Terminal, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { ResultGrid } from '@/features/data-grid/ResultGrid';
import { ExplainPanel } from '@/features/query-analyzer/ExplainPanel';
import { useEngineStore } from '@/stores/useEngineStore';
import { useUiStore, type BottomTab } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';

export function BottomDrawer() {
  const { t } = useTranslation();
  const activeBottomTab = useUiStore((s) => s.activeBottomTab);
  const setBottomTab = useUiStore((s) => s.setBottomTab);
  const toggleBottomPanel = useUiStore((s) => s.toggleBottomPanel);

  const logs = useEngineStore((s) => s.logs);
  const clearLogs = useEngineStore((s) => s.clearLogs);
  const lastReport = useEngineStore((s) => s.lastReport);

  const totalResultRows = lastReport
    ? lastReport.results.reduce((acc, r) => acc + r.rowCount, 0)
    : null;

  const tabs: { id: BottomTab; label: string; icon: ReactNode; badge?: ReactNode }[] = [
    {
      id: 'results',
      label: t('bottomPanel.results'),
      icon: <TableProperties className="h-3.5 w-3.5" />,
      badge: lastReport?.error ? (
        <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
      ) : totalResultRows !== null ? (
        <span className="rounded bg-[var(--tl-bg-hover)] px-1 font-mono text-[10px] tabular-nums text-[var(--tl-text-muted)]">
          {totalResultRows}
        </span>
      ) : null,
    },
    {
      id: 'console',
      label: t('bottomPanel.console'),
      icon: <Terminal className="h-3.5 w-3.5" />,
      badge: (
        <span className="rounded bg-[var(--tl-bg-hover)] px-1 font-mono text-[10px] tabular-nums text-[var(--tl-text-subtle)]">
          {logs.length}
        </span>
      ),
    },
    {
      id: 'explain',
      label: t('bottomPanel.explain'),
      icon: <Activity className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <div className="flex h-full flex-col bg-[var(--tl-bg-panel)] border-t border-[var(--tl-border)]">
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-[var(--tl-border)] px-2 select-none">
        <div className="flex items-center gap-1">
          {tabs.map((tab) => {
            const active = activeBottomTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBottomTab(tab.id)}
                className={cn(
                  'tl-pressable flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium cursor-pointer',
                  active
                    ? 'bg-[var(--tl-bg-active)] text-[var(--tl-text)]'
                    : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
                )}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          {activeBottomTab === 'console' && logs.length > 0 && (
            <Button
              variant="ghost"
              size="xs"
              onClick={clearLogs}
              title={t('bottomPanel.clearConsole')}
              className="h-6 px-1.5 text-[10px]"
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="xs"
            onClick={toggleBottomPanel}
            title={t('bottomPanel.toggle')}
            className="h-6 w-6 p-0 justify-center"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        {activeBottomTab === 'results' && <ResultGrid />}

        {activeBottomTab === 'console' && (
          <div className="h-full overflow-auto p-3 font-mono text-[11px] space-y-1.5 tabular-nums">
            {logs.length === 0 ? (
              <p className="font-sans text-xs text-[var(--tl-text-subtle)]">
                {t('bottomPanel.consoleEmpty')}
              </p>
            ) : (
              logs.map((entry) => (
                <div key={entry.id} className="flex items-start gap-2 leading-relaxed">
                  <span className="shrink-0 text-[var(--tl-text-subtle)]">{entry.timestamp}</span>
                  <span
                    className={cn(
                      'shrink-0 rounded px-1 text-[10px] font-semibold uppercase',
                      entry.level === 'success' && 'bg-emerald-500/15 text-emerald-400',
                      entry.level === 'error' && 'bg-rose-500/15 text-rose-400',
                      entry.level === 'warn' && 'bg-amber-500/15 text-amber-400',
                      entry.level === 'info' && 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]',
                    )}
                  >
                    {entry.source}
                  </span>
                  <span
                    className={cn(
                      'flex-1 break-words',
                      entry.level === 'error' ? 'text-rose-300' : 'text-[var(--tl-text)]',
                    )}
                  >
                    {entry.message}
                  </span>
                  {entry.durationMs !== undefined && (
                    <span className="shrink-0 text-[var(--tl-text-subtle)]">
                      {entry.durationMs} ms
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {activeBottomTab === 'explain' && <ExplainPanel />}
      </div>
    </div>
  );
}
