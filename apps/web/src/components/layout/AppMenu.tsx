import type { EngineType } from '@tupleloom/shared';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Command,
  Database,
  Download,
  Eye,
  FileCode2,
  FolderPlus,
  Frame,
  History,
  Keyboard,
  LayoutGrid,
  MessageSquare,
  Moon,
  PanelBottom,
  PanelLeft,
  Pencil,
  Plus,
  Redo2,
  RefreshCw,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Sun,
  Table2,
  Terminal,
  Undo2,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useStore } from 'zustand';
import { computeAutoLayout } from '@/core/layout/autoLayout';
import { convertErdToClassDiagram } from '@/features/diagram/codeToShapes';
import { useAuthStore } from '@/stores/useAuthStore';
import { useCollabStore } from '@/stores/useCollabStore';
import { useEngineStore } from '@/stores/useEngineStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';
import { cn } from '@/utils/cn';
import { BrandLogo } from './BrandLogo';

interface AppMenuProps {
  onStartRename: () => void;
  onGoHome: () => void;
  onToggleTheme: () => void;
  isLightEffective: boolean;
}

type SubmenuId = 'file' | 'edit' | 'view' | 'object' | 'database';

interface MenuItemDef {
  id: string;
  label: string;
  shortcut?: string;
  icon?: ReactNode;
  checked?: boolean;
  disabled?: boolean;
  dividerAfter?: boolean;
  onSelect: () => void;
}

