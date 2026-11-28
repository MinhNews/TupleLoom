import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileJson,
  Search,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { useEngineStore } from '@/stores/useEngineStore';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';
import {
  downloadTextFile,
  rowsToCsv,
  rowsToJson,
  serializeCellValue,
} from '@/utils/exportData';

const PAGE_SIZE = 50;

export function ResultGrid() {
  const { t } = useTranslation();
  const lastReport = useEngineStore((s) => s.lastReport);
  const selectedIndex = useEngineStore((s) => s.selectedResultIndex);
  const setSelectedIndex = useEngineStore((s) => s.setSelectedResultIndex);
  const pushToast = useUiStore((s) => s.pushToast);

  const [filterText, setFilterText] = useState('');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);

  // Clear stale filter/sort/page when a new SQL query report arrives
  useEffect(() => {
    setFilterText('');
    setSortCol(null);
    setPage(0);
  }, [lastReport]);

  const activeSet = lastReport?.results[selectedIndex];

  const processedRows = useMemo(() => {
    if (!activeSet) return [];
    let rows = activeSet.rows;

    const q = filterText.trim().toLowerCase();
    if (q) {
      rows = rows.filter((row) =>
        activeSet.columns.some((col) => serializeCellValue(row[col]).toLowerCase().includes(q)),
      );
    }

    if (sortCol) {
      rows = [...rows].sort((a, b) => {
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
        const sa = serializeCellValue(va);
        const sb = serializeCellValue(vb);
        return sortDir === 'asc' ? sa.localeCompare(sb) : sb.localeCompare(sa);
      });
    }

    return rows;
  }, [activeSet, filterText, sortCol, sortDir]);

  if (!lastReport) {
    return (
      <div className="flex h-full items-center justify-center p-4 text-xs text-[var(--tl-text-muted)]">
        {t('bottomPanel.emptyResults')}
      </div>
    );
  }

  if (lastReport.error) {
    return (
      <div className="p-4">
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
          <div className="space-y-1 min-w-0">
            <div className="font-semibold text-rose-200">
              {t('resultGrid.errorTitle', { engine: lastReport.engine.toUpperCase() })}
            </div>
            <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-rose-200/90">
              {lastReport.error}
            </pre>
          </div>
        </div>
      </div>
    );
  }

  if (!activeSet) {
    return (
      <div className="p-4 text-xs text-[var(--tl-text-muted)]">
        {t('resultGrid.noStatements')}
      </div>
    );
  }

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

  const handleCopyCell = (val: unknown) => {
    const str = val === null || val === undefined ? 'NULL' : serializeCellValue(val);
    void navigator.clipboard?.writeText(str);
    pushToast(t('resultGrid.copiedCell'), 'info');
  };

  const handleExportCsv = () => {
    const csv = rowsToCsv(activeSet.columns, processedRows);
    downloadTextFile(`tupleloom-${lastReport.engine}-result.csv`, csv, 'text/csv;charset=utf-8');
    pushToast(t('resultGrid.exportedCsv'), 'success');
  };

  const handleExportJson = () => {
    const json = rowsToJson(processedRows);
    downloadTextFile(
      `tupleloom-${lastReport.engine}-result.json`,
      json,
      'application/json;charset=utf-8',
    );
    pushToast(t('resultGrid.exportedJson'), 'success');
  };

  return (
    <div className="flex h-full flex-col">
      {/* Result Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-3 py-1.5 text-[11px] select-none">
        <div className="flex items-center gap-2 min-w-0">
          {/* Multi-statement switcher */}
          {lastReport.results.length > 1 && (
            <div className="flex items-center gap-1 overflow-x-auto">
              {lastReport.results.map((res, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setSelectedIndex(idx);
                    setSortCol(null);
                    setFilterText('');
                    setPage(0);
                  }}
                  className={cn(
                    'tl-pressable rounded px-2 py-0.5 font-mono text-[10px] tabular-nums cursor-pointer',
                    idx === selectedIndex
                      ? 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)] font-semibold'
                      : 'text-[var(--tl-text-muted)] hover:bg-[var(--tl-bg-hover)]',
                  )}
                >
                  #{idx + 1} {res.command ?? 'SQL'} ({res.rowCount})
                </button>
              ))}
            </div>
          )}

          <span className="font-mono tabular-nums text-[var(--tl-text-muted)]">
            {activeSet.columns.length > 0
              ? t('resultGrid.stats', {
                  rows: processedRows.length,
                  ms: activeSet.durationMs,
                })
              : t('resultGrid.commandOk', {
                  command: activeSet.command ?? 'SQL',
                  affected: activeSet.affectedRows ?? 0,
                  ms: activeSet.durationMs,
                })}
          </span>
        </div>

        {activeSet.columns.length > 0 && (
          <div className="flex items-center gap-1.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[var(--tl-text-subtle)]" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => {
                  setFilterText(e.target.value);
                  setPage(0);
                }}
                placeholder={t('resultGrid.filterPlaceholder')}
                className="w-40 rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] py-0.5 pl-6 pr-2 text-[11px] text-[var(--tl-text)] placeholder:text-[var(--tl-text-subtle)] focus:border-[var(--tl-accent)] focus:outline-none"
              />
            </div>

            <Button variant="ghost" size="xs" onClick={handleExportCsv}>
              <Download className="h-3 w-3" />
              <span>CSV</span>
            </Button>
            <Button variant="ghost" size="xs" onClick={handleExportJson}>
              <FileJson className="h-3 w-3" />
              <span>JSON</span>
            </Button>
          </div>
        )}
      </div>

      {/* Data Table or Non-Row Command Summary */}
      {activeSet.columns.length === 0 ? (
        <div className="p-4 font-mono text-xs text-emerald-400">
          ✓ {activeSet.command ?? 'Statement'} completed in {activeSet.durationMs} ms
          {activeSet.affectedRows !== undefined ? ` (${activeSet.affectedRows} rows affected)` : ''}.
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-auto">
            <table className="w-full border-collapse text-left font-mono text-[11px] tabular-nums">
              <thead className="sticky top-0 z-10 bg-[var(--tl-bg-panel)]">
                <tr>
                  <th className="w-10 border-b border-r border-[var(--tl-border)] px-2.5 py-1.5 text-center text-[10px] font-medium text-[var(--tl-text-subtle)]">
                    #
                  </th>
                  {activeSet.columns.map((col) => {
                    const isSorted = sortCol === col;
                    return (
                      <th
                        key={col}
                        onClick={() => toggleSort(col)}
                        className="border-b border-r border-[var(--tl-border)] px-3 py-1.5 font-semibold text-[var(--tl-text)] hover:bg-[var(--tl-bg-hover)] cursor-pointer select-none whitespace-nowrap"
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
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--tl-border)]/60">
                {pageRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={activeSet.columns.length + 1}
                      className="px-4 py-6 text-center font-sans text-xs text-[var(--tl-text-subtle)]"
                    >
                      {t('resultGrid.noMatchingRows')}
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-[var(--tl-bg-hover)]/60">
                      <td className="border-r border-[var(--tl-border)]/60 px-2.5 py-1.5 text-center text-[10px] text-[var(--tl-text-subtle)]">
                        {safePage * PAGE_SIZE + rIdx + 1}
                      </td>
                      {activeSet.columns.map((col) => {
                        const val = row[col];
                        const isNull = val === null || val === undefined;
                        return (
                          <td
                            key={col}
                            onClick={() => handleCopyCell(val)}
                            title={t('resultGrid.clickToCopy')}
                            className="max-w-[320px] truncate border-r border-[var(--tl-border)]/60 px-3 py-1.5 text-[var(--tl-text)] cursor-pointer"
                          >
                            {isNull ? (
                              <span className="rounded bg-[var(--tl-bg-active)] px-1.5 py-0.5 text-[10px] italic text-[var(--tl-text-subtle)]">
                                NULL
                              </span>
                            ) : (
                              serializeCellValue(val)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-3 py-1 text-[11px] font-mono tabular-nums text-[var(--tl-text-muted)]">
              <span>
                Page {safePage + 1} / {totalPages}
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
        </>
      )}
    </div>
  );
}
