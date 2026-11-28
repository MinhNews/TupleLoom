import type { Language } from '@tupleloom/shared';
import {
  Bot,
  DatabaseZap,
  Eye,
  GitFork,
  Loader2,
  Settings,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Switch } from '@/components/ui/Switch';
import { topologicalSortTables } from '@/core/graph/topologicalSort';
import { fetchAiContextSamples } from '@/core/seeder/aiContextSeeder';
import {
  computeSmartRowCounts,
  generateBatchInsertSql,
  generateSeedDataset,
} from '@/core/seeder/offlineSeeder';
import { useEngineStore } from '@/stores/useEngineStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';
import { serializeCellValue } from '@/utils/exportData';

const ROW_PRESETS = [25, 100, 500, 1000, 5000];

export function SmartSeederModal() {
  const { t } = useTranslation();
  const activeModal = useUiStore((s) => s.activeModal);
  const closeModal = useUiStore((s) => s.closeModal);
  const openModal = useUiStore((s) => s.openModal);
  const setSettingsTab = useUiStore((s) => s.setSettingsTab);
  const setMainTab = useUiStore((s) => s.setMainTab);
  const pushToast = useUiStore((s) => s.pushToast);

  const schema = useSchemaStore((s) => s.schema);
  const engineSettings = useSettingsStore((s) => s.settings.engine);
  const aiSettings = useSettingsStore((s) => s.settings.ai);
  const seedDatabase = useEngineStore((s) => s.seedDatabase);

  const isOpen = activeModal === 'seeder';

  const { orderedTables } = useMemo(
    () => topologicalSortTables(schema.tables, schema.relations),
    [schema.tables, schema.relations],
  );

  const tableNameById = useMemo(
    () => new Map(schema.tables.map((tb) => [tb.id, tb.name])),
    [schema.tables],
  );

  const [mode, setMode] = useState<'offline' | 'ai'>('offline');
  const [locale, setLocale] = useState<Language>(engineSettings.fakerLocale);
  const [recreateTables, setRecreateTables] = useState(true);
  const [rowCounts, setRowCounts] = useState<Record<string, number>>(() =>
    computeSmartRowCounts(schema, engineSettings.defaultSeedRows),
  );
  const lastDefaultRowsRef = useRef(engineSettings.defaultSeedRows);
  const [projectContext, setProjectContext] = useState('');
  const [previewTableId, setPreviewTableId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Sync row counts map whenever schema tables change, defaultSeedRows setting changes, or modal opens
  useEffect(() => {
    if (!isOpen) return;
    setLocale(engineSettings.fakerLocale);
    const defaultChanged = lastDefaultRowsRef.current !== engineSettings.defaultSeedRows;
    lastDefaultRowsRef.current = engineSettings.defaultSeedRows;
    setRowCounts((prev) => {
      const smart = computeSmartRowCounts(schema, engineSettings.defaultSeedRows);
      const next: Record<string, number> = {};
      for (const tb of schema.tables) {
        next[tb.id] = defaultChanged
          ? (smart[tb.id] ?? engineSettings.defaultSeedRows)
          : (prev[tb.id] ?? smart[tb.id] ?? engineSettings.defaultSeedRows);
      }
      return next;
    });
    if (
      (!previewTableId || !orderedTables.some((tb) => tb.id === previewTableId)) &&
      orderedTables[0]
    ) {
      setPreviewTableId(orderedTables[0].id);
    }
  }, [isOpen, schema, engineSettings.defaultSeedRows, engineSettings.fakerLocale, orderedTables, previewTableId]);

  const totalRows = useMemo(
    () => orderedTables.reduce((sum, tb) => sum + (rowCounts[tb.id] ?? 0), 0),
    [orderedTables, rowCounts],
  );

  // Instant 3-row live sample preview for the selected table
  const previewRows = useMemo(() => {
    if (!isOpen || !previewTableId) return null;
    const tinyCounts: Record<string, number> = {};
    for (const tb of orderedTables) {
      tinyCounts[tb.id] = 3;
    }
    const dataset = generateSeedDataset(schema, {
      tableRowCounts: tinyCounts,
      defaultRowCount: 3,
      locale,
      seed: 42,
    });
    return dataset.tables.find((tb) => tb.tableId === previewTableId) ?? null;
  }, [isOpen, previewTableId, orderedTables, schema, locale]);

  const applyUniformPreset = (count: number) => {
    const next: Record<string, number> = {};
    for (const tb of orderedTables) {
      next[tb.id] = count;
    }
    setRowCounts(next);
  };

  const applySmartProportional = () => {
    setRowCounts(computeSmartRowCounts(schema, engineSettings.defaultSeedRows));
  };

  const handleRunSeed = async () => {
    if (totalRows === 0) {
      pushToast(t('seeder.zeroRowsWarning'), 'warning');
      return;
    }

    setSeeding(true);
    try {
      let aiSampleBank: Record<string, Record<string, unknown>[]> | undefined;
      if (mode === 'ai') {
        if (!projectContext.trim()) {
          pushToast(t('seeder.aiPromptRequired'), 'warning');
          setSeeding(false);
          return;
        }
        aiSampleBank = await fetchAiContextSamples({
          provider: aiSettings.provider,
          apiKey: aiSettings.apiKey,
          model: aiSettings.model,
          schema,
          projectContext,
          locale,
          samplesPerTable: 8,
        });
      }

      const dataset = generateSeedDataset(schema, {
        tableRowCounts: rowCounts,
        defaultRowCount: engineSettings.defaultSeedRows,
        locale,
        aiSampleBank,
      });

      const statements = generateBatchInsertSql(dataset, schema, schema.engine, 100);
      const res = await seedDatabase(schema, statements, { recreateTables });

      if (res.error) {
        pushToast(`${t('seeder.seedFailed')}: ${res.error}`, 'warning');
      } else {
        closeModal();
        setMainTab('data');
        pushToast(
          t('seeder.seedSuccess', {
            rows: dataset.totalRows.toLocaleString(),
            ms: res.totalDurationMs,
            engine: schema.engine.toUpperCase(),
          }),
          'success',
        );
      }
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : String(err), 'warning');
    } finally {
      setSeeding(false);
    }
  };

  const hasAiKey = aiSettings.provider !== 'none' && aiSettings.apiKey.trim().length > 0;

  return (
    <Modal
      open={isOpen}
      onClose={closeModal}
      title={t('seeder.title')}
      subtitle={t('seeder.subtitle', { engine: schema.engine.toUpperCase() })}
      maxWidthClass="max-w-3xl"
    >
      <div className="max-h-[75vh] overflow-y-auto p-5 space-y-5">
        {/* Mode Switcher: Offline Heuristic vs AI Context (BYOK) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setMode('offline')}
            className={cn(
              'tl-pressable flex items-start gap-3 rounded-xl border p-3 text-left cursor-pointer',
              mode === 'offline'
                ? 'border-[var(--tl-accent)] bg-[var(--tl-accent-soft)]'
                : 'border-[var(--tl-border)] bg-[var(--tl-bg-panel)] hover:border-[var(--tl-border-strong)]',
            )}
          >
            <Wand2 className="h-4 w-4 shrink-0 mt-0.5 text-[var(--tl-accent-text)]" />
            <div className="space-y-0.5">
              <div className="text-xs font-semibold">{t('seeder.modes.offlineTitle')}</div>
              <div className="text-[11px] text-[var(--tl-text-muted)]">
                {t('seeder.modes.offlineDesc')}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMode('ai')}
            className={cn(
              'tl-pressable flex items-start gap-3 rounded-xl border p-3 text-left cursor-pointer',
              mode === 'ai'
                ? 'border-[var(--tl-accent)] bg-[var(--tl-accent-soft)]'
                : 'border-[var(--tl-border)] bg-[var(--tl-bg-panel)] hover:border-[var(--tl-border-strong)]',
            )}
          >
            <Bot className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
            <div className="space-y-0.5">
              <div className="text-xs font-semibold">{t('seeder.modes.aiTitle')}</div>
              <div className="text-[11px] text-[var(--tl-text-muted)]">
                {t('seeder.modes.aiDesc')}
              </div>
            </div>
          </button>
        </div>

        {/* AI Context Input (when AI mode selected) */}
        {mode === 'ai' && (
          <div className="rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-3.5 space-y-2.5">
            {!hasAiKey ? (
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-amber-400">{t('seeder.aiNoKeyHint')}</span>
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={() => {
                    setSettingsTab('ai');
                    openModal('settings');
                  }}
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>{t('seeder.configureAiKey')}</span>
                </Button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="text-xs font-medium">{t('seeder.aiContextLabel')}</label>
                <input
                  type="text"
                  value={projectContext}
                  onChange={(e) => setProjectContext(e.target.value)}
                  placeholder={t('seeder.aiContextPlaceholder')}
                  className="w-full rounded-lg border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-3 py-2 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
                />
              </div>
            )}
          </div>
        )}

        {/* Quick Presets + Locale + Recreate Switch */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[var(--tl-text-muted)] mr-1">
              {t('seeder.quickPresets')}:
            </span>
            {ROW_PRESETS.map((n) => (
              <Button
                key={n}
                variant="secondary"
                size="xs"
                onClick={() => applyUniformPreset(n)}
                className="font-mono tabular-nums"
              >
                {n.toLocaleString()}
              </Button>
            ))}
            <Button variant="outline" size="xs" onClick={applySmartProportional}>
              <Sparkles className="h-3 w-3 text-[var(--tl-accent-text)]" />
              <span>{t('seeder.smartRatio')}</span>
            </Button>
          </div>

          <div className="flex items-center gap-3">
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as Language)}
              className="rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2 py-1 text-xs"
            >
              <option value="vi">Tiếng Việt (vi)</option>
              <option value="en">English (en)</option>
            </select>

            <label className="flex items-center gap-2 text-[11px] text-[var(--tl-text-muted)]">
              <Switch checked={recreateTables} onChange={setRecreateTables} />
              <span>{t('seeder.resetBeforeSeed')}</span>
            </label>
          </div>
        </div>

        {/* Per-Table Row Configurator (Topological Order) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--tl-text-muted)]">
            <span>{t('seeder.tableOrderHeading')}</span>
            <span className="font-mono tabular-nums">
              {t('seeder.totalRowsLabel', { total: totalRows.toLocaleString() })}
            </span>
          </div>

          <div className="divide-y divide-[var(--tl-border)] rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] overflow-hidden">
            {orderedTables.map((table, idx) => {
              const parentNames = schema.relations
                .filter((r) => r.sourceTableId === table.id && r.targetTableId !== table.id)
                .map((r) => tableNameById.get(r.targetTableId))
                .filter((n): n is string => Boolean(n));
              const isPreviewing = previewTableId === table.id;

              return (
                <div
                  key={table.id}
                  className={cn(
                    'flex items-center justify-between gap-3 px-3.5 py-2 text-xs',
                    isPreviewing && 'bg-[var(--tl-accent-soft)]/50',
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--tl-bg-panel)] border border-[var(--tl-border)] font-mono text-[10px] tabular-nums text-[var(--tl-text-muted)]">
                      {idx + 1}
                    </span>
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: table.color }}
                    />
                    <span className="font-mono font-medium truncate">{table.name}</span>
                    {parentNames.length > 0 && (
                      <span className="hidden sm:inline-flex items-center gap-1 rounded bg-[var(--tl-bg-panel)] px-1.5 py-0.5 font-mono text-[10px] text-cyan-400">
                        <GitFork className="h-2.5 w-2.5" />
                        {parentNames.join(', ')}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant={isPreviewing ? 'secondary' : 'ghost'}
                      size="xs"
                      onClick={() => setPreviewTableId(table.id)}
                      title={t('seeder.previewSample')}
                    >
                      <Eye className="h-3 w-3" />
                    </Button>
                    <input
                      type="number"
                      min={0}
                      max={20000}
                      value={rowCounts[table.id] ?? 0}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(20000, Number(e.target.value) || 0));
                        setRowCounts((prev) => ({ ...prev, [table.id]: val }));
                      }}
                      className="w-24 rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1 text-right font-mono text-xs tabular-nums focus:border-[var(--tl-accent)] focus:outline-none"
                    />
                    <span className="w-9 text-[10px] text-[var(--tl-text-subtle)]">rows</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live 3-Row Sample Preview */}
        {previewRows && previewRows.rows.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--tl-text-muted)]">
              {t('seeder.previewHeading', { table: previewRows.tableName })}
            </div>
            <div className="overflow-x-auto rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg)]">
              <table className="w-full border-collapse text-left font-mono text-[11px] tabular-nums">
                <thead className="bg-[var(--tl-bg-panel)]">
                  <tr>
                    {previewRows.columns.map((c) => (
                      <th
                        key={c}
                        className="border-b border-r border-[var(--tl-border)] px-2.5 py-1.5 font-semibold text-[var(--tl-text-muted)] whitespace-nowrap"
                      >
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--tl-border)]/60">
                  {previewRows.rows.map((r, i) => (
                    <tr key={i}>
                      {previewRows.columns.map((c) => (
                        <td
                          key={c}
                          className="max-w-[200px] truncate border-r border-[var(--tl-border)]/60 px-2.5 py-1 text-[var(--tl-text)]"
                        >
                          {serializeCellValue(r[c])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal Footer */}
      <div className="flex items-center justify-between border-t border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-5 py-3">
        <span className="text-[11px] text-[var(--tl-text-muted)] font-mono tabular-nums">
          Engine: {schema.engine.toUpperCase()} · {orderedTables.length} tables ·{' '}
          {totalRows.toLocaleString()} rows
        </span>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={closeModal} disabled={seeding}>
            {t('seeder.cancel')}
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => void handleRunSeed()}
            disabled={seeding || totalRows === 0 || (mode === 'ai' && !hasAiKey)}
          >
            {seeding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <DatabaseZap className="h-3.5 w-3.5" />
            )}
            <span>{t('seeder.runSeed', { total: totalRows.toLocaleString() })}</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}
