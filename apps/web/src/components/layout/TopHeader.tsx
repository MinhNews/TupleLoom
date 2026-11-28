import type { EngineType } from '@tupleloom/shared';
import {
  Check,
  Cloud,
  CloudOff,
  Command,
  Database,
  Download,
  Globe,
  History,
  Moon,
  PanelLeft,
  Pencil,
  Redo2,
  Settings,
  Share2,
  Sun,
  Undo2,
  UserCircle2,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from 'zustand';
import { Button } from '@/components/ui/Button';
import { Kbd } from '@/components/ui/Kbd';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { useAuthStore } from '@/stores/useAuthStore';
import { useCollabStore } from '@/stores/useCollabStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';
import { cn } from '@/utils/cn';
import { AppMenu } from './AppMenu';

const ENGINE_OPTIONS: { id: EngineType; label: string; dotClass: string }[] = [
  { id: 'postgresql', label: 'PostgreSQL', dotClass: 'bg-sky-400' },
  { id: 'sqlite', label: 'SQLite', dotClass: 'bg-emerald-400' },
  { id: 'duckdb', label: 'DuckDB', dotClass: 'bg-amber-400' },
];

export function TopHeader() {
  const { t, i18n } = useTranslation();
  const schema = useSchemaStore((s) => s.schema);
  const setEngine = useSchemaStore((s) => s.setEngine);
  const setWorkspaceName = useSchemaStore((s) => s.setWorkspaceName);
  const pastStates = useStore(useSchemaStore.temporal, (s) => s.pastStates);
  const futureStates = useStore(useSchemaStore.temporal, (s) => s.futureStates);

  const settings = useSettingsStore((s) => s.settings);
  const updateGeneral = useSettingsStore((s) => s.updateGeneral);

  const isSidebarOpen = useUiStore((s) => s.isSidebarOpen);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const openModal = useUiStore((s) => s.openModal);
  const setSettingsTab = useUiStore((s) => s.setSettingsTab);
  const pushToast = useUiStore((s) => s.pushToast);
  const user = useAuthStore((s) => s.user);
  const peers = useCollabStore((s) => s.peers);
  const mySocketId = useCollabStore((s) => s.mySocketId);
  const myRole = useCollabStore((s) => s.myRole);
  const remotePeers = peers.filter((p) => p.socketId !== mySocketId);
  const goToDashboard = useWorkspaceStore((s) => s.goToDashboard);
  const saveActiveSchema = useWorkspaceStore((s) => s.saveActiveSchema);
  const autoCheckpointIfChanged = useWorkspaceStore((s) => s.autoCheckpointIfChanged);
  const renameProject = useWorkspaceStore((s) => s.renameProject);
  const activeStorageMode = useWorkspaceStore(
    (s) => s.projects.find((p) => p.id === schema.id)?.storageMode ?? 'local',
  );

  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState(schema.name);

  const commitRename = () => {
    const trimmed = draftName.trim();
    setIsRenaming(false);
    if (!trimmed || trimmed === schema.name) return;
    const finalName = renameProject(schema.id, trimmed);
    setWorkspaceName(finalName);
    setDraftName(finalName);
    pushToast(t('dashboard.projectRenamed', { name: finalName }), 'success');
  };

  const isLightEffective =
    settings.general.theme === 'light' ||
    (settings.general.theme === 'system' &&
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-color-scheme: dark)').matches);

  const handleEngineChange = (engine: EngineType) => {
    if (myRole === 'viewer') return;
    setEngine(engine);
    const label = ENGINE_OPTIONS.find((e) => e.id === engine)?.label ?? engine;
    pushToast(t('toast.engineSwitched', { engine: label }), 'info');
  };

  const handleToggleLanguage = () => {
    const next = settings.general.language === 'vi' ? 'en' : 'vi';
    updateGeneral({ language: next });
    void i18n.changeLanguage(next);
  };

  const handleToggleTheme = () => {
    updateGeneral({ theme: isLightEffective ? 'dark' : 'light' });
  };

  const handleGoHome = () => {
    if (myRole !== 'viewer') {
      saveActiveSchema(schema);
      autoCheckpointIfChanged(schema.id, schema);
    }
    goToDashboard();
  };

  const handleUndo = () => {
    if (pastStates.length === 0) return;
    useSchemaStore.temporal.getState().undo();
    pushToast(t('toast.undone'), 'info');
  };

  const handleRedo = () => {
    if (futureStates.length === 0) return;
    useSchemaStore.temporal.getState().redo();
    pushToast(t('toast.redone'), 'info');
  };

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-1.5 sm:gap-2 border-b border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-2 sm:px-3 select-none">
      {/* Left: Sidebar Toggle + Application Menu (Logo) + Workspace Name */}
      <div className="flex items-center gap-2 min-w-0">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          title={isSidebarOpen ? t('sidebar.collapse') : `${t('sidebar.expand', { defaultValue: 'Mở thanh bên' })} (Ctrl+B)`}
          className={cn(isSidebarOpen && 'text-[var(--tl-text)] bg-[var(--tl-bg-hover)]')}
        >
          <PanelLeft className="h-4 w-4" />
        </Button>

        <AppMenu
          onStartRename={() => {
            if (myRole === 'viewer') return;
            setDraftName(schema.name);
            setIsRenaming(true);
          }}
          onGoHome={handleGoHome}
          onToggleTheme={handleToggleTheme}
          isLightEffective={isLightEffective}
        />

        <div className="hidden sm:flex min-w-0 items-center gap-1.5 rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-2.5 py-1 text-xs">
          <Database className="h-3.5 w-3.5 shrink-0 text-[var(--tl-accent-text)]" />
          {isRenaming ? (
            <form
              className="flex items-center gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                commitRename();
              }}
            >
              <input
                type="text"
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setDraftName(schema.name);
                    setIsRenaming(false);
                  }
                }}
                className="w-36 rounded border border-[var(--tl-accent)] bg-[var(--tl-bg)] px-1.5 py-0.5 text-xs font-medium text-[var(--tl-text)] focus:outline-none"
              />
              <button
                type="submit"
                className="text-emerald-400 hover:text-emerald-300 cursor-pointer"
                title={t('dataExplorer.saveNewRow')}
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              disabled={myRole === 'viewer'}
              onClick={() => {
                if (myRole === 'viewer') return;
                setDraftName(schema.name);
                setIsRenaming(true);
              }}
              title={myRole === 'viewer' ? schema.name : t('dashboard.clickToRename')}
              className={cn(
                'group inline-flex min-w-0 items-center gap-1 font-medium',
                myRole !== 'viewer' && 'hover:text-[var(--tl-accent-text)] cursor-pointer',
              )}
            >
              <span className="truncate max-w-[130px]">{schema.name}</span>
              {myRole !== 'viewer' && (
                <Pencil className="h-2.5 w-2.5 shrink-0 opacity-0 group-hover:opacity-80 transition-opacity" />
              )}
            </button>
          )}
          {activeStorageMode === 'cloud' ? (
            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
              <Cloud className="h-2.5 w-2.5" />
              Cloud
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-400">
              <CloudOff className="h-2.5 w-2.5" />
              Local
            </span>
          )}
        </div>

        {/* Undo / Redo */}
        {myRole !== 'viewer' && (
          <div className="hidden md:flex items-center gap-0.5 ml-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleUndo}
              disabled={pastStates.length === 0}
              title={`${t('header.undo')} (Ctrl+Z)`}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleRedo}
              disabled={futureStates.length === 0}
              title={`${t('header.redo')} (Ctrl+Shift+Z)`}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>

      {/* Center: Engine Switcher + Command Palette trigger */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Compact Engine Selector on Mobile/Tablet (< lg) */}
        <select
          aria-label={t('header.engine')}
          disabled={myRole === 'viewer'}
          value={schema.engine}
          onChange={(e) => handleEngineChange(e.target.value as EngineType)}
          className="lg:hidden rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-2 py-1 text-[11px] font-medium text-[var(--tl-text)] focus:border-[var(--tl-accent)] focus:outline-none"
        >
          {ENGINE_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>

        <div
          className="hidden lg:flex items-center rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-0.5 shrink-0"
          role="group"
          aria-label={t('header.engine')}
        >
          {ENGINE_OPTIONS.map((opt) => {
            const active = schema.engine === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={myRole === 'viewer'}
                onClick={() => handleEngineChange(opt.id)}
                className={cn(
                  'tl-pressable flex items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2.5 py-1 text-xs font-medium',
                  myRole === 'viewer' ? 'cursor-not-allowed opacity-70' : 'cursor-pointer',
                  active
                    ? 'bg-[var(--tl-bg-active)] text-[var(--tl-text)]'
                    : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
                )}
              >
                <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', opt.dotClass)} />
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => openModal('command')}
          title={`${t('header.commandPalette')} (Ctrl+K)`}
          className="hidden sm:flex tl-pressable items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-2.5 py-1.5 text-xs text-[var(--tl-text-muted)] hover:border-[var(--tl-border-strong)] hover:text-[var(--tl-text)] cursor-pointer"
        >
          <Command className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden 2xl:inline">{t('header.commandPalette')}</span>
          <Kbd className="whitespace-nowrap">Ctrl K</Kbd>
        </button>
      </div>

      {/* Right: Versions + Export + Share + Auth + VI/EN + Theme + Settings */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => openModal('versions')}
          title={t('versions.title')}
          className="hidden sm:inline-flex"
        >
          <History className="h-4 w-4" />
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => openModal('export')}
          title={t('exportModal.title')}
          className="whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span className="hidden xl:inline">{t('exportModal.headerBtn')}</span>
        </Button>

        {/* Live Multiplayer Presence Avatars (capped at 3 overlapping + overflow counter) */}
        {remotePeers.length > 0 && (
          <div
            className="hidden lg:flex items-center -space-x-2 px-0.5 shrink-0"
            title={remotePeers.map((p) => `${p.displayName} (${p.role})`).join(', ')}
          >
            {remotePeers.slice(0, 3).map((peer) => (
              <div
                key={peer.socketId ?? peer.userId}
                style={{ borderColor: peer.color }}
                className="relative rounded-full border-2 bg-[var(--tl-bg-elevated)]"
                title={`${peer.displayName} · ${peer.role}`}
              >
                <UserAvatar
                  displayName={peer.displayName}
                  avatarUrl={peer.avatarUrl}
                  size="sm"
                />
                <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-1 ring-[var(--tl-bg-elevated)]" />
              </div>
            ))}
            {remotePeers.length > 3 && (
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] text-[10px] font-semibold tabular-nums text-[var(--tl-text-muted)]">
                +{remotePeers.length - 3}
              </span>
            )}
          </div>
        )}

        {myRole === 'viewer' && (
          <span className="hidden md:inline-flex items-center whitespace-nowrap shrink-0 rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-400">
            {t('share.roles.viewer')}
          </span>
        )}

        <Button
          variant="primary"
          size="sm"
          onClick={() => openModal('share')}
          title={t('share.title')}
          className="whitespace-nowrap shrink-0"
        >
          <Share2 className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">{t('header.share')}</span>
        </Button>

        {user ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setSettingsTab('account');
              openModal('settings');
            }}
            className="hidden sm:inline-flex"
          >
            <UserAvatar displayName={user.displayName} avatarUrl={user.avatarUrl} size="xs" />
            <span className="max-w-[96px] truncate">{user.displayName}</span>
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => openModal('auth')}
            className="hidden sm:inline-flex"
          >
            <UserCircle2 className="h-3.5 w-3.5 text-[var(--tl-accent-text)]" />
            <span>{t('header.signIn')}</span>
          </Button>
        )}

        <div className="hidden sm:block h-4 w-px bg-[var(--tl-border)] mx-0.5" />

        <Button
          variant="ghost"
          size="sm"
          onClick={handleToggleLanguage}
          title={t('header.switchLanguage')}
          className="hidden sm:inline-flex px-2 font-mono text-[11px]"
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{settings.general.language.toUpperCase()}</span>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={handleToggleTheme}
          title={t('header.toggleTheme')}
          className="hidden sm:inline-flex"
        >
          {isLightEffective ? (
            <Moon className="h-4 w-4" />
          ) : (
            <Sun className="h-4 w-4" />
          )}
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            setSettingsTab('general');
            openModal('settings');
          }}
          title={`${t('header.settings')} (Ctrl+,)`}
        >
          <Settings className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
