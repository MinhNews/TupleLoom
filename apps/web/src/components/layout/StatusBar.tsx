import { Cloud, CloudOff, Cpu, Keyboard, Layers, PanelBottom } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/stores/useAuthStore';
import { useCollabStore } from '@/stores/useCollabStore';
import { useEngineStore } from '@/stores/useEngineStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useUiStore } from '@/stores/useUiStore';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';
import { cn } from '@/utils/cn';

export function StatusBar() {
  const { t } = useTranslation();
  const schema = useSchemaStore((s) => s.schema);
  const rawEngineStatus = useEngineStore((s) => s.status);
  const statusEngine = useEngineStore((s) => s.statusEngine);
  const versionByEngine = useEngineStore((s) => s.versionByEngine);
  const openModal = useUiStore((s) => s.openModal);
  const setSettingsTab = useUiStore((s) => s.setSettingsTab);
  const isBottomPanelOpen = useUiStore((s) => s.isBottomPanelOpen);
  const toggleBottomPanel = useUiStore((s) => s.toggleBottomPanel);
  const setBottomTab = useUiStore((s) => s.setBottomTab);
  const user = useAuthStore((s) => s.user);
  const activeShareToken = useCollabStore((s) => s.shareToken);
  const activeStorageMode = useWorkspaceStore(
    (s) => s.projects.find((p) => p.id === schema.id)?.storageMode ?? 'local',
  );

  // Only show error/busy state when it belongs to the currently active engine
  const engineStatus =
    statusEngine && statusEngine !== schema.engine ? 'ready' : rawEngineStatus;

  const totalColumns = useMemo(
    () => schema.tables.reduce((acc, table) => acc + table.columns.length, 0),
    [schema.tables],
  );

  const engineDisplay =
    versionByEngine[schema.engine] ??
    (schema.engine === 'postgresql'
      ? 'PostgreSQL (PGlite)'
      : schema.engine === 'sqlite'
        ? 'SQLite (WASM)'
        : 'DuckDB (OLAP)');

  const isCloudSynced = activeStorageMode === 'cloud' && (Boolean(user) || Boolean(activeShareToken));

  return (
    <footer className="flex h-7 shrink-0 items-center justify-between gap-2 sm:gap-3 border-t border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-2 sm:px-3 text-[11px] text-[var(--tl-text-muted)] select-none">
      <div className="flex items-center gap-3 min-w-0">
        {isCloudSynced ? (
          <button
            type="button"
            onClick={() => {
              if (user) {
                setSettingsTab('account');
                openModal('settings');
              } else {
                openModal('auth');
              }
            }}
            className="flex items-center gap-1.5 text-emerald-400 hover:underline cursor-pointer truncate"
          >
            <Cloud className="h-3 w-3 shrink-0" />
            <span className="truncate">
              {user
                ? `${t('auth.cloudActiveTitle')} · ${user.email}`
                : t('auth.cloudActiveTitle')}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => openModal('auth')}
            className="flex items-center gap-1.5 text-amber-400 hover:underline cursor-pointer truncate"
          >
            <CloudOff className="h-3 w-3 shrink-0" />
            <span className="truncate">{t('statusBar.localOnly')}</span>
          </button>
        )}

        <span className="hidden md:inline text-[var(--tl-border-strong)]">|</span>

        <span className="hidden md:inline-flex items-center gap-1.5 font-mono text-[11px]">
          <Cpu className="h-3 w-3 text-[var(--tl-accent-text)]" />
          {t('statusBar.engineLabel', { engine: engineDisplay })}
        </span>
      </div>

      <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
        <span className="hidden sm:inline-flex items-center gap-1.5">
          <Layers className="h-3 w-3 shrink-0 text-[var(--tl-text-subtle)]" />
          {t('statusBar.stats', {
            tables: schema.tables.length,
            columns: totalColumns,
            relations: schema.relations.length,
          })}
        </span>

        {/* Always-reachable Bottom Drawer Toggle (so collapsing never strands the user) */}
        <button
          type="button"
          onClick={toggleBottomPanel}
          title={`${t('bottomPanel.toggle')} (Ctrl+J)`}
          className={cn(
            'tl-pressable inline-flex items-center gap-1 rounded px-1.5 py-0.5 cursor-pointer transition-colors',
            isBottomPanelOpen
              ? 'bg-[var(--tl-bg-hover)] text-[var(--tl-text)]'
              : 'hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)]',
          )}
        >
          <PanelBottom className="h-3 w-3 shrink-0" />
          <span className="hidden lg:inline">{t('bottomPanel.console')}</span>
        </button>

        <button
          type="button"
          onClick={() => openModal('shortcuts')}
          className="hidden md:inline-flex tl-pressable items-center gap-1 rounded px-1.5 py-0.5 hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)] cursor-pointer"
        >
          <Keyboard className="h-3 w-3 shrink-0" />
          <span>{t('statusBar.shortcuts')} (?)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setBottomTab(engineStatus === 'error' ? 'console' : 'results');
          }}
          title={t('bottomPanel.console')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 font-medium cursor-pointer hover:bg-[var(--tl-bg-hover)]',
            engineStatus === 'error'
              ? 'text-rose-400'
              : engineStatus === 'initializing' || engineStatus === 'executing'
                ? 'text-amber-400'
                : 'text-emerald-400',
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              engineStatus === 'error'
                ? 'bg-rose-400'
                : engineStatus === 'initializing' || engineStatus === 'executing'
                  ? 'bg-amber-400 animate-pulse'
                  : 'bg-emerald-400',
            )}
          />
          {engineStatus === 'initializing'
            ? t('statusBar.initializing')
            : engineStatus === 'executing'
              ? t('statusBar.executing')
              : engineStatus === 'error'
                ? t('statusBar.error')
                : t('statusBar.ready')}
        </button>
      </div>
    </footer>
  );
}
