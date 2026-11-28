import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Loader2,
  Play,
  ShieldAlert,
  ShieldCheck,
  Wand2,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import {
  applyLintQuickFix,
  lintSchema,
  type SchemaLintIssue,
} from '@/core/analyzer/schemaLinter';
import { engineManager, type DryRunReport } from '@/engines/EngineManager';
import { useCollabStore } from '@/stores/useCollabStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';

export function SchemaLinterPanel() {
  const { t } = useTranslation();
  const schema = useSchemaStore((s) => s.schema);
  const applyFixedSchema = useSchemaStore((s) => s.applyFixedSchema);
  const selectTable = useSchemaStore((s) => s.selectTable);
  const selectRelation = useSchemaStore((s) => s.selectRelation);
  const setMainTab = useUiStore((s) => s.setMainTab);
  const pushToast = useUiStore((s) => s.pushToast);
  const isReadOnly = useCollabStore((s) => s.myRole === 'viewer');

  const [dryRunResult, setDryRunResult] = useState<DryRunReport | null>(null);
  const [runningDryRun, setRunningDryRun] = useState(false);

  // Clear stale Dry-Run banner whenever schema or engine changes
  useEffect(() => {
    setDryRunResult(null);
  }, [schema]);

  const issues = useMemo(() => lintSchema(schema), [schema]);
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');

  const handleQuickFix = (issue: SchemaLintIssue) => {
    if (isReadOnly) return;
    const fixed = applyLintQuickFix(schema, issue);
    applyFixedSchema(fixed);
    setDryRunResult(null);
    pushToast(t('linter.quickFixApplied', { fix: issue.fixLabel ?? issue.code }), 'success');
  };

  const handleFocusOnErd = (issue: SchemaLintIssue) => {
    if (issue.relationId) {
      selectRelation(issue.relationId);
    } else if (issue.tableId) {
      selectTable(issue.tableId);
    }
    setMainTab('erd');
  };

  const handleRunDryRun = async () => {
    setRunningDryRun(true);
    try {
      const target: 'postgresql' | 'sqlite' =
        schema.engine === 'sqlite' ? 'sqlite' : 'postgresql';
      const report = await engineManager.dryRunSchemaDdl(schema, target);
      setDryRunResult(report);
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : String(err), 'warning');
    } finally {
      setRunningDryRun(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Top 3-Tier Safety Net Summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] p-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {errors.length === 0 ? (
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-rose-400" />
            )}
            <h1 className="text-sm font-semibold tracking-[-0.02em]">{t('linter.title')}</h1>
          </div>
          <p className="text-xs text-[var(--tl-text-muted)] max-w-[65ch] leading-relaxed">
            {t('linter.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-2 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-3 py-1.5 font-mono text-xs tabular-nums">
            <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
              <XCircle className="h-3.5 w-3.5" />
              {errors.length} {t('linter.errorsLabel')}
            </span>
            <span className="text-[var(--tl-border-strong)]">·</span>
            <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5" />
              {warnings.length} {t('linter.warningsLabel')}
            </span>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => void handleRunDryRun()}
            disabled={runningDryRun}
          >
            {runningDryRun ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
            <span>{t('linter.dryRunBtn')}</span>
          </Button>
        </div>
      </div>

      {/* Tier 3 WASM Dry-Run Result Banner */}
      {dryRunResult && (
        <div
          className={cn(
            'flex items-start gap-3 rounded-xl border p-3.5 text-xs',
            dryRunResult.ok
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-300',
          )}
        >
          {dryRunResult.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
          )}
          <div className="space-y-0.5 min-w-0">
            <div className="font-semibold">
              {dryRunResult.ok
                ? t('linter.dryRunOk', {
                    engine: dryRunResult.engine.toUpperCase(),
                    count: dryRunResult.statementsChecked,
                    ms: dryRunResult.durationMs,
                  })
                : t('linter.dryRunFail', { engine: dryRunResult.engine.toUpperCase() })}
            </div>
            {dryRunResult.error && (
              <pre className="font-mono text-[11px] whitespace-pre-wrap opacity-90">
                {dryRunResult.error}
              </pre>
            )}
          </div>
        </div>
      )}

      {/* Issues List */}
      {issues.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/5 py-12 text-center space-y-2">
          <CheckCircle2 className="h-9 w-9 text-emerald-400" />
          <div className="text-sm font-semibold text-emerald-400">{t('linter.allCleanTitle')}</div>
          <p className="text-xs text-[var(--tl-text-muted)] max-w-md">{t('linter.allCleanDesc')}</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {issues.map((issue) => (
            <div
              key={issue.id}
              className={cn(
                'flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border bg-[var(--tl-bg-elevated)] p-3.5',
                issue.severity === 'error'
                  ? 'border-rose-500/40'
                  : 'border-amber-500/35',
              )}
            >
              <div className="flex items-start gap-3 min-w-0">
                {issue.severity === 'error' ? (
                  <XCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
                )}
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--tl-text)]">
                      {issue.title}
                    </span>
                    <span
                      className={cn(
                        'rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase',
                        issue.severity === 'error'
                          ? 'bg-rose-500/15 text-rose-400'
                          : 'bg-amber-500/15 text-amber-400',
                      )}
                    >
                      {issue.severity === 'error' ? t('linter.blocking') : t('linter.advisory')}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--tl-text-muted)] leading-relaxed">
                    {issue.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {(issue.tableId || issue.relationId) && (
                  <Button variant="ghost" size="xs" onClick={() => handleFocusOnErd(issue)}>
                    <Crosshair className="h-3.5 w-3.5" />
                    <span>{t('linter.focusErd')}</span>
                  </Button>
                )}
                {issue.fixKind && !isReadOnly && (
                  <Button
                    variant={issue.severity === 'error' ? 'primary' : 'secondary'}
                    size="xs"
                    onClick={() => handleQuickFix(issue)}
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    <span>{issue.fixLabel ?? t('linter.quickFix')}</span>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
