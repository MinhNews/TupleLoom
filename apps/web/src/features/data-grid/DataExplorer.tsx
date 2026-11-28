import type { ColumnDef, TableDef } from '@tupleloom/shared';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  DatabaseZap,
  Download,
  FileJson,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { formatSqlLiteral, quoteSqlIdent } from '@/core/seeder/sqlLiteral';
import { engineManager } from '@/engines/EngineManager';
import { useCollabStore } from '@/stores/useCollabStore';
import { useEngineStore } from '@/stores/useEngineStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';
import {
  downloadTextFile,
  rowsToCsv,
  rowsToJson,
  serializeCellValue,
} from '@/utils/exportData';

const PAGE_SIZE = 50;

export function DataExplorer() {
  const { t } = useTranslation();
  const schema = useSchemaStore((s) => s.schema);
  const bootstrapEngine = useEngineStore((s) => s.bootstrapEngine);
  const dataVersion = useEngineStore((s) => s.dataVersion);
  const bumpDataVersion = useEngineStore((s) => s.bumpDataVersion);
  const openModal = useUiStore((s) => s.openModal);
  const pushToast = useUiStore((s) => s.pushToast);
  const isReadOnly = useCollabStore((s) => s.myRole === 'viewer');

  const [activeTableId, setActiveTableId] = useState<string>(schema.tables[0]?.id ?? '');
  const [countsByTableId, setCountsByTableId] = useState<Record<string, number>>({});
  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);

  const [filterText, setFilterText] = useState('');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);

  // Inline editing state
  const [editingCell, setEditingCell] = useState<{
    rowIdx: number;
    colName: string;
    wasNull: boolean;
  } | null>(null);
  const [editValue, setEditValue] = useState('');

  // Quick Insert Row panel state
  const [showInsertForm, setShowInsertForm] = useState(false);
  const [insertValues, setInsertValues] = useState<Record<string, string>>({});
  const loadRequestIdRef = useRef(0);

  const activeTable: TableDef | undefined =
    schema.tables.find((tb) => tb.id === activeTableId) ?? schema.tables[0];

  const primaryKeyCols: ColumnDef[] = useMemo(
    () => activeTable?.columns.filter((c) => c.isPrimaryKey) ?? [],
    [activeTable],
  );
  const hasPrimaryKey = primaryKeyCols.length > 0;
  const primaryKeyNameSet = useMemo(
    () => new Set(primaryKeyCols.map((c) => c.name)),
    [primaryKeyCols],
  );

  // Reset grid state cleanly when switching projects
  useEffect(() => {
    setFilterText('');
    setSortCol(null);
    setPage(0);
    setEditingCell(null);
    setShowInsertForm(false);
    setInsertValues({});
  }, [schema.id]);

  // Keep activeTableId valid when schema changes
  useEffect(() => {
    if (!schema.tables.some((tb) => tb.id === activeTableId)) {
      setActiveTableId(schema.tables[0]?.id ?? '');
    }
  }, [schema.tables, activeTableId]);

  const loadCountsAndActiveTable = useCallback(async () => {
    const reqId = ++loadRequestIdRef.current;
    if (!activeTable) {
      setCountsByTableId({});
      setColumns([]);
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      await bootstrapEngine(schema);
      if (loadRequestIdRef.current !== reqId) return;

      // Fetch live row counts across all schema tables
      const nextCounts: Record<string, number> = {};
      for (const tb of schema.tables) {
        const countReport = await engineManager.executeScript(
          schema.engine,
          `SELECT COUNT(*) AS cnt FROM ${quoteSqlIdent(tb.name)};`,
        );
        const rawCnt = countReport.results[0]?.rows[0]?.cnt;
        nextCounts[tb.id] = rawCnt !== undefined ? Number(rawCnt) : 0;
      }
      if (loadRequestIdRef.current !== reqId) return;
      setCountsByTableId(nextCounts);

      // Fetch rows for active table (capped at 2000 for responsive browsing)
      const dataReport = await engineManager.executeScript(
        schema.engine,
        `SELECT * FROM ${quoteSqlIdent(activeTable.name)} LIMIT 2000;`,
      );
      if (loadRequestIdRef.current !== reqId) return;
      const firstSet = dataReport.results[0];
      if (firstSet && !dataReport.error) {
        setColumns(
          firstSet.columns.length > 0
            ? firstSet.columns
            : activeTable.columns.map((c) => c.name),
        );
        setRows(firstSet.rows);
      } else {
        setColumns(activeTable.columns.map((c) => c.name));
        setRows([]);
      }
    } finally {
      if (loadRequestIdRef.current === reqId) {
        setLoading(false);
      }
    }
  }, [activeTable, bootstrapEngine, schema]);

  useEffect(() => {
    void loadCountsAndActiveTable();
  }, [loadCountsAndActiveTable, dataVersion, schema.engine]);

  const processedRows = useMemo(() => {
    let list = rows;
    const q = filterText.trim().toLowerCase();
    if (q) {
      list = list.filter((row) =>
        columns.some((col) => serializeCellValue(row[col]).toLowerCase().includes(q)),
      );
    }
    if (sortCol) {
      list = [...list].sort((a, b) => {
        const va = a[sortCol];
        const vb = b[sortCol];
        if (va === vb) return 0;
        if (va === null || va === undefined) return 1;
        if (vb === null || vb === undefined) return -1;
        const na = Number(va);
        const nb = Number(vb);
        if (!Number.isNaN(na) && !Number.isNaN(nb) && typeof va !== 'boolean' && typeof vb !== 'boolean') {
          return sortDir === 'asc' ? na - nb : nb - na;
        }
        return sortDir === 'asc'
          ? serializeCellValue(va).localeCompare(serializeCellValue(vb))
          : serializeCellValue(vb).localeCompare(serializeCellValue(va));
      });
    }
    return list;
  }, [rows, columns, filterText, sortCol, sortDir]);

  const totalPages = Math.max(1, Math.ceil(processedRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = processedRows.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const toggleSort = (col: string) => {
    setPage(0);
    if (sortCol !== col) {
      setSortCol(col);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortCol(null);
    }
  };

  const buildPkWhereClause = (row: Record<string, unknown>): string =>
    primaryKeyCols
      .map(
        (pk) =>
          `${quoteSqlIdent(pk.name)} = ${formatSqlLiteral(row[pk.name], pk.type, schema.engine)}`,
      )
      .join(' AND ');

  const handleCommitInlineEdit = async (row: Record<string, unknown>, colName: string) => {
    if (isReadOnly || !activeTable || !hasPrimaryKey) {
      setEditingCell(null);
      return;
    }
    const wasNull = editingCell?.wasNull ?? false;
    const colDef = activeTable.columns.find((c) => c.name === colName);
    const colType = colDef?.type ?? 'TEXT';
    const trimmed = editValue.trim();

    // If user clicked into a NULL cell and blurred without typing, keep it NULL instead of corrupting
    if (wasNull && trimmed === '') {
      setEditingCell(null);
      return;
    }

    let parsedValue: unknown;
    if (trimmed.toUpperCase() === 'NULL' || (trimmed === '' && colDef?.isNullable && colType !== 'VARCHAR' && colType !== 'TEXT')) {
      parsedValue = null;
    } else if (
      colType === 'INTEGER' ||
      colType === 'BIGINT' ||
      colType === 'SMALLINT' ||
      colType === 'DECIMAL' ||
      colType === 'FLOAT'
    ) {
      const num = Number(trimmed);
      if (trimmed === '' || Number.isNaN(num)) {
        setEditingCell(null);
        pushToast(`"${editValue}" is not a valid ${colType} number.`, 'warning');
        return;
      }
      parsedValue = num;
    } else if (colType === 'BOOLEAN') {
      const low = trimmed.toLowerCase();
      if (low === 'true' || low === '1' || low === 't') {
        parsedValue = true;
      } else if (low === 'false' || low === '0' || low === 'f') {
        parsedValue = false;
      } else {
        setEditingCell(null);
        pushToast(`"${editValue}" is not a valid BOOLEAN (use true/false).`, 'warning');
        return;
      }
    } else {
      parsedValue = editValue;
    }

    const sql = `UPDATE ${quoteSqlIdent(activeTable.name)} SET ${quoteSqlIdent(colName)} = ${formatSqlLiteral(parsedValue, colType, schema.engine)} WHERE ${buildPkWhereClause(row)};`;

    const res = await engineManager.executeScript(schema.engine, sql);
    setEditingCell(null);

    if (res.error) {
      pushToast(res.error, 'warning');
    } else {
      await engineManager.flushPersistence(schema.engine);
      pushToast(t('dataExplorer.cellUpdated'), 'success');
      bumpDataVersion();
    }
  };

  const handleDeleteRow = async (row: Record<string, unknown>) => {
    if (isReadOnly) return;
    if (!activeTable || !hasPrimaryKey) {
      pushToast(t('dataExplorer.pkRequiredForEdit'), 'warning');
      return;
    }
    const sql = `DELETE FROM ${quoteSqlIdent(activeTable.name)} WHERE ${buildPkWhereClause(row)};`;
    const res = await engineManager.executeScript(schema.engine, sql);
    if (res.error) {
      pushToast(res.error, 'warning');
    } else {
      await engineManager.flushPersistence(schema.engine);
      pushToast(t('dataExplorer.rowDeleted'), 'info');
      bumpDataVersion();
    }
  };

  const handleOpenInsert = () => {
    if (isReadOnly || !activeTable) return;
    const defaults: Record<string, string> = {};
    for (const col of activeTable.columns) {
      if (col.type === 'UUID' && col.isPrimaryKey) {
        defaults[col.name] = crypto.randomUUID();
      } else if (col.type === 'TIMESTAMP') {
        defaults[col.name] = new Date().toISOString().replace('T', ' ').slice(0, 19);
      } else {
        defaults[col.name] = '';
      }
    }
    setInsertValues(defaults);
    setShowInsertForm((v) => !v);
  };

  const handleInsertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly || !activeTable) return;

    const colsToInsert: ColumnDef[] = [];
    const literals: string[] = [];

    for (const col of activeTable.columns) {
      const raw = insertValues[col.name] ?? '';
      const trimmed = raw.trim();
      if (trimmed === '' && col.isAutoIncrement) {
        if (schema.engine === 'duckdb') {
          const maxRes = await engineManager.executeScript(
            'duckdb',
            `SELECT COALESCE(MAX(${quoteSqlIdent(col.name)}), 0) + 1 AS next_id FROM ${quoteSqlIdent(activeTable.name)};`,
          );
          const nextId = Number(maxRes.results[0]?.rows[0]?.next_id ?? 1);
          colsToInsert.push(col);
          literals.push(String(nextId));
        } else if (schema.engine === 'postgresql') {
          // Ensure PostgreSQL serial sequence is synced past any explicitly seeded IDs
          await engineManager.executeScript(
            'postgresql',
            `SELECT setval(pg_get_serial_sequence('${activeTable.name.replace(/'/g, "''")}', '${col.name.replace(/'/g, "''")}'), COALESCE((SELECT MAX(${quoteSqlIdent(col.name)}) FROM ${quoteSqlIdent(activeTable.name)}), 0) + 1, false);`,
          );
        }
        continue;
      }
      if (trimmed === '' && (col.defaultValue || col.isNullable)) {
        continue;
      }
      const isNum =
        col.type === 'INTEGER' ||
        col.type === 'BIGINT' ||
        col.type === 'SMALLINT' ||
        col.type === 'DECIMAL' ||
        col.type === 'FLOAT';
      if (isNum) {
        const num = Number(trimmed);
        if (trimmed === '' || Number.isNaN(num)) {
          pushToast(`"${col.name}": "${raw}" is not a valid ${col.type}.`, 'warning');
          return;
        }
        colsToInsert.push(col);
        literals.push(formatSqlLiteral(num, col.type, schema.engine));
      } else if (col.type === 'BOOLEAN') {
        const low = trimmed.toLowerCase();
        colsToInsert.push(col);
        literals.push(formatSqlLiteral(low === 'true' || low === '1', col.type, schema.engine));
      } else {
        colsToInsert.push(col);
        literals.push(formatSqlLiteral(raw, col.type, schema.engine));
      }
    }

    const sql =
      colsToInsert.length === 0
        ? `INSERT INTO ${quoteSqlIdent(activeTable.name)} DEFAULT VALUES;`
        : `INSERT INTO ${quoteSqlIdent(activeTable.name)} (${colsToInsert.map((c) => quoteSqlIdent(c.name)).join(', ')}) VALUES (${literals.join(', ')});`;
    const res = await engineManager.executeScript(schema.engine, sql);
    if (res.error) {
      pushToast(res.error, 'warning');
    } else {
      await engineManager.flushPersistence(schema.engine);
      setShowInsertForm(false);
      pushToast(t('dataExplorer.rowInserted'), 'success');
      bumpDataVersion();
    }
  };

  const handleExportCsv = () => {
    if (!activeTable) return;
    downloadTextFile(
      `${activeTable.name}.csv`,
      rowsToCsv(columns, processedRows),
      'text/csv;charset=utf-8',
    );
    pushToast(t('resultGrid.exportedCsv'), 'success');
  };

  const handleExportJson = () => {
    if (!activeTable) return;
    downloadTextFile(
      `${activeTable.name}.json`,
      rowsToJson(processedRows),
      'application/json;charset=utf-8',
    );
    pushToast(t('resultGrid.exportedJson'), 'success');
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--tl-bg)]">
      {/* Left Table Browser Rail */}
      <aside className="flex w-56 shrink-0 flex-col border-r border-[var(--tl-border)] bg-[var(--tl-bg-panel)] select-none">
        {!isReadOnly && (
          <div className="p-2.5 border-b border-[var(--tl-border)]">
            <Button
              variant="primary"
              size="sm"
              className="w-full justify-center"
              onClick={() => openModal('seeder')}
            >
              <DatabaseZap className="h-3.5 w-3.5" />
              <span>{t('dataExplorer.smartSeedBtn')}</span>
            </Button>
          </div>
        )}

        <div className="flex items-center justify-between px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--tl-text-subtle)]">
          <span>{t('sidebar.tables')}</span>
          <span className="font-mono tabular-nums">{schema.tables.length}</span>
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
          {schema.tables.map((table) => {
            const active = activeTable?.id === table.id;
            const cnt = countsByTableId[table.id] ?? 0;
            return (
              <button
                key={table.id}
                type="button"
                onClick={() => {
                  setActiveTableId(table.id);
                  setFilterText('');
                  setSortCol(null);
                  setPage(0);
                  setEditingCell(null);
                  setShowInsertForm(false);
                }}
                className={cn(
                  'tl-pressable flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs cursor-pointer',
                  active
                    ? 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)] font-medium'
                    : 'text-[var(--tl-text)] hover:bg-[var(--tl-bg-hover)]',
                )}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: table.color }}
                  />
                  <span className="truncate font-mono text-[12px]">{table.name}</span>
                </span>
                <span className="rounded bg-[var(--tl-bg)] border border-[var(--tl-border)] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--tl-text-muted)]">
                  {cnt.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Data Table Area */}
      <div className="flex flex-1 flex-col min-w-0 h-full">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-3.5 py-2 select-none">
          <div className="flex items-center gap-2.5 min-w-0">
            <Table2 className="h-4 w-4 shrink-0 text-[var(--tl-accent-text)]" />
            <span className="font-mono text-xs font-semibold truncate">
              {activeTable?.name ?? '—'}
            </span>
            <span className="rounded bg-[var(--tl-bg-panel)] border border-[var(--tl-border)] px-2 py-0.5 font-mono text-[10px] tabular-nums text-[var(--tl-text-muted)]">
              {processedRows.length.toLocaleString()} rows
              {activeTable && (countsByTableId[activeTable.id] ?? 0) > 2000 && !filterText.trim()
                ? ` / ${(countsByTableId[activeTable.id] ?? 0).toLocaleString()}`
                : ''}
            </span>
            {hasPrimaryKey && !isReadOnly && (
              <span className="hidden lg:inline text-[11px] text-[var(--tl-text-subtle)]">
                · {t('dataExplorer.inlineEditHint')}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tl-text-subtle)]" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => {
                  setFilterText(e.target.value);
                  setPage(0);
                }}
                placeholder={t('resultGrid.filterPlaceholder')}
                className="w-40 rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] py-1 pl-7 pr-2 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
              />
            </div>

            {!isReadOnly && (
              <Button variant="secondary" size="xs" onClick={handleOpenInsert}>
                <Plus className="h-3.5 w-3.5" />
                <span>{t('dataExplorer.insertRow')}</span>
              </Button>
            )}

            <Button
              variant="ghost"
              size="xs"
              onClick={() => void loadCountsAndActiveTable()}
              disabled={loading}
              title={t('dataExplorer.refresh')}
            >
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            </Button>

            <Button variant="ghost" size="xs" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </Button>
            <Button variant="ghost" size="xs" onClick={handleExportJson}>
              <FileJson className="h-3.5 w-3.5" />
              <span>JSON</span>
            </Button>
          </div>
        </div>

        {/* Inline Insert Row Form */}
        {showInsertForm && activeTable && (
          <form
            onSubmit={(e) => void handleInsertSubmit(e)}
            className="border-b border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>{t('dataExplorer.insertRowTitle', { table: activeTable.name })}</span>
              <Button variant="ghost" size="xs" onClick={() => setShowInsertForm(false)}>
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {activeTable.columns.map((col) => (
                <div key={col.id} className="space-y-1">
                  <label className="flex items-center justify-between text-[10px] font-mono text-[var(--tl-text-muted)]">
                    <span>
                      {col.name}
                      {col.isPrimaryKey ? ' (PK)' : ''}
                    </span>
                    <span className="text-[var(--tl-text-subtle)]">{col.type}</span>
                  </label>
                  <input
                    type="text"
                    value={insertValues[col.name] ?? ''}
                    onChange={(e) =>
                      setInsertValues((prev) => ({ ...prev, [col.name]: e.target.value }))
                    }
                    placeholder={
                      col.isAutoIncrement
                        ? 'AUTO'
                        : col.defaultValue
                          ? `DEFAULT (${col.defaultValue})`
                          : col.isNullable
                            ? 'NULL'
                            : 'Required'
                    }
                    className="w-full rounded border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2 py-1 font-mono text-xs focus:border-[var(--tl-accent)] focus:outline-none"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="xs" onClick={() => setShowInsertForm(false)}>
                {t('seeder.cancel')}
              </Button>
              <Button type="submit" variant="primary" size="xs">
                <Check className="h-3.5 w-3.5" />
                <span>{t('dataExplorer.saveNewRow')}</span>
              </Button>
            </div>
          </form>
        )}

        {/* Editable Data Grid */}
        <div className="flex-1 overflow-auto">
          {loading && rows.length === 0 ? (
            <div className="flex h-full items-center justify-center gap-2 text-xs text-[var(--tl-text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{t('dataExplorer.loadingRows')}</span>
            </div>
          ) : (
            <table className="w-full border-collapse text-left font-mono text-[11px] tabular-nums">
              <thead className="sticky top-0 z-10 bg-[var(--tl-bg-panel)]">
                <tr>
                  <th className="w-10 border-b border-r border-[var(--tl-border)] px-2 py-2 text-center text-[10px] text-[var(--tl-text-subtle)]">
                    #
                  </th>
                  {columns.map((col) => {
                    const isSorted = sortCol === col;
                    return (
                      <th
                        key={col}
                        onClick={() => toggleSort(col)}
                        className="border-b border-r border-[var(--tl-border)] px-3 py-2 font-semibold text-[var(--tl-text)] hover:bg-[var(--tl-bg-hover)] cursor-pointer select-none whitespace-nowrap"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span>{col}</span>
                          {isSorted ? (
                            sortDir === 'asc' ? (
                              <ArrowUp className="h-3 w-3 text-[var(--tl-accent-text)]" />
                            ) : (
                              <ArrowDown className="h-3 w-3 text-[var(--tl-accent-text)]" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 opacity-30" />
                          )}
                        </span>
                      </th>
                    );
                  })}
                  {hasPrimaryKey && !isReadOnly && (
                    <th className="w-10 border-b border-[var(--tl-border)] px-2 py-2 text-center text-[10px] text-[var(--tl-text-subtle)]" />
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--tl-border)]/60">
                {pageRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={columns.length + (hasPrimaryKey && !isReadOnly ? 2 : 1)}
                      className="px-4 py-10 text-center font-sans text-xs text-[var(--tl-text-muted)] space-y-2"
                    >
                      {rows.length > 0 && filterText.trim() ? (
                        <div>{t('resultGrid.noMatches')}</div>
                      ) : (
                        <>
                          <div>{t('dataExplorer.emptyTable')}</div>
                          {!isReadOnly && (
                            <Button variant="primary" size="xs" onClick={() => openModal('seeder')}>
                              <DatabaseZap className="h-3.5 w-3.5" />
                              <span>{t('dataExplorer.smartSeedBtn')}</span>
                            </Button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row, rIdx) => (
                    <tr key={rIdx} className="group hover:bg-[var(--tl-bg-hover)]/60">
                      <td className="border-r border-[var(--tl-border)]/60 px-2 py-1.5 text-center text-[10px] text-[var(--tl-text-subtle)]">
                        {safePage * PAGE_SIZE + rIdx + 1}
                      </td>
                      {columns.map((col) => {
                        const val = row[col];
                        const isNull = val === null || val === undefined;
                        const isEditing =
                          editingCell?.rowIdx === rIdx && editingCell?.colName === col;
                        const isPkCol = primaryKeyNameSet.has(col);

                        return (
                          <td
                            key={col}
                            onDoubleClick={() => {
                              if (isReadOnly || !hasPrimaryKey || isPkCol) return;
                              setEditingCell({ rowIdx: rIdx, colName: col, wasNull: isNull });
                              setEditValue(isNull ? '' : serializeCellValue(val));
                            }}
                            className={cn(
                              'max-w-[300px] border-r border-[var(--tl-border)]/60 px-3 py-1.5',
                              !isReadOnly && !isPkCol && hasPrimaryKey && 'cursor-text',
                            )}
                          >
                            {isEditing ? (
                              <input
                                type="text"
                                autoFocus
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                onBlur={() => void handleCommitInlineEdit(row, col)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    void handleCommitInlineEdit(row, col);
                                  } else if (e.key === 'Escape') {
                                    setEditingCell(null);
                                  }
                                }}
                                className="w-full rounded border border-[var(--tl-accent)] bg-[var(--tl-bg)] px-1.5 py-0.5 font-mono text-[11px] focus:outline-none"
                              />
                            ) : isNull ? (
                              <span className="rounded bg-[var(--tl-bg-active)] px-1.5 py-0.5 text-[10px] italic text-[var(--tl-text-subtle)]">
                                NULL
                              </span>
                            ) : (
                              <span className="block truncate">{serializeCellValue(val)}</span>
                            )}
                          </td>
                        );
                      })}
                      {hasPrimaryKey && !isReadOnly && (
                        <td className="px-2 py-1 text-center">
                          <button
                            type="button"
                            onClick={() => void handleDeleteRow(row)}
                            title={t('dataExplorer.deleteRow')}
                            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 rounded p-1 text-[var(--tl-text-subtle)] hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-3.5 py-1.5 text-[11px] font-mono tabular-nums text-[var(--tl-text-muted)]">
            <span>
              Page {safePage + 1} / {totalPages} · {processedRows.length.toLocaleString()} rows
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="xs"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="xs"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