export function AppMenu({
  onStartRename,
  onGoHome,
  onToggleTheme,
  isLightEffective,
}: AppMenuProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.language === 'vi';

  const [open, setOpen] = useState(false);
  const [activeSubmenu, setActiveSubmenu] = useState<SubmenuId | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const schema = useSchemaStore((s) => s.schema);
  const setEngine = useSchemaStore((s) => s.setEngine);
  const addTable = useSchemaStore((s) => s.addTable);
  const addGroup = useSchemaStore((s) => s.addGroup);
  const addNote = useSchemaStore((s) => s.addNote);
  const applyLayoutPositions = useSchemaStore((s) => s.applyLayoutPositions);
  const loadSchema = useSchemaStore((s) => s.loadSchema);
  const pastStates = useStore(useSchemaStore.temporal, (s) => s.pastStates);
  const futureStates = useStore(useSchemaStore.temporal, (s) => s.futureStates);

  const settings = useSettingsStore((s) => s.settings);
  const updateCanvas = useSettingsStore((s) => s.updateCanvas);

  const isSidebarOpen = useUiStore((s) => s.isSidebarOpen);
  const isBottomPanelOpen = useUiStore((s) => s.isBottomPanelOpen);
  const activeMainTab = useUiStore((s) => s.activeMainTab);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const toggleBottomPanel = useUiStore((s) => s.toggleBottomPanel);
  const setMainTab = useUiStore((s) => s.setMainTab);
  const openModal = useUiStore((s) => s.openModal);
  const setSettingsTab = useUiStore((s) => s.setSettingsTab);
  const pushToast = useUiStore((s) => s.pushToast);

  const myRole = useCollabStore((s) => s.myRole);
  const isReadOnly = myRole === 'viewer';
  const toggleCommentsOpen = useCollabStore((s) => s.toggleCommentsOpen);
  const user = useAuthStore((s) => s.user);

  const createBlankProject = useWorkspaceStore((s) => s.createBlankProject);
  const createDiagramProject = useWorkspaceStore((s) => s.createDiagramProject);
  const syncSchema = useEngineStore((s) => s.syncSchema);
  const resetForProjectSwitch = useEngineStore((s) => s.resetForProjectSwitch);

  useEffect(() => {
    if (!open) {
      setActiveSubmenu(null);
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const closeAndRun = (fn: () => void) => {
    setOpen(false);
    setActiveSubmenu(null);
    fn();
  };

  const handleNewProject = (engine: EngineType) => {
    resetForProjectSwitch();
    const project = createBlankProject(engine);
    loadSchema(project.schema);
    useSchemaStore.temporal.getState().clear();
    pushToast(t('dashboard.projectCreated', { name: project.schema.name }), 'success');
  };

  const handleAddTable = () => {
    if (isReadOnly) return;
    const existingNames = new Set(schema.tables.map((tb) => tb.name.toLowerCase()));
    let n = schema.tables.length + 1;
    while (existingNames.has(`table_${n}`)) n++;
    const name = `table_${n}`;
    const id = `tbl_${Date.now().toString(36)}`;
    addTable({
      id,
      name,
      color: '#6366f1',
      position: { x: 140 + (schema.tables.length % 4) * 50, y: 120 + (schema.tables.length % 3) * 50 },
      columns: [
        {
          id: `${id}_id`,
          name: 'id',
          type: 'UUID',
          isPrimaryKey: true,
          isNullable: false,
          isUnique: true,
          isAutoIncrement: false,
        },
        {
          id: `${id}_created_at`,
          name: 'created_at',
          type: 'TIMESTAMP',
          isPrimaryKey: false,
          isNullable: false,
          isUnique: false,
          isAutoIncrement: false,
          defaultValue: 'CURRENT_TIMESTAMP',
        },
      ],
      indexes: [],
    });
    setMainTab('erd');
    pushToast(t('erd.toast.tableAdded', { name }), 'success');
  };

  const handleAddGroup = () => {
    if (isReadOnly) return;
    addGroup({
      id: `grp_${Date.now().toString(36)}`,
      name: isVi ? `Nhóm ${schema.groups.length + 1}` : `Domain ${schema.groups.length + 1}`,
      color: '#6366f1',
      position: { x: 100 + schema.groups.length * 40, y: 80 + schema.groups.length * 40 },
      size: { width: 420, height: 300 },
    });
    setMainTab('erd');
  };

  const handleAddNote = () => {
    if (isReadOnly) return;
    addNote({
      id: `note_${Date.now().toString(36)}`,
      content: isVi ? 'Ghi chú thiết kế...' : 'Design note...',
      color: '#f59e0b',
      position: { x: 160 + schema.notes.length * 36, y: 120 + schema.notes.length * 36 },
      authorName: user?.displayName ?? (isVi ? 'Bạn' : 'You'),
      createdAt: new Date().toISOString(),
    });
    setMainTab('erd');
  };

  const handleAutoLayout = () => {
    if (isReadOnly) return;
    const positions = computeAutoLayout(
      schema.tables,
      schema.relations,
      settings.canvas.autoLayoutDirection,
    );
    applyLayoutPositions(positions);
    setMainTab('erd');
    pushToast(t('erd.toast.autoLayoutDone'), 'info');
  };

  const handleSyncDb = async () => {
    const res = await syncSchema(schema, { dropExisting: true, seedDemo: false });
    if (res.ok) {
      pushToast(t('sqlPlayground.schemaSynced', { engine: schema.engine.toUpperCase() }), 'success');
    } else {
      pushToast(res.error ?? 'Schema sync failed', 'warning');
    }
  };

  const submenus: Record<SubmenuId, { label: string; icon: ReactNode; items: MenuItemDef[] }> = {
    file: {
      label: isVi ? 'Tệp' : 'File',
      icon: <FileCode2 className="h-3.5 w-3.5" />,
      items: [
        {
          id: 'new-pg',
          label: isVi ? 'Dự án PostgreSQL mới' : 'New PostgreSQL Project',
          icon: <FolderPlus className="h-3.5 w-3.5 text-sky-400" />,
          onSelect: () => handleNewProject('postgresql'),
        },
        {
          id: 'new-sqlite',
          label: isVi ? 'Dự án SQLite mới' : 'New SQLite Project',
          icon: <FolderPlus className="h-3.5 w-3.5 text-emerald-400" />,
          onSelect: () => handleNewProject('sqlite'),
        },
        {
          id: 'new-duckdb',
          label: isVi ? 'Dự án DuckDB mới' : 'New DuckDB Project',
          icon: <FolderPlus className="h-3.5 w-3.5 text-amber-400" />,
          onSelect: () => handleNewProject('duckdb'),
        },
        {
          id: 'erd-to-class',
          label: isVi ? 'Tạo Class Diagram từ ERD này' : 'Convert ERD to Class Diagram',
          icon: <LayoutGrid className="h-3.5 w-3.5 text-violet-400" />,
          dividerAfter: true,
          onSelect: () => {
            const graph = convertErdToClassDiagram(schema);
            const project = createDiagramProject(`${schema.name} — Class Diagram`, [
              { id: 'page_1', name: 'Class Diagram', nodes: graph.nodes, edges: graph.edges },
            ]);
            loadSchema(project.schema);
            useSchemaStore.temporal.getState().clear();
            pushToast(
              isVi
                ? `Đã tạo Class Diagram từ ${schema.tables.length} bảng!`
                : `Created Class Diagram from ${schema.tables.length} tables!`,
              'success',
            );
          },
        },
        {
          id: 'import',
          label: isVi ? 'Import SQL / SQLite / CSV…' : 'Import SQL / SQLite / CSV…',
          icon: <Upload className="h-3.5 w-3.5" />,
          disabled: isReadOnly,
          onSelect: () => openModal('import'),
        },
        {
          id: 'export',
          label: isVi ? 'Xuất Schema & Code…' : 'Export Schema & Code…',
          icon: <Download className="h-3.5 w-3.5 text-emerald-400" />,
          onSelect: () => openModal('export'),
        },
        {
          id: 'versions',
          label: t('versions.title'),
          icon: <History className="h-3.5 w-3.5" />,
          dividerAfter: true,
          onSelect: () => openModal('versions'),
        },
        {
          id: 'share',
          label: t('share.title'),
          icon: <Share2 className="h-3.5 w-3.5 text-[var(--tl-accent-text)]" />,
          onSelect: () => openModal('share'),
        },
      ],
    },
    edit: {
      label: isVi ? 'Chỉnh sửa' : 'Edit',
      icon: <Pencil className="h-3.5 w-3.5" />,
      items: [
        {
          id: 'undo',
          label: t('header.undo'),
          shortcut: 'Ctrl+Z',
          icon: <Undo2 className="h-3.5 w-3.5" />,
          disabled: isReadOnly || pastStates.length === 0,
          onSelect: () => {
            useSchemaStore.temporal.getState().undo();
            pushToast(t('toast.undone'), 'info');
          },
        },
        {
          id: 'redo',
          label: t('header.redo'),
          shortcut: 'Ctrl+Shift+Z',
          icon: <Redo2 className="h-3.5 w-3.5" />,
          disabled: isReadOnly || futureStates.length === 0,
          dividerAfter: true,
          onSelect: () => {
            useSchemaStore.temporal.getState().redo();
            pushToast(t('toast.redone'), 'info');
          },
        },
        {
          id: 'rename',
          label: isVi ? 'Đổi tên dự án' : 'Rename Project',
          icon: <Pencil className="h-3.5 w-3.5" />,
          disabled: isReadOnly,
          onSelect: onStartRename,
        },
        {
          id: 'auto-layout',
          label: t('erd.toolbar.autoLayout'),
          icon: <LayoutGrid className="h-3.5 w-3.5" />,
          disabled: isReadOnly,
          onSelect: handleAutoLayout,
        },
      ],
    },
    view: {
      label: isVi ? 'Hiển thị' : 'View',
      icon: <Eye className="h-3.5 w-3.5" />,
      items: [
        {
          id: 'tab-erd',
          label: t('tabs.erd'),
          icon: <LayoutGrid className="h-3.5 w-3.5" />,
          checked: activeMainTab === 'erd',
          onSelect: () => setMainTab('erd'),
        },
        {
          id: 'tab-sql',
          label: t('tabs.sql'),
          icon: <Terminal className="h-3.5 w-3.5" />,
          checked: activeMainTab === 'sql',
          onSelect: () => setMainTab('sql'),
        },
        {
          id: 'tab-data',
          label: t('tabs.data'),
          icon: <Table2 className="h-3.5 w-3.5" />,
          checked: activeMainTab === 'data',
          onSelect: () => setMainTab('data'),
        },
        {
          id: 'tab-linter',
          label: t('tabs.linter'),
          icon: <ShieldCheck className="h-3.5 w-3.5" />,
          checked: activeMainTab === 'linter',
          dividerAfter: true,
          onSelect: () => setMainTab('linter'),
        },
        {
          id: 'toggle-sidebar',
          label: isVi ? 'Thanh bên Schema' : 'Schema Sidebar',
          shortcut: 'Ctrl+B',
          icon: <PanelLeft className="h-3.5 w-3.5" />,
          checked: isSidebarOpen,
          onSelect: toggleSidebar,
        },
        {
          id: 'toggle-bottom',
          label: isVi ? 'Khung Kết quả & Nhật ký' : 'Results & Console Drawer',
          shortcut: 'Ctrl+J',
          icon: <PanelBottom className="h-3.5 w-3.5" />,
          checked: isBottomPanelOpen,
          dividerAfter: true,
          onSelect: toggleBottomPanel,
        },
        {
          id: 'show-types',
          label: t('settings.canvas.showColumnTypes'),
          checked: settings.canvas.showColumnTypes,
          onSelect: () => updateCanvas({ showColumnTypes: !settings.canvas.showColumnTypes }),
        },
        {
          id: 'show-minimap',
          label: t('settings.canvas.showMinimap'),
          checked: settings.canvas.showMinimap,
          onSelect: () => updateCanvas({ showMinimap: !settings.canvas.showMinimap }),
        },
        {
          id: 'snap-grid',
          label: t('settings.canvas.snapToGrid'),
          checked: settings.canvas.snapToGrid,
          dividerAfter: true,
          onSelect: () => updateCanvas({ snapToGrid: !settings.canvas.snapToGrid }),
        },
        {
          id: 'toggle-theme',
          label: isLightEffective
            ? isVi
              ? 'Chuyển sang Giao diện Tối'
              : 'Switch to Dark Mode'
            : isVi
              ? 'Chuyển sang Giao diện Sáng'
              : 'Switch to Light Mode',
          icon: isLightEffective ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />,
          onSelect: onToggleTheme,
        },
      ],
    },
    object: {
      label: isVi ? 'Đối tượng' : 'Object',
      icon: <Plus className="h-3.5 w-3.5" />,
      items: [
        {
          id: 'add-table',
          label: t('erd.toolbar.addTable'),
          icon: <Table2 className="h-3.5 w-3.5 text-[var(--tl-accent-text)]" />,
          disabled: isReadOnly,
          onSelect: handleAddTable,
        },
        {
          id: 'add-frame',
          label: isVi ? 'Thêm nhóm bảng (Frame)' : 'Add Group Frame',
          icon: <Frame className="h-3.5 w-3.5" />,
          disabled: isReadOnly,
          onSelect: handleAddGroup,
        },
        {
          id: 'add-note',
          label: isVi ? 'Thêm ghi chú (Sticky Note)' : 'Add Sticky Note',
          icon: <StickyNote className="h-3.5 w-3.5 text-amber-400" />,
          disabled: isReadOnly,
          dividerAfter: true,
          onSelect: handleAddNote,
        },
        {
          id: 'toggle-comments',
          label: t('comments.title'),
          icon: <MessageSquare className="h-3.5 w-3.5" />,
          onSelect: () => {
            setMainTab('erd');
            toggleCommentsOpen();
          },
        },
      ],
    },
    database: {
      label: isVi ? 'Cơ sở dữ liệu' : 'Database',
      icon: <Database className="h-3.5 w-3.5" />,
      items: [
        {
          id: 'eng-pg',
          label: 'PostgreSQL (PGlite)',
          checked: schema.engine === 'postgresql',
          disabled: isReadOnly,
          onSelect: () => {
            setEngine('postgresql');
            pushToast(t('toast.engineSwitched', { engine: 'PostgreSQL' }), 'info');
          },
        },
        {
          id: 'eng-sqlite',
          label: 'SQLite (WASM)',
          checked: schema.engine === 'sqlite',
          disabled: isReadOnly,
          onSelect: () => {
            setEngine('sqlite');
            pushToast(t('toast.engineSwitched', { engine: 'SQLite' }), 'info');
          },
        },
        {
          id: 'eng-duckdb',
          label: 'DuckDB (OLAP)',
          checked: schema.engine === 'duckdb',
          disabled: isReadOnly,
          dividerAfter: true,
          onSelect: () => {
            setEngine('duckdb');
            pushToast(t('toast.engineSwitched', { engine: 'DuckDB' }), 'info');
          },
        },
        {
          id: 'seeder',
          label: t('seeder.title'),
          icon: <Sparkles className="h-3.5 w-3.5 text-amber-400" />,
          disabled: isReadOnly,
          onSelect: () => openModal('seeder'),
        },
        {
          id: 'sync-db',
          label: t('erd.toolbar.syncDb'),
          icon: <RefreshCw className="h-3.5 w-3.5 text-emerald-400" />,
          disabled: isReadOnly,
          onSelect: () => void handleSyncDb(),
        },
      ],
    },
  };

  const submenuOrder: SubmenuId[] = ['file', 'edit', 'view', 'object', 'database'];

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={isVi ? 'Menu ứng dụng TupleLoom' : 'TupleLoom Application Menu'}
        aria-expanded={open}
        aria-haspopup="menu"
        className={cn(
          'tl-pressable flex items-center gap-1.5 rounded-md px-1.5 py-1 pr-2 border-r border-[var(--tl-border)] cursor-pointer transition-colors',
          open
            ? 'bg-[var(--tl-bg-active)] text-[var(--tl-text)]'
            : 'hover:bg-[var(--tl-bg-hover)] text-[var(--tl-text)]',
        )}
      >
        <BrandLogo size={24} />
        <span className="hidden xl:inline text-sm font-semibold tracking-tight">
          {t('app.name')}
        </span>
        <ChevronDown
          className={cn(
            'h-3 w-3 text-[var(--tl-text-subtle)] transition-transform',
            open && 'rotate-180 text-[var(--tl-text)]',
          )}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full mt-1.5 z-50 w-56 rounded-xl border border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] py-1.5 shadow-[var(--tl-shadow)]"
        >
          {/* Back to Projects Dashboard */}
          <button
            type="button"
            role="menuitem"
            onClick={() => closeAndRun(onGoHome)}
            className="flex w-full items-center gap-2.5 px-3 py-1.5 text-xs font-medium text-[var(--tl-text)] hover:bg-[var(--tl-accent-soft)] hover:text-[var(--tl-accent-text)] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t('dashboard.backToDashboard')}</span>
          </button>

          <div className="my-1 border-t border-[var(--tl-border)]" />

          {/* Nested Standard Application Menus: File, Edit, View, Object, Database */}
          {submenuOrder.map((subId) => {
            const group = submenus[subId];
            const isSubOpen = activeSubmenu === subId;
            return (
              <div
                key={subId}
                className="relative"
                onMouseEnter={() => setActiveSubmenu(subId)}
              >
                <button
                  type="button"
                  role="menuitem"
                  aria-haspopup="menu"
                  aria-expanded={isSubOpen}
                  onClick={() => setActiveSubmenu((cur) => (cur === subId ? null : subId))}
                  className={cn(
                    'flex w-full items-center justify-between px-3 py-1.5 text-xs font-medium cursor-pointer',
                    isSubOpen
                      ? 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                      : 'text-[var(--tl-text)] hover:bg-[var(--tl-bg-hover)]',
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    {group.icon}
                    <span>{group.label}</span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                </button>

                {isSubOpen && (
                  <div
                    role="menu"
                    className="absolute left-full top-0 ml-1 z-50 w-60 rounded-xl border border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] py-1.5 shadow-[var(--tl-shadow)]"
                  >
                    {group.items.map((item) => (
                      <div key={item.id}>
                        <button
                          type="button"
                          role="menuitem"
                          disabled={item.disabled}
                          onClick={() => {
                            if (item.disabled) return;
                            closeAndRun(item.onSelect);
                          }}
                          className={cn(
                            'flex w-full items-center justify-between gap-2 px-3 py-1.5 text-xs text-left',
                            item.disabled
                              ? 'opacity-40 cursor-not-allowed text-[var(--tl-text-muted)]'
                              : 'text-[var(--tl-text)] hover:bg-[var(--tl-accent-soft)] hover:text-[var(--tl-accent-text)] cursor-pointer',
                          )}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                              {item.checked ? (
                                <Check className="h-3.5 w-3.5 text-[var(--tl-accent-text)]" />
                              ) : (
                                item.icon ?? null
                              )}
                            </span>
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.shortcut && (
                            <span className="shrink-0 font-mono text-[10px] text-[var(--tl-text-subtle)]">
                              {item.shortcut}
                            </span>
                          )}
                        </button>
                        {item.dividerAfter && (
                          <div className="my-1 border-t border-[var(--tl-border)]" />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <div className="my-1 border-t border-[var(--tl-border)]" />

          {/* Command Palette, Shortcuts, Preferences */}
          <button
            type="button"
            role="menuitem"
            onClick={() => closeAndRun(() => openModal('command'))}
            className="flex w-full items-center justify-between px-3 py-1.5 text-xs text-[var(--tl-text)] hover:bg-[var(--tl-accent-soft)] hover:text-[var(--tl-accent-text)] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Command className="h-3.5 w-3.5" />
              <span>{t('header.commandPalette')}</span>
            </span>
            <span className="font-mono text-[10px] text-[var(--tl-text-subtle)]">Ctrl+K</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => closeAndRun(() => openModal('shortcuts'))}
            className="flex w-full items-center justify-between px-3 py-1.5 text-xs text-[var(--tl-text)] hover:bg-[var(--tl-accent-soft)] hover:text-[var(--tl-accent-text)] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Keyboard className="h-3.5 w-3.5" />
              <span>{t('statusBar.shortcuts')}</span>
            </span>
            <span className="font-mono text-[10px] text-[var(--tl-text-subtle)]">?</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() =>
              closeAndRun(() => {
                setSettingsTab('general');
                openModal('settings');
              })
            }
            className="flex w-full items-center justify-between px-3 py-1.5 text-xs text-[var(--tl-text)] hover:bg-[var(--tl-accent-soft)] hover:text-[var(--tl-accent-text)] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <Settings className="h-3.5 w-3.5" />
              <span>{t('header.settings')}</span>
            </span>
            <span className="font-mono text-[10px] text-[var(--tl-text-subtle)]">Ctrl+,</span>
          </button>
        </div>
      )}
    </div>
  );
}
