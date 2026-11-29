import type { EngineType } from '@tupleloom/shared';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  Clock,
  Cloud,
  Copy,
  Database,
  FileCode2,
  FolderOpen,
  Globe,
  Grid2x2,
  LayoutTemplate,
  List,
  Menu,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Shapes,
  Sparkles,
  Star,
  Sun,
  Trash2,
  UserCircle2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { UserAvatar } from '@/components/ui/UserAvatar';
import {
  getTemplateCategoryLabel,
  getTemplatePreviewSchema,
  SCHEMA_TEMPLATES,
  TEMPLATE_CATEGORIES,
  type TemplateCategory,
} from '@/core/templates/templates';
import { useAuthStore } from '@/stores/useAuthStore';
import { useEngineStore } from '@/stores/useEngineStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { useWorkspaceStore, type StoredProject } from '@/stores/useWorkspaceStore';
import { cn } from '@/utils/cn';
import { DIAGRAM_TEMPLATES } from '@/features/diagram/diagramTemplates';
import { MiniDiagramPreview } from './MiniDiagramPreview';
import { MiniErdPreview } from './MiniErdPreview';

type DashboardNav = 'recents' | 'drafts' | 'templates' | 'shared' | 'starred' | 'trash';

function formatSmartDate(iso: string, lang: 'vi' | 'en'): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return lang === 'vi' ? 'Vừa xong' : 'Just now';
  if (diffMin < 60) return lang === 'vi' ? `${diffMin} phút trước` : `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return lang === 'vi' ? `${diffHours} giờ trước` : `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays <= 7) return lang === 'vi' ? `${diffDays} ngày trước` : `${diffDays}d ago`;
  // Per ui-cheatsheet: switch to absolute date after a week
  return date.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function HomeDashboard() {
  const { t, i18n } = useTranslation();
  const projects = useWorkspaceStore((s) => s.projects);
  const openProject = useWorkspaceStore((s) => s.openProject);
  const goToLanding = useWorkspaceStore((s) => s.goToLanding);
  const createBlankProject = useWorkspaceStore((s) => s.createBlankProject);
  const createDiagramProject = useWorkspaceStore((s) => s.createDiagramProject);
  const createFromTemplate = useWorkspaceStore((s) => s.createFromTemplate);
  const createFromPrompt = useWorkspaceStore((s) => s.createFromPrompt);
  const toggleStar = useWorkspaceStore((s) => s.toggleStar);
  const renameProject = useWorkspaceStore((s) => s.renameProject);
  const duplicateProject = useWorkspaceStore((s) => s.duplicateProject);
  const moveToTrash = useWorkspaceStore((s) => s.moveToTrash);
  const restoreFromTrash = useWorkspaceStore((s) => s.restoreFromTrash);
  const deleteForever = useWorkspaceStore((s) => s.deleteForever);
  const syncing = useWorkspaceStore((s) => s.syncing);

  const user = useAuthStore((s) => s.user);
  const resetForProjectSwitch = useEngineStore((s) => s.resetForProjectSwitch);
  const loadSchema = useSchemaStore((s) => s.loadSchema);
  const settings = useSettingsStore((s) => s.settings);
  const updateGeneral = useSettingsStore((s) => s.updateGeneral);
  const openModal = useUiStore((s) => s.openModal);
  const setSettingsTab = useUiStore((s) => s.setSettingsTab);
  const pushToast = useUiStore((s) => s.pushToast);

  const [nav, setNav] = useState<DashboardNav>('recents');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'database' | 'diagram'>('all');
  const [templateCategory, setTemplateCategory] = useState<'all' | TemplateCategory>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [promptText, setPromptText] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const createMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!createMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (createMenuRef.current && !createMenuRef.current.contains(e.target as Node)) {
        setCreateMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCreateMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [createMenuOpen]);

  // Inline rename & delete confirmation state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<{
    project: StoredProject;
    permanent: boolean;
  } | null>(null);

  const lang = settings.general.language;
  const isLightEffective =
    settings.general.theme === 'light' ||
    (settings.general.theme === 'system' &&
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-color-scheme: dark)').matches);

  const enterProject = (project: StoredProject) => {
    resetForProjectSwitch();
    loadSchema(project.schema);
    useSchemaStore.temporal.getState().clear();
    openProject(project.id);
  };

  const handleQuickCreate = (engine: EngineType) => {
    setCreateMenuOpen(false);
    resetForProjectSwitch();
    const project = createBlankProject(engine);
    loadSchema(project.schema);
    useSchemaStore.temporal.getState().clear();
    pushToast(t('dashboard.projectCreated', { name: project.schema.name }), 'success');
  };

  const handleCreateDiagram = () => {
    setCreateMenuOpen(false);
    resetForProjectSwitch();
    const project = createDiagramProject();
    loadSchema(project.schema);
    useSchemaStore.temporal.getState().clear();
    pushToast(t('dashboard.projectCreated', { name: project.schema.name }), 'success');
  };

  const handleUseDiagramTemplate = (tplId: string) => {
    const tpl = DIAGRAM_TEMPLATES.find((item) => item.id === tplId);
    if (!tpl) return;
    resetForProjectSwitch();
    const project = createDiagramProject(
      lang === 'vi' ? tpl.nameVi : tpl.nameEn,
      tpl.buildPages(),
    );
    loadSchema(project.schema);
    useSchemaStore.temporal.getState().clear();
    pushToast(t('dashboard.projectCreated', { name: project.schema.name }), 'success');
  };

  const handleTemplateUse = (templateId: string) => {
    resetForProjectSwitch();
    const project = createFromTemplate(templateId, settings.engine.defaultEngine);
    loadSchema(project.schema);
    useSchemaStore.temporal.getState().clear();
    pushToast(t('dashboard.projectCreated', { name: project.schema.name }), 'success');
  };

  const handlePromptCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptText.trim()) return;
    resetForProjectSwitch();
    const project = createFromPrompt(promptText, settings.engine.defaultEngine);
    loadSchema(project.schema);
    useSchemaStore.temporal.getState().clear();
    setPromptText('');
    pushToast(t('dashboard.projectCreated', { name: project.schema.name }), 'success');
  };

  const visibleProjects = useMemo(() => {
    let list = projects;
    if (nav === 'trash') {
      list = list.filter((p) => p.trashed);
    } else {
      list = list.filter((p) => !p.trashed);
      if (nav === 'starred') list = list.filter((p) => p.starred);
      if (nav === 'drafts') list = list.filter((p) => p.storageMode === 'local');
      if (nav === 'shared') list = list.filter((p) => p.storageMode === 'cloud');
    }

    if (typeFilter !== 'all') {
      list = list.filter((p) => (p.schema.projectType ?? 'database') === typeFilter);
    }

    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.schema.name.toLowerCase().includes(q) ||
          p.schema.tables.some((tb) => tb.name.toLowerCase().includes(q)) ||
          (p.schema.diagram?.pages.some((pg) =>
            pg.nodes.some((n) => n.label.toLowerCase().includes(q)),
          ) ??
            false),
      );
    }

    return [...list].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }, [nav, projects, search, typeFilter]);

  const visibleTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SCHEMA_TEMPLATES.filter((tpl) => {
      if (templateCategory !== 'all' && tpl.category !== templateCategory) return false;
      if (!q) return true;
      const preview = getTemplatePreviewSchema(tpl.id);
      return (
        tpl.nameVi.toLowerCase().includes(q) ||
        tpl.nameEn.toLowerCase().includes(q) ||
        tpl.descVi.toLowerCase().includes(q) ||
        tpl.descEn.toLowerCase().includes(q) ||
        getTemplateCategoryLabel(tpl.category, lang).toLowerCase().includes(q) ||
        preview.tables.some((tb) => tb.name.toLowerCase().includes(q))
      );
    });
  }, [lang, search, templateCategory]);

  const activeCount = projects.filter((p) => !p.trashed).length;
  const localDraftsCount = projects.filter((p) => !p.trashed && p.storageMode === 'local').length;
  const cloudCount = projects.filter((p) => !p.trashed && p.storageMode === 'cloud').length;
  const starredCount = projects.filter((p) => !p.trashed && p.starred).length;
  const trashCount = projects.filter((p) => p.trashed).length;

  const navItems: { id: DashboardNav; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'recents', label: t('dashboard.nav.recents'), icon: <Clock className="h-4 w-4" />, count: activeCount },
    { id: 'templates', label: t('dashboard.nav.templates'), icon: <LayoutTemplate className="h-4 w-4" />, count: SCHEMA_TEMPLATES.length + DIAGRAM_TEMPLATES.length },
    { id: 'drafts', label: t('dashboard.nav.drafts'), icon: <FolderOpen className="h-4 w-4" />, count: localDraftsCount },
    { id: 'shared', label: t('dashboard.nav.shared'), icon: <Cloud className="h-4 w-4" />, count: cloudCount },
    { id: 'starred', label: t('dashboard.nav.starred'), icon: <Star className="h-4 w-4" />, count: starredCount },
    { id: 'trash', label: t('dashboard.nav.trash'), icon: <Trash2 className="h-4 w-4" />, count: trashCount },
  ];

  return (
    <div className="flex h-[100dvh] w-screen overflow-hidden bg-[var(--tl-bg)] text-[var(--tl-text)]">
      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-[82vw] max-w-[290px] flex-col border-r border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] shadow-2xl select-none">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--tl-border)] px-3.5 py-3">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  goToLanding();
                }}
                title={lang === 'vi' ? 'Về trang giới thiệu' : 'View Landing Page'}
                className="flex items-center gap-2 shrink-0 rounded-lg px-1 py-0.5 hover:bg-[var(--tl-bg-hover)] transition-colors cursor-pointer"
              >
                <BrandLogo size={24} />
                <span className="text-sm font-semibold tracking-[-0.02em]">TupleLoom</span>
              </button>
              <Button variant="ghost" size="icon" onClick={() => setMobileNavOpen(false)} aria-label="Close menu">
                <X className="h-4 w-4" />
              </Button>
            </div>

            <nav className="flex-1 overflow-y-auto px-2 py-2.5 space-y-0.5">
              {navItems.map((item) => {
                const active = nav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setNav(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={cn(
                      'tl-pressable flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-xs font-medium cursor-pointer',
                      active
                        ? 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                        : 'text-[var(--tl-text-muted)] hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)]',
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {item.count !== undefined && item.count > 0 && (
                      <span className="font-mono text-[10px] tabular-nums opacity-80">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-[var(--tl-border)] p-3 space-y-2.5">
              {user ? (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-[11px] space-y-1">
                  <div className="flex items-center gap-1.5 font-medium text-emerald-400">
                    <Cloud className={cn('h-3.5 w-3.5 shrink-0', syncing && 'animate-pulse')} />
                    <span>{syncing ? t('auth.syncingCloud') : t('auth.cloudActiveTitle')}</span>
                  </div>
                  <p className="text-[var(--tl-text-muted)] leading-relaxed truncate">{user.email}</p>
                </div>
              ) : (
                <div className="rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-2.5 text-[11px] space-y-1.5">
                  <div className="font-medium text-[var(--tl-text)]">{t('dashboard.localCardTitle')}</div>
                  <p className="text-[var(--tl-text-muted)] leading-relaxed">
                    {t('dashboard.localCardDesc')}
                  </p>
                  <Button
                    variant="primary"
                    size="xs"
                    className="w-full justify-center"
                    onClick={() => {
                      setMobileNavOpen(false);
                      openModal('auth');
                    }}
                  >
                    {t('dashboard.syncCloudCta')}
                  </Button>
                </div>
              )}

              <div className="flex items-center justify-between">
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    const next = lang === 'vi' ? 'en' : 'vi';
                    updateGeneral({ language: next });
                    void i18n.changeLanguage(next);
                  }}
                  className="font-mono text-[11px]"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>{lang.toUpperCase()}</span>
                </Button>

                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    title={t('header.toggleTheme')}
                    onClick={() => updateGeneral({ theme: isLightEffective ? 'dark' : 'light' })}
                  >
                    {isLightEffective ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title={t('header.settings')}
                    onClick={() => {
                      setMobileNavOpen(false);
                      setSettingsTab('general');
                      openModal('settings');
                    }}
                  >
                    <Settings className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Left Navigation Rail */}
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] select-none">
        {/* Brand + User / Guest Account */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--tl-border)] px-3.5 py-3">
          <button
            type="button"
            onClick={goToLanding}
            title={lang === 'vi' ? 'Về trang giới thiệu (/)' : 'View Landing Page (/)'}
            className="flex items-center gap-2 shrink-0 rounded-lg px-1 py-0.5 hover:bg-[var(--tl-bg-hover)] transition-colors cursor-pointer"
          >
            <BrandLogo size={24} />
            <span className="text-sm font-semibold tracking-[-0.02em]">TupleLoom</span>
          </button>
          {user ? (
            <button
              type="button"
              onClick={() => {
                setSettingsTab('account');
                openModal('settings');
              }}
              className="tl-pressable flex items-center gap-1.5 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-2 py-1 text-[11px] font-medium hover:border-[var(--tl-accent)] cursor-pointer min-w-0"
              title={user.email}
            >
              <UserAvatar displayName={user.displayName} avatarUrl={user.avatarUrl} size="sm" />
              <span className="truncate max-w-[78px]">{user.displayName}</span>
            </button>
          ) : (
            <Button variant="ghost" size="xs" onClick={() => openModal('auth')}>
              <UserCircle2 className="h-4 w-4 text-[var(--tl-accent-text)]" />
              <span>{t('header.signIn')}</span>
            </Button>
          )}
        </div>

        {/* Search */}
        <div className="p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tl-text-subtle)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('dashboard.searchPlaceholder')}
              className="w-full rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg)] py-1.5 pl-8 pr-2.5 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
            />
          </div>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 overflow-y-auto px-2 space-y-0.5">
          {navItems.map((item) => {
            const active = nav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setNav(item.id)}
                className={cn(
                  'tl-pressable flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium cursor-pointer',
                  active
                    ? 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                    : 'text-[var(--tl-text-muted)] hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)]',
                )}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && item.count > 0 && (
                  <span className="font-mono text-[10px] tabular-nums opacity-80">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Storage Card + Theme/Lang/Settings */}
        <div className="border-t border-[var(--tl-border)] p-3 space-y-2.5">
          {user ? (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-[11px] space-y-1">
              <div className="flex items-center gap-1.5 font-medium text-emerald-400">
                <Cloud className={cn('h-3.5 w-3.5 shrink-0', syncing && 'animate-pulse')} />
                <span>{syncing ? t('auth.syncingCloud') : t('auth.cloudActiveTitle')}</span>
              </div>
              <p className="text-[var(--tl-text-muted)] leading-relaxed truncate">{user.email}</p>
              <p className="text-[10px] text-emerald-400/80 leading-snug">
                {t('auth.autoSyncActive')}
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-2.5 text-[11px] space-y-1.5">
              <div className="font-medium text-[var(--tl-text)]">{t('dashboard.localCardTitle')}</div>
              <p className="text-[var(--tl-text-muted)] leading-relaxed">
                {t('dashboard.localCardDesc')}
              </p>
              <Button
                variant="primary"
                size="xs"
                className="w-full justify-center"
                onClick={() => openModal('auth')}
              >
                {t('dashboard.syncCloudCta')}
              </Button>
            </div>
          )}

          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                const next = lang === 'vi' ? 'en' : 'vi';
                updateGeneral({ language: next });
                void i18n.changeLanguage(next);
              }}
              className="font-mono text-[11px]"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{lang.toUpperCase()}</span>
            </Button>

            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                title={t('header.toggleTheme')}
                onClick={() => updateGeneral({ theme: isLightEffective ? 'dark' : 'light' })}
              >
                {isLightEffective ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title={t('header.settings')}
                onClick={() => {
                  setSettingsTab('general');
                  openModal('settings');
                }}
              >
                <Settings className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Main Dashboard Canvas */}
      <main className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Mobile Brand + Account Header */}
        <div className="flex md:hidden items-center justify-between gap-2 border-b border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-3 py-2.5 select-none">
          <div className="flex items-center gap-2 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <BrandLogo size={22} />
            <span className="text-sm font-semibold tracking-[-0.02em] truncate">TupleLoom</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setSettingsTab('account');
                  openModal('settings');
                }}
                className="tl-pressable flex items-center gap-1.5 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-2 py-1 text-[11px] font-medium cursor-pointer"
                title={user.email}
              >
                <UserAvatar displayName={user.displayName} avatarUrl={user.avatarUrl} size="xs" />
                <span className="max-w-[72px] truncate">{user.displayName}</span>
              </button>
            ) : (
              <Button variant="primary" size="xs" onClick={() => openModal('auth')}>
                <UserCircle2 className="h-3.5 w-3.5" />
                <span>{t('header.signIn')}</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              title={t('header.settings')}
              onClick={() => {
                setSettingsTab('general');
                openModal('settings');
              }}
            >
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Mobile Quick Navigation Pills + Search */}
        <div className="flex md:hidden flex-col gap-2 border-b border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-3 py-2 select-none">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {navItems.map((item) => {
              const active = nav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNav(item.id)}
                  className={cn(
                    'tl-pressable inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer',
                    active
                      ? 'border-[var(--tl-accent)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                      : 'border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] text-[var(--tl-text-muted)]',
                  )}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.count !== undefined && item.count > 0 && (
                    <span className="font-mono text-[10px] tabular-nums opacity-80">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tl-text-subtle)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('dashboard.searchPlaceholder')}
              className="w-full rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg)] py-1.5 pl-8 pr-2.5 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
            />
          </div>
        </div>

        {/* Top Unified Create Bar */}
        <header className="flex items-center justify-between gap-2 sm:gap-3 border-b border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-3.5 py-2.5 sm:px-6 sm:py-3 select-none">
          <h1 className="text-sm font-semibold tracking-[-0.02em]">
            {navItems.find((i) => i.id === nav)?.label}
          </h1>

          <div className="relative" ref={createMenuRef}>
            <Button
              variant="primary"
              size="md"
              onClick={() => setCreateMenuOpen((o) => !o)}
              className="font-semibold shadow-sm"
            >
              <Plus className="h-4 w-4" />
              <span>{t('dashboard.newProjectBtn')}</span>
              <ChevronDown
                className={cn('h-3.5 w-3.5 opacity-80 transition-transform', createMenuOpen && 'rotate-180')}
              />
            </Button>

            {createMenuOpen && (
              <div className="absolute right-0 top-full z-40 mt-2 w-[290px] sm:w-[320px] rounded-xl border border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] p-2 shadow-2xl space-y-1.5">
                <button
                  type="button"
                  onClick={() => handleQuickCreate(settings.engine.defaultEngine)}
                  className="tl-pressable flex w-full items-start gap-3 rounded-lg border border-transparent p-2.5 text-left hover:border-[var(--tl-border-strong)] hover:bg-[var(--tl-bg-hover)] cursor-pointer transition-colors"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400">
                    <Database className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--tl-text)]">
                      {t('dashboard.createMenu.databaseTitle', { defaultValue: 'Database & SQL Studio' })}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-[var(--tl-text-muted)]">
                      {t('dashboard.createMenu.databaseDesc', {
                        defaultValue: 'Thiết kế ERD, chạy PostgreSQL / SQLite / DuckDB & quản lý dữ liệu',
                      })}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleCreateDiagram}
                  className="tl-pressable flex w-full items-start gap-3 rounded-lg border border-transparent p-2.5 text-left hover:border-[var(--tl-border-strong)] hover:bg-[var(--tl-bg-hover)] cursor-pointer transition-colors"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-400">
                    <Shapes className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--tl-text)]">
                      {t('dashboard.createMenu.diagramTitle', { defaultValue: 'Diagram Studio' })}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-[var(--tl-text-muted)]">
                      {t('dashboard.createMenu.diagramDesc', {
                        defaultValue: 'Vẽ Flowchart, UML (Class, Use Case, Activity, Sequence), Kiến trúc, Mermaid & PlantUML',
                      })}
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Scrollable Dashboard Content */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4 sm:space-y-6">
          {/* Quick Schema Prompt Bar */}
          {nav === 'recents' && settings.general.showWelcomeTips && (
            <form
              onSubmit={handlePromptCreate}
              className="rounded-2xl border border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] p-3.5 sm:p-5 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold tracking-[-0.02em]">
                <Sparkles className="h-4 w-4 text-[var(--tl-accent-text)]" />
                <span>{t('dashboard.promptTitle')}</span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  placeholder={t('dashboard.promptPlaceholder')}
                  className="flex-1 rounded-xl border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-3.5 py-2.5 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
                />
                <Button type="submit" variant="primary" size="md" disabled={!promptText.trim()}>
                  <span>{t('dashboard.promptCta')}</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          )}

          {/* Templates Gallery View */}
          {nav === 'templates' ? (
            <div className="space-y-6">
              {/* Curated Visual Diagram Templates */}
              {templateCategory === 'all' && !search.trim() && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--tl-text)]">
                    <Shapes className="h-4 w-4 text-violet-400" />
                    <span>
                      {lang === 'vi'
                        ? `Mẫu Sơ đồ Diagram (${DIAGRAM_TEMPLATES.length})`
                        : `Visual Diagram Templates (${DIAGRAM_TEMPLATES.length})`}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                    {DIAGRAM_TEMPLATES.map((tpl) => {
                      const pages = tpl.buildPages();
                      const previewSchema = {
                        id: tpl.id,
                        name: tpl.nameEn,
                        projectType: 'diagram' as const,
                        engine: 'postgresql' as const,
                        tables: [],
                        relations: [],
                        groups: [],
                        notes: [],
                        diagram: { activePageId: pages[0]!.id, pages },
                        updatedAt: '',
                      };
                      return (
                        <div
                          key={tpl.id}
                          className="tl-card-interactive flex flex-col overflow-hidden rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] hover:border-violet-400"
                        >
                          <div className="relative h-32 border-b border-[var(--tl-border)] bg-[var(--tl-bg)] tl-canvas-dots p-2">
                            <MiniDiagramPreview schema={previewSchema} />
                            <span className="absolute right-2 top-2 rounded-md border border-violet-500/30 bg-violet-500/15 px-1.5 py-0.5 font-mono text-[10px] text-violet-300">
                              {tpl.badge}
                            </span>
                          </div>
                          <div className="flex flex-1 flex-col p-3.5 space-y-2">
                            <span className="text-xs font-semibold leading-snug">
                              {lang === 'vi' ? tpl.nameVi : tpl.nameEn}
                            </span>
                            <p className="flex-1 text-[11px] text-[var(--tl-text-muted)] leading-relaxed">
                              {lang === 'vi' ? tpl.descVi : tpl.descEn}
                            </p>
                            <Button
                              variant="secondary"
                              size="sm"
                              className="w-full justify-center mt-1"
                              onClick={() => handleUseDiagramTemplate(tpl.id)}
                            >
                              <Shapes className="h-3.5 w-3.5 text-violet-400" />
                              <span>{t('dashboard.useTemplate')}</span>
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Category Filter Pills (Database Templates) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTemplateCategory('all')}
                  className={cn(
                    'tl-pressable rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors',
                    templateCategory === 'all'
                      ? 'border-[var(--tl-accent)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                      : 'border-[var(--tl-border)] bg-[var(--tl-bg-panel)] text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
                  )}
                >
                  {t('dashboard.filterAll')} ({SCHEMA_TEMPLATES.length})
                </button>
                {TEMPLATE_CATEGORIES.map((cat) => {
                  const count = SCHEMA_TEMPLATES.filter((tpl) => tpl.category === cat.id).length;
                  if (count === 0) return null;
                  const active = templateCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setTemplateCategory(cat.id)}
                      className={cn(
                        'tl-pressable rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors',
                        active
                          ? 'border-[var(--tl-accent)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                          : 'border-[var(--tl-border)] bg-[var(--tl-bg-panel)] text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
                      )}
                    >
                      {lang === 'vi' ? cat.labelVi : cat.labelEn} ({count})
                    </button>
                  );
                })}
              </div>

              {visibleTemplates.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] py-16 text-center space-y-2">
                  <LayoutTemplate className="h-8 w-8 text-[var(--tl-text-subtle)]" />
                  <p className="text-xs text-[var(--tl-text-muted)]">{t('resultGrid.noMatches')}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                  {visibleTemplates.map((tpl) => {
                    const previewSchema = getTemplatePreviewSchema(tpl.id);
                    return (
                      <div
                        key={tpl.id}
                        className="tl-card-interactive flex flex-col overflow-hidden rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] hover:border-[var(--tl-accent)]"
                      >
                        <div className="relative h-36 border-b border-[var(--tl-border)] bg-[var(--tl-bg)] tl-canvas-dots p-2">
                          <MiniErdPreview schema={previewSchema} />
                          <span className="absolute right-2 top-2 rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)]/90 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--tl-text-muted)]">
                            {previewSchema.tables.length}T · {previewSchema.relations.length}FK
                          </span>
                        </div>
                        <div className="flex flex-1 flex-col p-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold leading-snug">
                              {lang === 'vi' ? tpl.nameVi : tpl.nameEn}
                            </span>
                            <span className="shrink-0 rounded bg-[var(--tl-bg-panel)] border border-[var(--tl-border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--tl-text-muted)]">
                              {getTemplateCategoryLabel(tpl.category, lang)}
                            </span>
                          </div>
                          <p className="flex-1 text-[11px] text-[var(--tl-text-muted)] leading-relaxed">
                            {lang === 'vi' ? tpl.descVi : tpl.descEn}
                          </p>
                          <Button
                            variant="secondary"
                            size="sm"
                            className="w-full justify-center mt-1"
                            onClick={() => handleTemplateUse(tpl.id)}
                          >
                            <FileCode2 className="h-3.5 w-3.5" />
                            <span>{t('dashboard.useTemplate')}</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : nav === 'shared' && !user ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] py-16 px-6 text-center space-y-3">
              <Cloud className="h-8 w-8 text-[var(--tl-accent-text)]" />
              <h2 className="text-sm font-semibold">{t('dashboard.sharedEmptyTitle')}</h2>
              <p className="max-w-md text-xs text-[var(--tl-text-muted)] leading-relaxed">
                {t('dashboard.sharedEmptyDesc')}
              </p>
              <Button variant="primary" size="sm" onClick={() => openModal('auth')}>
                {t('header.signIn')}
              </Button>
            </div>
          ) : (
            <>
              {/* Filter Bar + Grid/List Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-0.5">
                  {(['all', 'database', 'diagram'] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setTypeFilter(kind)}
                      className={cn(
                        'tl-pressable rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer',
                        typeFilter === kind
                          ? 'bg-[var(--tl-bg-active)] text-[var(--tl-text)]'
                          : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
                      )}
                    >
                      {kind === 'all'
                        ? t('dashboard.filterAll')
                        : kind === 'database'
                          ? 'Database & SQL'
                          : 'Diagram'}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={cn(
                      'rounded-[6px] p-1.5 cursor-pointer',
                      viewMode === 'grid'
                        ? 'bg-[var(--tl-bg-active)] text-[var(--tl-text)]'
                        : 'text-[var(--tl-text-muted)]',
                    )}
                    title="Grid view"
                  >
                    <Grid2x2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={cn(
                      'rounded-[6px] p-1.5 cursor-pointer',
                      viewMode === 'list'
                        ? 'bg-[var(--tl-bg-active)] text-[var(--tl-text)]'
                        : 'text-[var(--tl-text-muted)]',
                    )}
                    title="List view"
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Empty State */}
              {visibleProjects.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] py-12 sm:py-16 px-4 text-center space-y-3">
                  <Database className="h-8 w-8 text-[var(--tl-text-subtle)]" />
                  <p className="text-xs text-[var(--tl-text-muted)]">{t('dashboard.emptyList')}</p>
                  {nav !== 'trash' && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleQuickCreate(settings.engine.defaultEngine)}
                      >
                        <Database className="h-3.5 w-3.5" />
                        <span>Database &amp; SQL</span>
                      </Button>
                      <Button variant="secondary" size="sm" onClick={handleCreateDiagram}>
                        <Shapes className="h-3.5 w-3.5 text-violet-400" />
                        <span>Diagram</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setNav('templates')}
                      >
                        <LayoutTemplate className="h-3.5 w-3.5" />
                        <span>
                          {t('dashboard.nav.templates')} ({SCHEMA_TEMPLATES.length})
                        </span>
                      </Button>
                    </div>
                  )}
                </div>
              ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {visibleProjects.map((project) => {
                    const isOwner = !project.role || project.role === 'owner';
                    const canRename = isOwner || project.role === 'editor';
                    const commitInlineRename = () => {
                      const trimmed = renameDraft.trim();
                      setRenamingId(null);
                      if (!trimmed || trimmed === project.schema.name) return;
                      const finalName = renameProject(project.id, trimmed);
                      pushToast(t('dashboard.projectRenamed', { name: finalName }), 'success');
                    };
                    return (
                    <div
                      key={project.id}
                      onClick={() => {
                        if (renamingId === project.id) return;
                        if (!project.trashed) enterProject(project);
                      }}
                      className={cn(
                        'tl-card-interactive group flex flex-col overflow-hidden rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)]',
                        !project.trashed && 'cursor-pointer hover:border-[var(--tl-accent)]',
                      )}
                    >
                      {/* Live Thumbnail (ERD or Diagram) */}
                      <div className="relative h-40 border-b border-[var(--tl-border)] bg-[var(--tl-bg)] tl-canvas-dots p-2">
                        {project.schema.projectType === 'diagram' ? (
                          <MiniDiagramPreview schema={project.schema} />
                        ) : (
                          <MiniErdPreview schema={project.schema} />
                        )}
                        <span
                          className={cn(
                            'absolute left-2.5 top-2.5 rounded-md border px-2 py-0.5 font-mono text-[10px] uppercase',
                            project.schema.projectType === 'diagram'
                              ? 'border-violet-500/30 bg-violet-500/15 text-violet-300'
                              : 'border-[var(--tl-border)] bg-[var(--tl-bg-elevated)]/90 text-[var(--tl-text-muted)]',
                          )}
                        >
                          {project.schema.projectType === 'diagram' ? 'diagram' : project.schema.engine}
                        </span>
                        <span
                          className={cn(
                            'absolute right-2.5 top-2.5 rounded-md px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase',
                            project.storageMode === 'cloud'
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
                          )}
                        >
                          {project.storageMode === 'cloud' ? 'Cloud' : 'Local'}
                        </span>
                      </div>

                      {/* Card Footer */}
                      <div className="flex items-start justify-between gap-2 p-3.5">
                        <div className="min-w-0 flex-1 space-y-1">
                          {renamingId === project.id ? (
                            <form
                              onClick={(e) => e.stopPropagation()}
                              onSubmit={(e) => {
                                e.preventDefault();
                                commitInlineRename();
                              }}
                            >
                              <input
                                type="text"
                                autoFocus
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onBlur={commitInlineRename}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') setRenamingId(null);
                                }}
                                className="w-full rounded border border-[var(--tl-accent)] bg-[var(--tl-bg)] px-1.5 py-0.5 text-xs font-semibold focus:outline-none"
                              />
                            </form>
                          ) : (
                            <div className="truncate text-xs font-semibold">
                              {project.schema.name}
                            </div>
                          )}
                          <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums text-[var(--tl-text-subtle)]">
                            <span>
                              {project.schema.projectType === 'diagram'
                                ? `${project.schema.diagram?.pages.reduce((acc, p) => acc + p.nodes.length, 0) ?? 0} nodes · ${project.schema.diagram?.pages.length ?? 1}p`
                                : `${project.schema.tables.length}T · ${project.schema.relations.length}FK`}
                            </span>
                            <span>·</span>
                            <span>{formatSmartDate(project.updatedAt, lang)}</span>
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-0.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {project.trashed ? (
                            isOwner && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() => {
                                    restoreFromTrash(project.id);
                                    pushToast(
                                      `${t('dashboard.restore')}: "${project.schema.name}"`,
                                      'success',
                                    );
                                  }}
                                  title={t('dashboard.restore')}
                                >
                                  <RotateCcw className="h-3.5 w-3.5 text-emerald-400" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() =>
                                    setConfirmDelete({ project, permanent: true })
                                  }
                                  title={t('dashboard.deleteForever')}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                                </Button>
                              </>
                            )
                          ) : (
                            <>
                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={() => toggleStar(project.id)}
                                  className="rounded p-1 hover:bg-[var(--tl-bg-hover)] cursor-pointer"
                                  title={t('dashboard.nav.starred')}
                                >
                                  <Star
                                    className={cn(
                                      'h-3.5 w-3.5',
                                      project.starred
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-[var(--tl-text-subtle)]',
                                    )}
                                  />
                                </button>
                              )}
                              {canRename && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRenameDraft(project.schema.name);
                                    setRenamingId(project.id);
                                  }}
                                  className="rounded p-1 text-[var(--tl-text-subtle)] hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)] cursor-pointer"
                                  title={t('dashboard.rename')}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  const dup = duplicateProject(project.id);
                                  if (dup) {
                                    pushToast(
                                      t('dashboard.projectCreated', { name: dup.schema.name }),
                                      'success',
                                    );
                                  }
                                }}
                                className="rounded p-1 text-[var(--tl-text-subtle)] hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)] cursor-pointer"
                                title={t('dashboard.duplicate')}
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDelete({ project, permanent: false })
                                  }
                                  className="rounded p-1 text-[var(--tl-text-subtle)] hover:bg-[var(--tl-bg-hover)] hover:text-rose-400 cursor-pointer"
                                  title={t('dashboard.moveToTrash')}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
              ) : (
                <div className="divide-y divide-[var(--tl-border)] rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] overflow-hidden">
                  {visibleProjects.map((project) => {
                    const isOwner = !project.role || project.role === 'owner';
                    return (
                    <div
                      key={project.id}
                      onClick={() => {
                        if (!project.trashed) enterProject(project);
                      }}
                      className={cn(
                        'flex items-center justify-between gap-4 px-4 py-3 text-xs',
                        !project.trashed && 'cursor-pointer hover:bg-[var(--tl-bg-hover)]',
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {project.schema.projectType === 'diagram' ? (
                          <Shapes className="h-4 w-4 shrink-0 text-violet-400" />
                        ) : (
                          <Database className="h-4 w-4 shrink-0 text-[var(--tl-accent-text)]" />
                        )}
                        <span className="font-semibold truncate">{project.schema.name}</span>
                        <span
                          className={cn(
                            'rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase',
                            project.schema.projectType === 'diagram'
                              ? 'border-violet-500/30 bg-violet-500/15 text-violet-400'
                              : 'bg-[var(--tl-bg-panel)] border-[var(--tl-border)] text-[var(--tl-text-muted)]',
                          )}
                        >
                          {project.schema.projectType === 'diagram' ? 'diagram' : project.schema.engine}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="hidden sm:flex items-center gap-3 font-mono text-[11px] tabular-nums text-[var(--tl-text-subtle)]">
                          <span>
                            {project.schema.projectType === 'diagram'
                              ? `${project.schema.diagram?.pages.reduce((acc, p) => acc + p.nodes.length, 0) ?? 0} nodes · ${project.schema.diagram?.pages.length ?? 1}p`
                              : `${project.schema.tables.length}T · ${project.schema.relations.length}FK`}
                          </span>
                          <span>{formatSmartDate(project.updatedAt, lang)}</span>
                        </div>
                        <div
                          className="flex items-center gap-0.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {project.trashed ? (
                            isOwner && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() => {
                                    restoreFromTrash(project.id);
                                    pushToast(
                                      `${t('dashboard.restore')}: "${project.schema.name}"`,
                                      'success',
                                    );
                                  }}
                                  title={t('dashboard.restore')}
                                >
                                  <RotateCcw className="h-3.5 w-3.5 text-emerald-400" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() =>
                                    setConfirmDelete({ project, permanent: true })
                                  }
                                  title={t('dashboard.deleteForever')}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                                </Button>
                              </>
                            )
                          ) : (
                            <>
                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={() => toggleStar(project.id)}
                                  className="rounded p-1 hover:bg-[var(--tl-bg-hover)] cursor-pointer"
                                  title={t('dashboard.nav.starred')}
                                >
                                  <Star
                                    className={cn(
                                      'h-3.5 w-3.5',
                                      project.starred
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-[var(--tl-text-subtle)]',
                                    )}
                                  />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  const dup = duplicateProject(project.id);
                                  if (dup) {
                                    pushToast(
                                      t('dashboard.projectCreated', { name: dup.schema.name }),
                                      'success',
                                    );
                                  }
                                }}
                                className="rounded p-1 text-[var(--tl-text-subtle)] hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)] cursor-pointer"
                                title={t('dashboard.duplicate')}
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                              {isOwner && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDelete({ project, permanent: false })
                                  }
                                  className="rounded p-1 text-[var(--tl-text-subtle)] hover:bg-[var(--tl-bg-hover)] hover:text-rose-400 cursor-pointer"
                                  title={t('dashboard.moveToTrash')}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Delete / Move to Trash Confirmation Modal */}
      <Modal
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        title={
          confirmDelete?.permanent
            ? t('dashboard.confirmDeleteForeverTitle')
            : t('dashboard.confirmTrashTitle')
        }
        maxWidthClass="max-w-md"
      >
        <div className="p-5 space-y-4">
          <div className="flex items-start gap-3 text-xs text-[var(--tl-text-muted)] leading-relaxed">
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
            <p>
              {confirmDelete?.permanent
                ? t('dashboard.confirmDeleteForeverDesc', {
                    name: confirmDelete.project.schema.name,
                  })
                : t('dashboard.confirmTrashDesc', {
                    name: confirmDelete?.project.schema.name ?? '',
                  })}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(null)}>
              {t('seeder.cancel')}
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (!confirmDelete) return;
                if (confirmDelete.permanent) {
                  deleteForever(confirmDelete.project.id);
                  pushToast(
                    t('dashboard.deletedForeverToast', {
                      name: confirmDelete.project.schema.name,
                    }),
                    'info',
                  );
                } else {
                  moveToTrash(confirmDelete.project.id);
                  pushToast(
                    t('dashboard.movedToTrashToast', {
                      name: confirmDelete.project.schema.name,
                    }),
                    'info',
                  );
                }
                setConfirmDelete(null);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>
                {confirmDelete?.permanent
                  ? t('dashboard.deleteForever')
                  : t('dashboard.moveToTrash')}
              </span>
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
