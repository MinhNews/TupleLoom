import {
  Cpu,
  Database,
  Globe,
  Keyboard,
  LayoutGrid,
  Plus,
  Redo2,
  Search,
  Settings,
  Share2,
  ShieldAlert,
  SunMoon,
  Table2,
  TerminalSquare,
  Undo2,
  UserCircle2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Kbd } from '@/components/ui/Kbd';
import { Modal } from '@/components/ui/Modal';
import { useAuthStore } from '@/stores/useAuthStore';
import { useCollabStore } from '@/stores/useCollabStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  icon: ReactNode;
  shortcut?: string;
  run: () => void;
}

export function CommandPalette() {
  const { t, i18n } = useTranslation();
  const activeModal = useUiStore((s) => s.activeModal);
  const closeModal = useUiStore((s) => s.closeModal);
  const openModal = useUiStore((s) => s.openModal);
  const setSettingsTab = useUiStore((s) => s.setSettingsTab);
  const toggleBottomPanel = useUiStore((s) => s.toggleBottomPanel);
  const setMainTab = useUiStore((s) => s.setMainTab);
  const pushToast = useUiStore((s) => s.pushToast);

  const user = useAuthStore((s) => s.user);
  const schema = useSchemaStore((s) => s.schema);
  const isReadOnly = useCollabStore((s) => s.myRole === 'viewer');
  const setEngine = useSchemaStore((s) => s.setEngine);
  const selectTable = useSchemaStore((s) => s.selectTable);
  const addTable = useSchemaStore((s) => s.addTable);

  const settings = useSettingsStore((s) => s.settings);
  const updateGeneral = useSettingsStore((s) => s.updateGeneral);

  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const activeItemRef = useRef<HTMLButtonElement>(null);

  const isOpen = activeModal === 'command';

  useEffect(() => {
    activeItemRef.current?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const commands = useMemo<CommandItem[]>(() => {
    const navGroup = t('commandPalette.groups.navigation');
    const actionGroup = t('commandPalette.groups.actions');
    const engineGroup = t('commandPalette.groups.engine');
    const tableGroup = t('commandPalette.groups.tables');

    const base: CommandItem[] = [
      {
        id: 'go-erd',
        group: navGroup,
        label: t('commandPalette.items.goErd'),
        icon: <LayoutGrid className="h-4 w-4" />,
        run: () => {
          setMainTab('erd');
          closeModal();
        },
      },
      {
        id: 'go-sql',
        group: navGroup,
        label: t('commandPalette.items.goSql'),
        icon: <TerminalSquare className="h-4 w-4" />,
        run: () => {
          setMainTab('sql');
          closeModal();
        },
      },
      {
        id: 'go-data',
        group: navGroup,
        label: t('commandPalette.items.goData'),
        icon: <Database className="h-4 w-4" />,
        run: () => {
          setMainTab('data');
          closeModal();
        },
      },
      {
        id: 'go-linter',
        group: navGroup,
        label: t('commandPalette.items.goLinter'),
        icon: <ShieldAlert className="h-4 w-4" />,
        run: () => {
          setMainTab('linter');
          closeModal();
        },
      },
      {
        id: 'open-settings',
        group: actionGroup,
        label: t('commandPalette.items.openSettings'),
        icon: <Settings className="h-4 w-4" />,
        shortcut: 'Ctrl+,',
        run: () => openModal('settings'),
      },
      {
        id: 'open-shortcuts',
        group: actionGroup,
        label: t('commandPalette.items.openShortcuts'),
        icon: <Keyboard className="h-4 w-4" />,
        shortcut: '?',
        run: () => openModal('shortcuts'),
      },
      {
        id: 'open-share',
        group: actionGroup,
        label: t('commandPalette.items.openShare'),
        icon: <Share2 className="h-4 w-4" />,
        run: () => openModal('share'),
      },
      {
        id: 'open-auth',
        group: actionGroup,
        label: user ? t('settings.tabs.account') : t('commandPalette.items.openAuth'),
        icon: <UserCircle2 className="h-4 w-4" />,
        run: () => {
          if (user) {
            setSettingsTab('account');
            openModal('settings');
          } else {
            openModal('auth');
          }
        },
      },
      {
        id: 'toggle-bottom',
        group: actionGroup,
        label: t('bottomPanel.toggle'),
        icon: <TerminalSquare className="h-4 w-4" />,
        shortcut: 'Ctrl+J',
        run: () => {
          toggleBottomPanel();
          closeModal();
        },
      },
      {
        id: 'toggle-theme',
        group: actionGroup,
        label: t('commandPalette.items.toggleTheme'),
        icon: <SunMoon className="h-4 w-4" />,
        run: () => {
          const isLight =
            settings.general.theme === 'light' ||
            (settings.general.theme === 'system' &&
              typeof window !== 'undefined' &&
              !window.matchMedia('(prefers-color-scheme: dark)').matches);
          updateGeneral({ theme: isLight ? 'dark' : 'light' });
          closeModal();
        },
      },
      {
        id: 'toggle-lang',
        group: actionGroup,
        label: t('commandPalette.items.toggleLang'),
        icon: <Globe className="h-4 w-4" />,
        run: () => {
          const next = settings.general.language === 'vi' ? 'en' : 'vi';
          updateGeneral({ language: next });
          void i18n.changeLanguage(next);
          closeModal();
        },
      },
      ...(!isReadOnly
        ? [
            {
              id: 'add-demo-table',
              group: actionGroup,
              label: t('commandPalette.items.addDemoTable'),
              icon: <Plus className="h-4 w-4" />,
              run: () => {
                const existing = new Set(schema.tables.map((tb) => tb.name.toLowerCase()));
                let n = schema.tables.length + 1;
                while (existing.has(`table_${n}`)) n++;
                const name = `table_${n}`;
                const id = `tbl_${Date.now().toString(36)}`;
                addTable({
                  id,
                  name,
                  color: '#06b6d4',
                  position: { x: 160 + (n % 5) * 48, y: 140 + (n % 4) * 48 },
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
                  ],
                  indexes: [],
                });
                pushToast(t('toast.demoTableAdded', { name }), 'success');
                closeModal();
              },
            },
            {
              id: 'undo',
              group: actionGroup,
              label: t('commandPalette.items.undo'),
              icon: <Undo2 className="h-4 w-4" />,
              shortcut: 'Ctrl+Z',
              run: () => {
                if (useSchemaStore.temporal.getState().pastStates.length > 0) {
                  useSchemaStore.temporal.getState().undo();
                  pushToast(t('toast.undone'), 'info');
                }
                closeModal();
              },
            },
            {
              id: 'redo',
              group: actionGroup,
              label: t('commandPalette.items.redo'),
              icon: <Redo2 className="h-4 w-4" />,
              shortcut: 'Ctrl+Shift+Z',
              run: () => {
                if (useSchemaStore.temporal.getState().futureStates.length > 0) {
                  useSchemaStore.temporal.getState().redo();
                  pushToast(t('toast.redone'), 'info');
                }
                closeModal();
              },
            },
            {
              id: 'engine-pg',
              group: engineGroup,
              label: t('commandPalette.items.switchPg'),
              icon: <Cpu className="h-4 w-4 text-sky-400" />,
              run: () => {
                setEngine('postgresql');
                pushToast(t('toast.engineSwitched', { engine: 'PostgreSQL' }), 'info');
                closeModal();
              },
            },
            {
              id: 'engine-sqlite',
              group: engineGroup,
              label: t('commandPalette.items.switchSqlite'),
              icon: <Cpu className="h-4 w-4 text-emerald-400" />,
              run: () => {
                setEngine('sqlite');
                pushToast(t('toast.engineSwitched', { engine: 'SQLite' }), 'info');
                closeModal();
              },
            },
            {
              id: 'engine-duckdb',
              group: engineGroup,
              label: t('commandPalette.items.switchDuckdb'),
              icon: <Cpu className="h-4 w-4 text-amber-400" />,
              run: () => {
                setEngine('duckdb');
                pushToast(t('toast.engineSwitched', { engine: 'DuckDB' }), 'info');
                closeModal();
              },
            },
          ]
        : []),
    ];

    const tableItems: CommandItem[] = schema.tables.map((tb) => ({
      id: `table-${tb.id}`,
      group: tableGroup,
      label: tb.name,
      icon: <Table2 className="h-4 w-4" style={{ color: tb.color }} />,
      run: () => {
        selectTable(tb.id);
        setMainTab('erd');
        closeModal();
      },
    }));

    return [...base, ...tableItems];
  }, [
    addTable,
    closeModal,
    i18n,
    isReadOnly,
    openModal,
    pushToast,
    schema.tables,
    selectTable,
    setEngine,
    setMainTab,
    setSettingsTab,
    settings.general.language,
    settings.general.theme,
    t,
    toggleBottomPanel,
    updateGeneral,
    user,
  ]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q),
    );
  }, [commands, search]);

  const safeIndex = filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0;

  return (
    <Modal open={isOpen} onClose={closeModal} hideHeader instant maxWidthClass="max-w-xl">
      <div className="flex items-center gap-2.5 border-b border-[var(--tl-border)] px-4 py-3">
        <Search className="h-4 w-4 text-[var(--tl-text-subtle)] shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIndex((prev) =>
                filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length,
              );
            } else if (e.key === 'Enter' && filtered[safeIndex]) {
              e.preventDefault();
              filtered[safeIndex].run();
            }
          }}
          placeholder={t('commandPalette.placeholder')}
          className="flex-1 bg-transparent text-sm text-[var(--tl-text)] placeholder:text-[var(--tl-text-subtle)] focus:outline-none"
        />
        <Kbd>ESC</Kbd>
      </div>

      <div className="max-h-80 overflow-y-auto p-2">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-[var(--tl-text-subtle)]">
            {t('commandPalette.empty')}
          </p>
        ) : (
          filtered.map((item, idx) => {
            const showGroupHeader = idx === 0 || filtered[idx - 1]?.group !== item.group;
            const isActive = idx === safeIndex;
            return (
              <div key={item.id}>
                {showGroupHeader && (
                  <div className="px-2.5 pt-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--tl-text-subtle)]">
                    {item.group}
                  </div>
                )}
                <button
                  ref={isActive ? activeItemRef : undefined}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.run}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-xs transition-colors cursor-pointer',
                    isActive
                      ? 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)] font-medium'
                      : 'text-[var(--tl-text)] hover:bg-[var(--tl-bg-hover)]',
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.shortcut && <Kbd>{item.shortcut}</Kbd>}
                </button>
              </div>
            );
          })
        )}
      </div>
    </Modal>
  );
}
