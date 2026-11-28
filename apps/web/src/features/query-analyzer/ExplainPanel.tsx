import { AlertTriangle, CheckCircle2, Sparkles, Zap } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import type { ExplainPlanNode, IndexRecommendation } from '@/core/analyzer/explainParser';
import { engineManager } from '@/engines/EngineManager';
import { useCollabStore } from '@/stores/useCollabStore';
import { useEngineStore } from '@/stores/useEngineStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';

export function ExplainPanel() {
  const { t } = useTranslation();
  const lastExplain = useEngineStore((s) => s.lastExplain);
  const runExplain = useEngineStore((s) => s.runExplain);
  const schema = useSchemaStore((s) => s.schema);
  const addIndex = useSchemaStore((s) => s.addIndex);
  const pushToast = useUiStore((s) => s.pushToast);
  const isReadOnly = useCollabStore((s) => s.myRole === 'viewer');

  const [applyingIndex, setApplyingIndex] = useState<string | null>(null);

  if (!lastExplain) {
    return (
      <div className="flex h-full items-center justify-center p-4 text-xs text-[var(--tl-text-muted)]">
        {t('explain.emptyHint')}
      </div>
    );
  }

  const handleApplyRecommendedIndex = async (rec: IndexRecommendation) => {
    if (isReadOnly) return;
    setApplyingIndex(rec.indexName);
    try {
      // Execute directly on engine so we don't wipe the user's Results tab
      const execReport = await engineManager.executeScript(lastExplain.engine, rec.sql);
      if (execReport.error) {
        pushToast(execReport.error, 'warning');
        return;
      }

      // Mirror the new index back into ERD SchemaModel if the table/column exist
      const tbl = schema.tables.find((tb) => tb.name.toLowerCase() === rec.tableName.toLowerCase());
      const col = tbl?.columns.find((c) => c.name.toLowerCase() === rec.columnName.toLowerCase());
      if (tbl && col && !tbl.indexes.some((i) => i.name === rec.indexName)) {
        addIndex(tbl.id, {
          id: `idx_${Date.now().toString(36)}`,
          name: rec.indexName,
          columnIds: [col.id],
          isUnique: false,
        });
      }

      await runExplain(lastExplain.engine, lastExplain.sql);
      pushToast(t('explain.indexCreated', { name: rec.indexName }), 'success');
    } finally {
      setApplyingIndex(null);
    }
  };

  return (
    <div className="h-full overflow-auto p-3.5 space-y-3 text-xs">
      {/* Top Timing Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-3 py-2 font-mono text-[11px] tabular-nums">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-[var(--tl-accent-text)] uppercase">
            {lastExplain.engine}
          </span>
          {lastExplain.planningTimeMs !== undefined && (
            <span className="text-[var(--tl-text-muted)]">
              Planning: <strong className="text-[var(--tl-text)]">{lastExplain.planningTimeMs} ms</strong>
            </span>
          )}
          {lastExplain.executionTimeMs !== undefined && (
            <span className="text-[var(--tl-text-muted)]">
              Execution: <strong className="text-[var(--tl-text)]">{lastExplain.executionTimeMs} ms</strong>
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5">
          {lastExplain.recommendations.length > 0 ? (
            <span className="inline-flex items-center gap-1 text-amber-400">
              <AlertTriangle className="h-3.5 w-3.5" />
              {lastExplain.recommendations.length} {t('explain.suggestionsCount')}
            </span>
          ) : lastExplain.root.isSeqScanWarning ? (
            <span className="inline-flex items-center gap-1 text-amber-400">
              <AlertTriangle className="h-3.5 w-3.5" />
              Sequential Scan
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t('explain.optimalPlan')}
            </span>
          )}
        </span>
      </div>

      {/* 1-Click Index Recommendations */}
      {lastExplain.recommendations.length > 0 && (
        <div className="space-y-2">
          {lastExplain.recommendations.map((rec) => (
            <div
              key={rec.indexName}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-1.5 font-medium text-amber-300">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>{rec.reason}</span>
                </div>
                <code className="block font-mono text-[11px] text-[var(--tl-text)] truncate">
                  {rec.sql}
                </code>
              </div>
              {!isReadOnly && (
                <Button
                  variant="primary"
                  size="xs"
                  disabled={applyingIndex === rec.indexName}
                  onClick={() => void handleApplyRecommendedIndex(rec)}
                >
                  <Zap className="h-3 w-3" />
                  <span>{t('explain.createIndexBtn')}</span>
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Visual Plan Tree (or Raw Plan for DuckDB) */}
      {lastExplain.engine === 'duckdb' && lastExplain.rawText ? (
        <pre className="overflow-x-auto rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] p-3 font-mono text-[11px] leading-relaxed text-[var(--tl-text)]">
          {lastExplain.rawText}
        </pre>
      ) : (
        <div className="space-y-1.5">
          <PlanNodeCard node={lastExplain.root} depth={0} />
        </div>
      )}
    </div>
  );
}

function PlanNodeCard({ node, depth }: { node: ExplainPlanNode; depth: number }) {
  return (
    <div style={{ marginLeft: depth * 18 }} className="space-y-1.5">
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 font-mono text-[11px] tabular-nums',
          node.isSeqScanWarning
            ? 'border-rose-500/40 bg-rose-500/10'
            : 'border-[var(--tl-border)] bg-[var(--tl-bg-elevated)]',
        )}
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span
            className={cn(
              'font-semibold',
              node.isSeqScanWarning ? 'text-rose-400' : 'text-[var(--tl-text)]',
            )}
          >
            {node.nodeType}
          </span>
          {node.relationName && (
            <span className="rounded bg-[var(--tl-bg-panel)] border border-[var(--tl-border)] px-1.5 py-0.5 text-[10px] text-[var(--tl-accent-text)]">
              on {node.relationName}
            </span>
          )}
          {node.indexName && (
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-400">
              using {node.indexName}
            </span>
          )}
          {node.filter && (
            <span className="truncate max-w-md text-[10px] text-[var(--tl-text-muted)]">
              Filter: {node.filter}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-[10px] text-[var(--tl-text-muted)] shrink-0">
          {node.totalCost !== undefined && <span>cost: {node.totalCost}</span>}
          {node.actualRows !== undefined && <span>rows: {node.actualRows}</span>}
          {node.actualTimeMs !== undefined && (
            <span className="font-semibold text-[var(--tl-text)]">{node.actualTimeMs} ms</span>
          )}
        </div>
      </div>

      {node.children.map((child) => (
        <PlanNodeCard key={child.id} node={child} depth={depth + 1} />
      ))}
    </div>
  );
}
