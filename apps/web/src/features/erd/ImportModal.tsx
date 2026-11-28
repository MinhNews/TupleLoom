import { Database, Download, FileCode2, FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { computeAutoLayout } from '@/core/layout/autoLayout';
import { parseSqlToSchema } from '@/core/sql/ddlParser';
import { engineManager } from '@/engines/EngineManager';
import { useEngineStore } from '@/stores/useEngineStore';
import { useQueryStore } from '@/stores/useQueryStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';

type ImportTab = 'sql' | 'sqlite' | 'duckdb';

const SAMPLE_SQL = `CREATE TABLE authors (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE
);

CREATE TABLE books (
  id SERIAL PRIMARY KEY,
  author_id INTEGER NOT NULL REFERENCES authors(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  price DECIMAL(10, 2) NOT NULL DEFAULT 0,
  published_at DATE
);

CREATE INDEX idx_books_author ON books (author_id);`;

export function ImportModal() {
  const { t } = useTranslation();
  const activeModal = useUiStore((s) => s.activeModal);
  const closeModal = useUiStore((s) => s.closeModal);
  const setMainTab = useUiStore((s) => s.setMainTab);
  const setBottomTab = useUiStore((s) => s.setBottomTab);
  const pushToast = useUiStore((s) => s.pushToast);

  const schema = useSchemaStore((s) => s.schema);
  const setEngine = useSchemaStore((s) => s.setEngine);
  const replaceSchemaContent = useSchemaStore((s) => s.replaceSchemaContent);
  const mergeSchemaContent = useSchemaStore((s) => s.mergeSchemaContent);
  const addTable = useSchemaStore((s) => s.addTable);

  const layoutDirection = useSettingsStore((s) => s.settings.canvas.autoLayoutDirection);
  const syncSchema = useEngineStore((s) => s.syncSchema);
  const runSql = useEngineStore((s) => s.runSql);
  const setSql = useQueryStore((s) => s.setSql);

  const [tab, setTab] = useState<ImportTab>('sql');
  const [sqlInput, setSqlInput] = useState(SAMPLE_SQL);
  const [busy, setBusy] = useState(false);

  const parsedPreview = useMemo(() => parseSqlToSchema(sqlInput), [sqlInput]);

  const handleApplySql = async (mode: 'replace' | 'merge') => {
    if (parsedPreview.tables.length === 0) {
      pushToast(t('importModal.noTablesDetected'), 'warning');
      return;
    }

    const laidOutPositions = computeAutoLayout(
      parsedPreview.tables,
      parsedPreview.relations,
      layoutDirection,
    );
    const positionedTables = parsedPreview.tables.map((tb) => ({
      ...tb,
      position: laidOutPositions[tb.id] ?? tb.position,
    }));

    if (mode === 'replace') {
      replaceSchemaContent(positionedTables, parsedPreview.relations);
    } else {
      mergeSchemaContent(positionedTables, parsedPreview.relations);
    }

    closeModal();
    setMainTab('erd');
    pushToast(
      t('importModal.sqlImported', {
        tables: parsedPreview.tables.length,
        relations: parsedPreview.relations.length,
      }),
      'success',
    );

    const updatedSchema = useSchemaStore.getState().schema;
    await syncSchema(updatedSchema, { dropExisting: true, seedDemo: false });
  };

  const handleSqlFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const text = await file.text();
    setSqlInput(text);
  };

  const processSqliteFile = async (file: File) => {
    setBusy(true);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const { tables, relations } = await engineManager.importSqliteBinary(buf);
      if (tables.length === 0) {
        pushToast(t('importModal.noTablesDetected'), 'warning');
        return;
      }
      setEngine('sqlite');
      const positions = computeAutoLayout(tables, relations, layoutDirection);
      const positioned = tables.map((tb) => ({ ...tb, position: positions[tb.id] ?? tb.position }));
      replaceSchemaContent(positioned, relations, file.name.replace(/\.(sqlite3?|db)$/i, ''));
      closeModal();
      setMainTab('erd');
      pushToast(
        t('importModal.sqliteImported', { name: file.name, tables: tables.length }),
        'success',
      );
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : String(err), 'warning');
    } finally {
      setBusy(false);
    }
  };

  const handleSqliteUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await processSqliteFile(file);
  };

  const handleExportSqlite = async () => {
    setBusy(true);
    try {
      const syncRes = await syncSchema(
        { ...schema, engine: 'sqlite' },
        { dropExisting: schema.engine !== 'sqlite', seedDemo: false },
      );
      if (!syncRes.ok) {
        pushToast(syncRes.error ?? 'Failed to prepare SQLite export.', 'warning');
        return;
      }
      const bytes = await engineManager.exportSqliteBinary();
      if (!bytes) {
        pushToast(t('importModal.sqliteExportEmpty'), 'warning');
        return;
      }
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const blob = new Blob([copy.buffer], { type: 'application/x-sqlite3' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${schema.name.toLowerCase().replace(/\s+/g, '-')}.sqlite`;
      link.click();
      URL.revokeObjectURL(url);
      pushToast(t('importModal.sqliteExported'), 'success');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : String(err), 'warning');
    } finally {
      setBusy(false);
    }
  };

  const processDuckDbFile = async (file: File) => {
    setBusy(true);
    try {
      const isJson = file.name.toLowerCase().endsWith('.json');
      const format: 'csv' | 'json' = isJson ? 'json' : 'csv';
      const content = await file.text();
      const tableName = file.name.replace(/\.(csv|json)$/i, '').replace(/[^a-zA-Z0-9_]/g, '_');

      const { table, rowCount } = await engineManager.importFileToDuckDb(
        file.name,
        tableName,
        content,
        format,
      );
      setEngine('duckdb');
      const existing = useSchemaStore
        .getState()
        .schema.tables.find((tb) => tb.name.toLowerCase() === table.name.toLowerCase());
      if (existing) {
        useSchemaStore.getState().removeTable(existing.id);
      }
      const offset = useSchemaStore.getState().schema.tables.length;
      addTable({
        ...table,
        position: { x: 140 + (offset % 4) * 60, y: 140 + (offset % 3) * 60 },
      });

      const previewQuery = `SELECT * FROM "${table.name}" LIMIT 100;`;
      setSql(previewQuery);
      closeModal();
      setMainTab('sql');
      await runSql('duckdb', previewQuery);
      setBottomTab('results');
      pushToast(
        t('importModal.duckImported', { table: table.name, rows: rowCount }),
        'success',
      );
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : String(err), 'warning');
    } finally {
      setBusy(false);
    }
  };

  const handleDuckDbFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await processDuckDbFile(file);
  };

  return (
    <Modal
      open={activeModal === 'import'}
      onClose={closeModal}
      title={t('importModal.title')}
      subtitle={t('importModal.subtitle')}
      maxWidthClass="max-w-2xl"
    >
      <div className="border-b border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-4 pt-2 flex gap-1">
        {(
          [
            { id: 'sql', label: 'SQL DDL (.sql)', icon: <FileCode2 className="h-3.5 w-3.5" /> },
            { id: 'sqlite', label: 'SQLite (.sqlite / .db)', icon: <Database className="h-3.5 w-3.5" /> },
            { id: 'duckdb', label: 'CSV / JSON → DuckDB', icon: <FileSpreadsheet className="h-3.5 w-3.5" /> },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              'tl-pressable flex items-center gap-1.5 rounded-t-lg px-3 py-2 text-xs font-medium cursor-pointer border-b-2',
              tab === item.id
                ? 'border-[var(--tl-accent)] bg-[var(--tl-bg-elevated)] text-[var(--tl-text)]'
                : 'border-transparent text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
            )}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      <div className="p-5 space-y-4">
        {tab === 'sql' && (
          <>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--tl-text-muted)]">{t('importModal.sqlHint')}</span>
              <label className="tl-pressable inline-flex items-center gap-1.5 rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-2.5 py-1 text-xs font-medium cursor-pointer hover:bg-[var(--tl-bg-hover)]">
                <Upload className="h-3.5 w-3.5" />
                <span>{t('importModal.uploadSqlFile')}</span>
                <input
                  type="file"
                  accept=".sql,.txt"
                  className="hidden"
                  onChange={(e) => void handleSqlFileUpload(e)}
                />
              </label>
            </div>

            <textarea
              value={sqlInput}
              onChange={(e) => setSqlInput(e.target.value)}
              rows={11}
              spellCheck={false}
              className="w-full rounded-lg border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--tl-text)] focus:border-[var(--tl-accent)] focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-3.5 py-2.5 text-xs">
              <span className="font-mono tabular-nums text-[var(--tl-text-muted)]">
                {t('importModal.detectedStats', {
                  tables: parsedPreview.tables.length,
                  relations: parsedPreview.relations.length,
                })}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleApplySql('merge')}
                  disabled={parsedPreview.tables.length === 0}
                >
                  {t('importModal.mergeCanvas')}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void handleApplySql('replace')}
                  disabled={parsedPreview.tables.length === 0}
                >
                  {t('importModal.replaceCanvas')}
                </Button>
              </div>
            </div>
          </>
        )}

        {tab === 'sqlite' && (
          <div className="space-y-4">
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (busy) return;
                const file = e.dataTransfer.files?.[0];
                if (file) void processSqliteFile(file);
              }}
              className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] p-8 text-center cursor-pointer hover:border-[var(--tl-accent)]"
            >
              {busy ? (
                <Loader2 className="h-7 w-7 animate-spin text-[var(--tl-accent-text)]" />
              ) : (
                <Database className="h-7 w-7 text-emerald-400" />
              )}
              <div className="text-xs font-semibold">{t('importModal.sqliteDropTitle')}</div>
              <p className="text-[11px] text-[var(--tl-text-muted)] max-w-md">
                {t('importModal.sqliteDropDesc')}
              </p>
              <input
                type="file"
                accept=".sqlite,.sqlite3,.db"
                className="hidden"
                onChange={(e) => void handleSqliteUpload(e)}
                disabled={busy}
              />
            </label>

            <div className="flex items-center justify-between rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-3.5 text-xs">
              <div>
                <div className="font-medium">{t('importModal.sqliteExportTitle')}</div>
                <div className="text-[11px] text-[var(--tl-text-muted)]">
                  {t('importModal.sqliteExportDesc')}
                </div>
              </div>
              <Button variant="secondary" size="sm" onClick={() => void handleExportSqlite()} disabled={busy}>
                <Download className="h-3.5 w-3.5" />
                <span>{t('importModal.exportSqliteBtn')}</span>
              </Button>
            </div>
          </div>
        )}

        {tab === 'duckdb' && (
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (busy) return;
              const file = e.dataTransfer.files?.[0];
              if (file) void processDuckDbFile(file);
            }}
            className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] p-10 text-center cursor-pointer hover:border-amber-400"
          >
            {busy ? (
              <Loader2 className="h-7 w-7 animate-spin text-amber-400" />
            ) : (
              <FileSpreadsheet className="h-7 w-7 text-amber-400" />
            )}
            <div className="text-xs font-semibold">{t('importModal.duckDropTitle')}</div>
            <p className="text-[11px] text-[var(--tl-text-muted)] max-w-md">
              {t('importModal.duckDropDesc')}
            </p>
            <input
              type="file"
              accept=".csv,.json"
              className="hidden"
              onChange={(e) => void handleDuckDbFileUpload(e)}
              disabled={busy}
            />
          </label>
        )}
      </div>
    </Modal>
  );
}
