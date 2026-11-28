import { Database, LayoutGrid, ShieldAlert, TerminalSquare } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { lintSchema } from '@/core/analyzer/schemaLinter';
import { DataExplorer } from '@/features/data-grid/DataExplorer';
import { ErdCanvas } from '@/features/erd/ErdCanvas';
import { SchemaLinterPanel } from '@/features/linter/SchemaLinterPanel';
import { SqlPlayground } from '@/features/sql-editor/SqlPlayground';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useUiStore, type MainTab } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';

export function MainWorkspace() {
  const { t } = useTranslation();
  const activeMainTab = useUiStore((s) => s.activeMainTab);
  const setMainTab = useUiStore((s) => s.setMainTab);
  const schema = useSchemaStore((s) => s.schema);

  const lintIssues = useMemo(() => lintSchema(schema), [schema]);
  const errorCount = lintIssues.filter((i) => i.severity === 'error').length;
  const warningCount = lintIssues.filter((i) => i.severity === 'warning').length;

  const tabs: { id: MainTab; label: string; icon: ReactNode; badge?: ReactNode }[] = [
    { id: 'erd', label: t('tabs.erd'), icon: <LayoutGrid className="h-3.5 w-3.5" /> },
    { id: 'sql', label: t('tabs.sql'), icon: <TerminalSquare className="h-3.5 w-3.5" /> },
    { id: 'data', label: t('tabs.data'), icon: <Database className="h-3.5 w-3.5" /> },
    {
      id: 'linter',
      label: t('tabs.linter'),
      icon: <ShieldAlert className="h-3.5 w-3.5" />,
      badge:
        errorCount > 0 ? (
          <span className="rounded bg-rose-500/20 px-1 font-mono text-[10px] font-semibold tabular-nums text-rose-400">
            {errorCount}
          </span>
        ) : warningCount > 0 ? (
          <span className="rounded bg-amber-500/20 px-1 font-mono text-[10px] font-semibold tabular-nums text-amber-400">
            {warningCount}
          </span>
        ) : null,
    },
  ];

  const isFullBleed = activeMainTab === 'erd' || activeMainTab === 'sql' || activeMainTab === 'data';

  return (
    <section className="flex h-full flex-col bg-[var(--tl-bg)] min-w-0">
      {/* Main Tab Strip */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-2 select-none">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const active = activeMainTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMainTab(tab.id)}
                className={cn(
                  'tl-pressable relative flex items-center gap-1.5 rounded-[6px] px-2.5 sm:px-3 py-1 text-xs font-medium cursor-pointer whitespace-nowrap',
                  active
                    ? 'bg-[var(--tl-bg)] text-[var(--tl-text)] border border-[var(--tl-border)]'
                    : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)] hover:bg-[var(--tl-bg-hover)] border border-transparent',
                )}
              >
                <span className={cn(active && 'text-[var(--tl-accent-text)]')}>{tab.icon}</span>
                <span>{tab.label}</span>
                {tab.badge}
              </button>
            );
          })}
        </div>

        <span className="hidden xl:inline font-mono text-[11px] tabular-nums text-[var(--tl-text-subtle)] pr-2">
          {schema.name} · {schema.tables.length}T / {schema.relations.length}FK
        </span>
      </div>

      {/* Main Content Area */}
      <div className={cn('flex-1 min-h-0', isFullBleed ? 'overflow-hidden' : 'overflow-auto p-3 sm:p-6')}>
        {activeMainTab === 'erd' && <ErdCanvas />}
        {activeMainTab === 'sql' && <SqlPlayground />}
        {activeMainTab === 'data' && <DataExplorer />}
        {activeMainTab === 'linter' && <SchemaLinterPanel />}
      </div>
    </section>
  );
}
