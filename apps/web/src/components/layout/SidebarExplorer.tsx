import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  GitFork,
  KeyRound,
  Link2,
  Play,
  Plus,
  Search,
  Table2,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { useCollabStore } from '@/stores/useCollabStore';
import { useEngineStore } from '@/stores/useEngineStore';
import { useQueryStore } from '@/stores/useQueryStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';

const SAMPLE_TABLE_NAMES = ['payments', 'reviews', 'coupons', 'shipments', 'audit_logs', 'invoices'];

export function SidebarExplorer() {
  const { t } = useTranslation();
  const schema = useSchemaStore((s) => s.schema);
  const isReadOnly = useCollabStore((s) => s.myRole === 'viewer');
  const selectedTableId = useSchemaStore((s) => s.selectedTableId);
  const selectTable = useSchemaStore((s) => s.selectTable);
  const selectRelation = useSchemaStore((s) => s.selectRelation);
  const addTable = useSchemaStore((s) => s.addTable);

  const savedQueries = useQueryStore((s) => s.savedQueries);
  const activeSavedQueryId = useQueryStore((s) => s.activeSavedQueryId);
  const selectSavedQuery = useQueryStore((s) => s.selectSavedQuery);
  const deleteSavedQuery = useQueryStore((s) => s.deleteSavedQuery);
  const setSql = useQueryStore((s) => s.setSql);

  const bootstrapEngine = useEngineStore((s) => s.bootstrapEngine);
  const runSql = useEngineStore((s) => s.runSql);
  const queryTimeoutMs = useSettingsStore((s) => s.settings.engine.queryTimeoutMs);

  const setMainTab = useUiStore((s) => s.setMainTab);
  const setBottomTab = useUiStore((s) => s.setBottomTab);
  const pushToast = useUiStore((s) => s.pushToast);

  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    tbl_users: true,
    tbl_orders: true,
  });

  const fkColumnIds = useMemo(
    () => new Set(schema.relations.map((rel) => rel.sourceColumnId)),
    [schema.relations],
  );

  const filteredTables = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return schema.tables;
    return schema.tables.filter(
      (table) =>
        table.name.toLowerCase().includes(trimmed) ||
        table.columns.some((col) => col.name.toLowerCase().includes(trimmed)),
    );
  }, [query, schema.tables]);

  const toggleExpand = (tableId: string) => {
    setExpanded((prev) => ({ ...prev, [tableId]: !prev[tableId] }));
  };

  const handleQuickPreviewTable = async (tableName: string, event: React.MouseEvent) => {
    event.stopPropagation();
    const previewSql = `SELECT * FROM "${tableName}" LIMIT 50;`;
    setSql(previewSql);
    setMainTab('sql');
    await bootstrapEngine(schema);
    await runSql(schema.engine, previewSql, queryTimeoutMs);
    setBottomTab('results');
  };

  const handleQuickAddTable = () => {
    const existingNames = new Set(schema.tables.map((tb) => tb.name.toLowerCase()));
    let candidate = SAMPLE_TABLE_NAMES.find((name) => !existingNames.has(name));
    if (!candidate) {
      let n = schema.tables.length + 1;
      while (existingNames.has(`custom_table_${n}`)) n++;
      candidate = `custom_table_${n}`;
    }
    const id = `tbl_${candidate}_${Date.now().toString(36)}`;

    addTable({
      id,
      name: candidate,
      color: '#06b6d4',
      position: { x: 140 + (schema.tables.length % 5) * 45, y: 120 + (schema.tables.length % 4) * 45 },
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
          id: `${id}_created`,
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
    setExpanded((prev) => ({ ...prev, [id]: true }));
    pushToast(t('toast.demoTableAdded', { name: candidate }), 'success');
  };

  return (
    <aside className="flex h-full flex-col bg-[var(--tl-bg-panel)] select-none">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between border-b border-[var(--tl-border)] px-3 py-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tl-text-muted)]">
          {t('sidebar.explorer')}
        </span>
        {!isReadOnly && (
          <Button
            variant="ghost"
            size="xs"
            onClick={handleQuickAddTable}
            title={t('sidebar.addTable')}
            className="h-6 px-1.5 text-[11px]"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {/* Filter Input */}
      <div className="p-2.5 border-b border-[var(--tl-border)]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tl-text-subtle)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('sidebar.searchTables')}
            className="w-full rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] py-1.5 pl-8 pr-2.5 text-xs text-[var(--tl-text)] placeholder:text-[var(--tl-text-subtle)] focus:border-[var(--tl-accent)] focus:outline-none"
          />
        </div>
      </div>

      {/* Tables Tree */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-4">
        <div>
          <div className="flex items-center justify-between px-1.5 pb-1.5 text-[11px] font-medium text-[var(--tl-text-subtle)]">
            <span>{t('sidebar.tables')}</span>
            <span className="font-mono text-[10px] tabular-nums">{filteredTables.length}</span>
          </div>

          {filteredTables.length === 0 ? (
            <p className="px-2 py-3 text-xs text-[var(--tl-text-subtle)]">
              {t('sidebar.noMatches')}
            </p>
          ) : (
            <div className="space-y-0.5">
              {filteredTables.map((table) => {
                const isOpen = query.trim().length > 0 ? true : !!expanded[table.id];
                const isSelected = selectedTableId === table.id;
                return (
                  <div key={table.id}>
                    <div
                      onClick={() => {
                        selectTable(table.id);
                        toggleExpand(table.id);
                      }}
                      className={cn(
                        'group flex items-center gap-1.5 rounded-md px-1.5 py-1.5 text-xs cursor-pointer transition-colors',
                        isSelected
                          ? 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)] font-medium'
                          : 'text-[var(--tl-text)] hover:bg-[var(--tl-bg-hover)]',
                      )}
                    >
                      {isOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
                      )}
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: table.color }}
                      />
                      <Table2 className="h-3.5 w-3.5 shrink-0 opacity-80" />
                      <span className="flex-1 truncate font-mono text-[12px]">{table.name}</span>
                      <button
                        type="button"
                        onClick={(e) => void handleQuickPreviewTable(table.name, e)}
                        title={`SELECT * FROM ${table.name}`}
                        className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-[var(--tl-text-muted)] hover:text-[var(--tl-accent-text)] hover:bg-[var(--tl-bg-active)] cursor-pointer"
                      >
                        <Play className="h-3 w-3 fill-current" />
                      </button>
                      <span
                        title={t('sidebar.columnsCount', { count: table.columns.length })}
                        className="text-[10px] font-mono tabular-nums text-[var(--tl-text-subtle)]"
                      >
                        {t('sidebar.columnsCount', { count: table.columns.length })}
                      </span>
                    </div>

                    {isOpen && (
                      <div className="ml-5 mt-0.5 space-y-0.5 border-l border-[var(--tl-border)] pl-2.5 pb-1">
                        {table.columns.map((col) => {
                          const isFk = fkColumnIds.has(col.id);
                          return (
                            <div
                              key={col.id}
                              className="flex items-center justify-between gap-1.5 rounded px-1.5 py-1 text-[11px] text-[var(--tl-text-muted)] hover:bg-[var(--tl-bg-hover)]"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                {col.isPrimaryKey ? (
                                  <KeyRound className="h-3 w-3 shrink-0 text-amber-400" />
                                ) : isFk ? (
                                  <Link2 className="h-3 w-3 shrink-0 text-cyan-400" />
                                ) : (
                                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--tl-border-strong)] ml-0.5 mr-0.5" />
                                )}
                                <span className="truncate font-mono">{col.name}</span>
                              </div>
                              <span className="shrink-0 font-mono text-[10px] text-[var(--tl-text-subtle)]">
                                {col.type}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Saved Queries Collection */}
        <div>
          <div className="flex items-center justify-between px-1.5 pb-1.5 text-[11px] font-medium text-[var(--tl-text-subtle)]">
            <span>{t('sidebar.savedQueries')}</span>
            <span className="font-mono text-[10px] tabular-nums">{savedQueries.length}</span>
          </div>
          <div className="space-y-0.5">
            {savedQueries.map((sq) => {
              const active = activeSavedQueryId === sq.id;
              return (
                <div
                  key={sq.id}
                  onClick={() => {
                    selectSavedQuery(sq.id);
                    setMainTab('sql');
                  }}
                  className={cn(
                    'group flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] cursor-pointer transition-colors',
                    active
                      ? 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)] font-medium'
                      : 'text-[var(--tl-text-muted)] hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)]',
                  )}
                >
                  <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-80" />
                  <div className="flex-1 min-w-0">
                    <div className="truncate">{sq.name}</div>
                    <div className="text-[10px] text-[var(--tl-text-subtle)] truncate">
                      {sq.folder}
                    </div>
                  </div>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteSavedQuery(sq.id);
                        pushToast(`${t('comments.delete')}: "${sq.name}"`, 'info');
                      }}
                      title={t('comments.delete')}
                      className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 rounded p-0.5 text-[var(--tl-text-subtle)] hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Foreign Keys Summary */}
        <div>
          <div className="flex items-center justify-between px-1.5 pb-1.5 text-[11px] font-medium text-[var(--tl-text-subtle)]">
            <span>{t('sidebar.relations')}</span>
            <span className="font-mono text-[10px] tabular-nums">{schema.relations.length}</span>
          </div>
          <div className="space-y-1">
            {schema.relations.map((rel) => {
              const src = schema.tables.find((tb) => tb.id === rel.sourceTableId)?.name ?? '?';
              const tgt = schema.tables.find((tb) => tb.id === rel.targetTableId)?.name ?? '?';
              return (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => {
                    selectRelation(rel.id);
                    setMainTab('erd');
                  }}
                  className="flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-[11px] text-[var(--tl-text-muted)] hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)] cursor-pointer text-left"
                >
                  <GitFork className="h-3 w-3 shrink-0 text-cyan-400" />
                  <span className="truncate font-mono">
                    {src} → {tgt}
                  </span>
                  <span className="ml-auto text-[10px] tabular-nums text-[var(--tl-text-subtle)]">
                    {rel.cardinality}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
