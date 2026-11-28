import { toPng, toSvg } from 'html-to-image';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Image,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Switch } from '@/components/ui/Switch';
import { lintSchema } from '@/core/analyzer/schemaLinter';
import {
  EXPORT_FORMATS,
  exportSchema,
  type ExportFormatId,
} from '@/core/exporters';
import { generateSqlDataDump, type SqlDumpDialect } from '@/core/exporters/sqlDataDumper';
import { engineManager, type DryRunReport } from '@/engines/EngineManager';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';
import { downloadTextFile } from '@/utils/exportData';

export function ExportModal() {
  const { t } = useTranslation();
  const activeModal = useUiStore((s) => s.activeModal);
  const closeModal = useUiStore((s) => s.closeModal);
  const setMainTab = useUiStore((s) => s.setMainTab);
  const pushToast = useUiStore((s) => s.pushToast);

  const schema = useSchemaStore((s) => s.schema);

  const [format, setFormat] = useState<ExportFormatId>('postgresql');
  const [includeData, setIncludeData] = useState(false);
  const [rowsByTable, setRowsByTable] = useState<Record<string, Record<string, unknown>[]> | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dryRun, setDryRun] = useState<DryRunReport | null>(null);
  const [checkingDryRun, setCheckingDryRun] = useState(false);

  const isOpen = activeModal === 'export';

  const lintIssues = useMemo(() => lintSchema(schema), [schema]);
  const blockingErrors = lintIssues.filter((i) => i.severity === 'error');
  const activeSpec = EXPORT_FORMATS.find((f) => f.id === format)!;
  const isSqlDialect = activeSpec.category === 'sql';

  // Load live rows from active WASM DB whenever user enables "Include Data (INSERT)"
  useEffect(() => {
    if (!isOpen || !includeData || !isSqlDialect) return;
    let cancelled = false;
    setLoadingData(true);
    void engineManager
      .readAllTableRows(schema)
      .then((data) => {
        if (!cancelled) setRowsByTable(data);
      })
      .finally(() => {
        if (!cancelled) setLoadingData(false);
      });
    return () => {
      cancelled = true;
    };
  }, [includeData, isOpen, isSqlDialect, schema]);

  const { generatedCode, exportedRowCount } = useMemo(() => {
    const ddl = exportSchema(schema, format);
    if (!includeData || !isSqlDialect || !rowsByTable) {
      return { generatedCode: ddl, exportedRowCount: 0 };
    }
    const dump = generateSqlDataDump(schema, rowsByTable, format as SqlDumpDialect);
    if (!dump.sql) {
      return { generatedCode: ddl, exportedRowCount: 0 };
    }
    return {
      generatedCode: `${ddl.trimEnd()}\n\n${dump.sql}`,
      exportedRowCount: dump.totalRows,
    };
  }, [format, includeData, isSqlDialect, rowsByTable, schema]);

  const engineToVerify: 'postgresql' | 'sqlite' = format === 'sqlite' ? 'sqlite' : 'postgresql';

  // Tier 3 Safety Net: Run WASM Dry-Run only when modal opens, schema changes, or target engine changes
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setCheckingDryRun(true);

    void engineManager
      .dryRunSchemaDdl(schema, engineToVerify)
      .then((res) => {
        if (!cancelled) setDryRun(res);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setDryRun({
            ok: false,
            engine: engineToVerify,
            durationMs: 0,
            statementsChecked: 0,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingDryRun(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, schema, engineToVerify]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode);
      pushToast(t('exportModal.copied'), 'success');
    } catch {
      pushToast('Clipboard unavailable in this browser context.', 'warning');
    }
  };

  const handleDownload = () => {
    const slug = schema.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'schema';
    downloadTextFile(`${slug}.${activeSpec.extension}`, generatedCode, activeSpec.mimeType);
    pushToast(
      t('exportModal.downloaded', { file: `${slug}.${activeSpec.extension}` }),
      'success',
    );
  };

  const handleExportDiagramImage = async (kind: 'png' | 'svg') => {
    const el = document.querySelector<HTMLElement>('.react-flow__viewport');
    if (!el) {
      pushToast(t('exportModal.openErdFirst'), 'warning');
      return;
    }

    // Compute exact full-diagram bounding box in Flow coordinates so pan/zoom or open panels NEVER crop the export
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    const includeBox = (domId: string, x: number, y: number, fallbackW: number, fallbackH: number) => {
      const nodeEl = el.querySelector<HTMLElement>(`[data-id="${CSS.escape(domId)}"]`);
      const w = nodeEl?.offsetWidth || fallbackW;
      const h = nodeEl?.offsetHeight || fallbackH;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + w);
      maxY = Math.max(maxY, y + h);
    };

    for (const tb of schema.tables) {
      includeBox(tb.id, tb.position.x, tb.position.y, 272, 88 + tb.columns.length * 28);
    }
    for (const grp of schema.groups) {
      includeBox(`grp::${grp.id}`, grp.position.x, grp.position.y, grp.size.width, grp.size.height);
    }
    for (const note of schema.notes) {
      includeBox(`note::${note.id}`, note.position.x, note.position.y, 224, 130);
    }

    const pad = 56;
    const hasBounds = Number.isFinite(minX) && Number.isFinite(minY);
    const exportWidth = hasBounds ? Math.max(400, Math.ceil(maxX - minX + pad * 2)) : el.offsetWidth || 1200;
    const exportHeight = hasBounds ? Math.max(300, Math.ceil(maxY - minY + pad * 2)) : el.offsetHeight || 800;
    const translateX = hasBounds ? Math.round(-minX + pad) : 0;
    const translateY = hasBounds ? Math.round(-minY + pad) : 0;

    const isLight = document.documentElement.classList.contains('light');
    const bgColor = isLight ? '#f7f7f8' : '#0b0d12';
    const captureOptions = {
      backgroundColor: bgColor,
      width: exportWidth,
      height: exportHeight,
      style: {
        width: `${exportWidth}px`,
        height: `${exportHeight}px`,
        transform: `translate(${translateX}px, ${translateY}px) scale(1)`,
      },
    };

    try {
      const dataUrl =
        kind === 'png'
          ? await toPng(el, { ...captureOptions, pixelRatio: 2 })
          : await toSvg(el, captureOptions);
      const link = document.createElement('a');
      link.download = `${schema.name.toLowerCase().replace(/\s+/g, '-')}-erd.${kind}`;
      link.href = dataUrl;
      link.click();
      pushToast(t('exportModal.imageExported', { kind: kind.toUpperCase() }), 'success');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : t('exportModal.openErdFirst'), 'warning');
    }
  };

  const hasIssues = blockingErrors.length > 0 || (dryRun !== null && !dryRun.ok);

  return (
    <Modal
      open={isOpen}
      onClose={closeModal}
      title={t('exportModal.title')}
      subtitle={t('exportModal.subtitle')}
      maxWidthClass="max-w-4xl"
    >
      {/* Tier 3 WASM Dry-Run & Guard Banner */}
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-3 border-b border-[var(--tl-border)] px-5 py-2.5 text-xs',
          checkingDryRun
            ? 'bg-[var(--tl-bg-panel)] text-[var(--tl-text-muted)]'
            : hasIssues
              ? 'bg-rose-500/10 text-rose-300'
              : 'bg-emerald-500/10 text-emerald-300',
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          {checkingDryRun ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
              <span>{t('exportModal.dryRunning')}</span>
            </>
          ) : hasIssues ? (
            <>
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
              <span className="truncate">
                {blockingErrors.length > 0
                  ? t('exportModal.blockingDetected', { count: blockingErrors.length })
                  : `WASM Dry-Run Error: ${dryRun?.error}`}
              </span>
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                {t('exportModal.verifiedOk', {
                  engine: dryRun?.engine.toUpperCase() ?? 'POSTGRESQL',
                  ms: dryRun?.durationMs ?? 0,
                })}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          {isSqlDialect && (
            <label className="inline-flex items-center gap-2 text-xs text-[var(--tl-text)] cursor-pointer select-none">
              <Switch
                checked={includeData}
                onChange={setIncludeData}
                ariaLabel={t('exportModal.includeData')}
              />
              <span>{t('exportModal.includeData')}</span>
              {includeData &&
                (loadingData ? (
                  <Loader2 className="h-3 w-3 animate-spin text-[var(--tl-text-muted)]" />
                ) : (
                  <span className="rounded bg-[var(--tl-bg-panel)] border border-[var(--tl-border)] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--tl-text-muted)]">
                    {exportedRowCount > 0
                      ? t('exportModal.rowsIncluded', { count: exportedRowCount })
                      : t('exportModal.noDataRows')}
                  </span>
                ))}
            </label>
          )}

          {hasIssues && !checkingDryRun && (
            <Button
              variant="danger"
              size="xs"
              onClick={() => {
                closeModal();
                setMainTab('linter');
              }}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>{t('exportModal.fixNow')}</span>
            </Button>
          )}
        </div>
      </div>

      <div className="flex h-[460px] max-h-[68vh] flex-col sm:flex-row">
        {/* Format Sidebar */}
        <aside className="flex sm:w-52 shrink-0 sm:flex-col gap-1 overflow-x-auto border-b sm:border-b-0 sm:border-r border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-2.5">
          <div className="hidden sm:block px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--tl-text-subtle)]">
            SQL Dialects
          </div>
          {EXPORT_FORMATS.filter((f) => f.category === 'sql').map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFormat(f.id)}
              className={cn(
                'tl-pressable rounded-lg px-2.5 py-1.5 text-left text-xs font-medium whitespace-nowrap cursor-pointer',
                format === f.id
                  ? 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                  : 'text-[var(--tl-text-muted)] hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)]',
              )}
            >
              {f.label}
            </button>
          ))}

          <div className="hidden sm:block px-2 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--tl-text-subtle)]">
            ORM & Types
          </div>
          {EXPORT_FORMATS.filter((f) => f.category === 'orm').map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFormat(f.id)}
              className={cn(
                'tl-pressable rounded-lg px-2.5 py-1.5 text-left text-xs font-medium whitespace-nowrap cursor-pointer',
                format === f.id
                  ? 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                  : 'text-[var(--tl-text-muted)] hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)]',
              )}
            >
              {f.label}
            </button>
          ))}

          <div className="hidden sm:block mt-auto pt-3 border-t border-[var(--tl-border)] space-y-1.5">
            <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--tl-text-subtle)]">
              ERD Diagram
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <Button variant="secondary" size="xs" onClick={() => void handleExportDiagramImage('png')}>
                <Image className="h-3 w-3" />
                PNG
              </Button>
              <Button variant="secondary" size="xs" onClick={() => void handleExportDiagramImage('svg')}>
                <Image className="h-3 w-3" />
                SVG
              </Button>
            </div>
          </div>
        </aside>

        {/* Code Preview */}
        <div className="flex-1 overflow-auto bg-[var(--tl-bg)] p-4">
          <pre className="font-mono text-xs leading-relaxed text-[var(--tl-text)] whitespace-pre">
            {generatedCode}
          </pre>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-5 py-3">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-[var(--tl-text-muted)]">
          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--tl-accent-text)]" />
          {generatedCode.split('\n').length} lines · .{activeSpec.extension}
        </span>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleCopy}>
            <Copy className="h-3.5 w-3.5" />
            <span>{t('exportModal.copyBtn')}</span>
          </Button>
          <Button variant="primary" size="sm" onClick={handleDownload}>
            <Download className="h-3.5 w-3.5" />
            <span>
              {hasIssues ? t('exportModal.exportAnyway') : t('exportModal.downloadBtn')}
            </span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}
