import {
  Check,
  ChevronDown,
  Cloud,
  CloudOff,
  Code2,
  Download,
  Globe,
  History,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  MessageSquare,
  Moon,
  PanelLeft,
  Pencil,
  Plus,
  Settings,
  Share2,
  Shapes,
  Sparkles,
  Sun,
  UserCircle2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { Button } from '@/components/ui/Button';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { useAuthStore } from '@/stores/useAuthStore';
import { useCollabStore } from '@/stores/useCollabStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';
import { cn } from '@/utils/cn';

interface DiagramHeaderProps {
  isShapesOpen: boolean;
  onToggleShapes: () => void;
  onOpenCodeModal: () => void;
  onToggleAiPanel: () => void;
  onAddPage: () => void;
  onAutoLayout: () => void;
  onExportImage: (format: 'png' | 'svg') => void;
}

export function DiagramHeader({
  isShapesOpen,
  onToggleShapes,
  onOpenCodeModal,
  onToggleAiPanel,
  onAddPage,
  onAutoLayout,
  onExportImage,
}: DiagramHeaderProps) {
  const { t, i18n } = useTranslation();
  const schema = useSchemaStore((s) => s.schema);
  const setWorkspaceName = useSchemaStore((s) => s.setWorkspaceName);
  const settings = useSettingsStore((s) => s.settings);
  const updateGeneral = useSettingsStore((s) => s.updateGeneral);
  const openModal = useUiStore((s) => s.openModal);
  const setSettingsTab = useUiStore((s) => s.setSettingsTab);
  const pushToast = useUiStore((s) => s.pushToast);

  const user = useAuthStore((s) => s.user);
  const peers = useCollabStore((s) => s.peers);
  const mySocketId = useCollabStore((s) => s.mySocketId);
  const myRole = useCollabStore((s) => s.myRole);
  const isCommentsOpen = useCollabStore((s) => s.isCommentsOpen);
  const toggleCommentsOpen = useCollabStore((s) => s.toggleCommentsOpen);
  const openCommentsCount = useCollabStore((s) => s.comments.filter((c) => !c.resolved).length);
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const exportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) setExportOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, []);

  const isLightEffective =
    settings.general.theme === 'light' ||
    (settings.general.theme === 'system' &&
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-color-scheme: dark)').matches);

  const lang = settings.general.language;

  const handleGoHome = () => {
    if (myRole !== 'viewer') {
      saveActiveSchema(schema);
      autoCheckpointIfChanged(schema.id, schema);
    }
    goToDashboard();
  };

  const commitRename = () => {
    const trimmed = draftName.trim();
    setIsRenaming(false);
    if (!trimmed || trimmed === schema.name) return;
    const finalName = renameProject(schema.id, trimmed);
    setWorkspaceName(finalName);
    setDraftName(finalName);
    pushToast(t('dashboard.projectRenamed', { name: finalName }), 'success');
  };

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-1.5 sm:gap-2 border-b border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-2 sm:px-3 select-none">
      {/* Left: Shapes Toggle + App Menu + Project Name */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleShapes}
          title={lang === 'vi' ? 'Ẩn/hiện kho khối' : 'Toggle Shape Library'}
          className={cn(isShapesOpen && 'bg-[var(--tl-bg-hover)] text-[var(--tl-text)]')}
        >
          <PanelLeft className="h-4 w-4" />
        </Button>

        {/* Application Menu under Logo */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className={cn(
              'tl-pressable flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold tracking-[-0.02em] hover:bg-[var(--tl-bg-hover)] cursor-pointer',
              menuOpen && 'bg-[var(--tl-bg-hover)]',
            )}
          >
            <BrandLogo size={22} />
            <span className="hidden sm:inline">TupleLoom</span>
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>

          {menuOpen && (
            <div className="absolute left-0 top-full z-50 mt-1.5 w-60 rounded-xl border border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] p-1.5 shadow-2xl text-xs space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  handleGoHome();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-[var(--tl-bg-hover)] cursor-pointer"
              >
                <Home className="h-3.5 w-3.5 text-[var(--tl-accent-text)]" />
                <span>{lang === 'vi' ? 'Quay về Trang chủ' : 'Back to Dashboard'}</span>
              </button>

              {myRole !== 'viewer' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onAddPage();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-[var(--tl-bg-hover)] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{lang === 'vi' ? 'Thêm trang sơ đồ mới' : 'Add New Page'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenCodeModal();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-[var(--tl-bg-hover)] cursor-pointer"
                  >
                    <Code2 className="h-3.5 w-3.5 text-cyan-400" />
                    <span>{lang === 'vi' ? 'Vẽ bằng Mermaid / PlantUML' : 'Insert Mermaid / PlantUML'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onToggleAiPanel();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-[var(--tl-bg-hover)] cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-violet-400" />
                    <span>{lang === 'vi' ? 'AI Vẽ sơ đồ tự động' : 'AI Diagram Assistant'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onAutoLayout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-[var(--tl-bg-hover)] cursor-pointer"
                  >
                    <LayoutGrid className="h-3.5 w-3.5 text-amber-400" />
                    <span>{lang === 'vi' ? 'Tự động dàn trang' : 'Auto Layout'}</span>
                  </button>
                </>
              )}

              <div className="my-1 h-px bg-[var(--tl-border)]" />

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onExportImage('png');
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-[var(--tl-bg-hover)] cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5 text-emerald-400" />
                <span>{lang === 'vi' ? 'Xuất ảnh PNG toàn sơ đồ' : 'Export Full PNG'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onExportImage('svg');
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-[var(--tl-bg-hover)] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-sky-400" />
                <span>{lang === 'vi' ? 'Xuất ảnh SVG vector' : 'Export Vector SVG'}</span>
              </button>

              <div className="my-1 h-px bg-[var(--tl-border)]" />

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setSettingsTab('canvas');
                  openModal('settings');
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-[var(--tl-bg-hover)] cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>{t('header.settings')}</span>
              </button>
            </div>
          )}
        </div>

        {/* Project Name + Badge */}
        <div className="hidden sm:flex min-w-0 items-center gap-1.5 rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-2.5 py-1 text-xs">
          <Shapes className="h-3.5 w-3.5 shrink-0 text-violet-400" />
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
              <button type="submit" className="text-emerald-400 cursor-pointer">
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
              className="group inline-flex min-w-0 items-center gap-1 font-medium hover:text-[var(--tl-accent-text)] cursor-pointer"
            >
              <span className="truncate max-w-[140px]">{schema.name}</span>
              {myRole !== 'viewer' && (
                <Pencil className="h-2.5 w-2.5 shrink-0 opacity-0 group-hover:opacity-80" />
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
      </div>

      {/* Center: Quick Code & AI Triggers */}
      {myRole !== 'viewer' && (
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="secondary"
            size="xs"
            onClick={onOpenCodeModal}
            title="Mermaid / PlantUML"
            className="whitespace-nowrap"
          >
            <Code2 className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden md:inline">Mermaid / PlantUML</span>
          </Button>
          <Button
            variant="secondary"
            size="xs"
            onClick={onToggleAiPanel}
            title={lang === 'vi' ? 'AI Vẽ sơ đồ' : 'AI Diagram'}
            className="whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5 text-violet-400" />
            <span className="hidden md:inline">{lang === 'vi' ? 'AI Vẽ' : 'AI Draw'}</span>
          </Button>
        </div>
      )}

      {/* Right: Comments + Versions + Export + Peers + Share + Account + Theme + Settings */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <Button
          variant={isCommentsOpen ? 'secondary' : 'ghost'}
          size="sm"
          onClick={toggleCommentsOpen}
          title={t('comments.title')}
          className={cn(
            'relative whitespace-nowrap',
            isCommentsOpen && 'text-[var(--tl-accent-text)]',
          )}
        >
          <MessageSquare className="h-3.5 w-3.5 text-[var(--tl-accent-text)]" />
          <span className="hidden lg:inline">{t('comments.button')}</span>
          {openCommentsCount > 0 && (
            <span className="rounded-full bg-[var(--tl-accent)] px-1.5 py-0.2 text-[9px] font-bold text-white tabular-nums">
              {openCommentsCount}
            </span>
          )}
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => openModal('versions')}
          title={t('versions.title')}
          className="hidden sm:inline-flex"
        >
          <History className="h-4 w-4" />
        </Button>

        {/* Export Dropdown */}
        <div className="relative" ref={exportRef}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setExportOpen((o) => !o)}
            className="whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden lg:inline">{lang === 'vi' ? 'Xuất ảnh' : 'Export'}</span>
          </Button>
          {exportOpen && (
            <div className="absolute right-0 top-full z-50 mt-1.5 w-44 rounded-xl border border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] p-1 shadow-xl text-xs">
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onExportImage('png');
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-[var(--tl-bg-hover)] cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5 text-emerald-400" />
                <span>PNG (2x HD)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onExportImage('svg');
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-[var(--tl-bg-hover)] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-sky-400" />
                <span>SVG Vector</span>
              </button>
            </div>
          )}
        </div>

        {/* Live Peers */}
        {remotePeers.length > 0 && (
          <div className="hidden lg:flex items-center -space-x-2 px-0.5 shrink-0">
            {remotePeers.slice(0, 3).map((peer) => (
              <div
                key={peer.socketId ?? peer.userId}
                style={{ borderColor: peer.color }}
                className="relative rounded-full border-2 bg-[var(--tl-bg-elevated)]"
                title={peer.displayName}
              >
                <UserAvatar displayName={peer.displayName} avatarUrl={peer.avatarUrl} size="sm" />
              </div>
            ))}
          </div>
        )}

        <Button
          variant="primary"
          size="sm"
          onClick={() => openModal('share')}
          className="whitespace-nowrap"
        >
          <Share2 className="h-3.5 w-3.5" />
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
            <span className="max-w-[84px] truncate">{user.displayName}</span>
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

        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            const next = lang === 'vi' ? 'en' : 'vi';
            updateGeneral({ language: next });
            void i18n.changeLanguage(next);
          }}
          className="hidden md:inline-flex px-2 font-mono text-[11px]"
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{lang.toUpperCase()}</span>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => updateGeneral({ theme: isLightEffective ? 'dark' : 'light' })}
          className="hidden md:inline-flex"
        >
          {isLightEffective ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            setSettingsTab('canvas');
            openModal('settings');
          }}
          title={t('header.settings')}
        >
          <Settings className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
