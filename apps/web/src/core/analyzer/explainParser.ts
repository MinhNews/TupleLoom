import type { EngineType } from '@tupleloom/shared';

export interface IndexRecommendation {
  tableName: string;
  columnName: string;
  indexName: string;
  sql: string;
  reason: string;
}

export interface ExplainPlanNode {
  id: string;
  nodeType: string;
  relationName?: string;
  indexName?: string;
  filter?: string;
  startupCost?: number;
  totalCost?: number;
  actualTimeMs?: number;
  actualRows?: number;
  planRows?: number;
  isSeqScanWarning: boolean;
  children: ExplainPlanNode[];
}

export interface ParsedExplainReport {
  engine: EngineType;
  sql: string;
  planningTimeMs?: number;
  executionTimeMs?: number;
  root: ExplainPlanNode;
  recommendations: IndexRecommendation[];
  rawText: string;
}

interface RawPgPlanNode {
  'Node Type'?: string;
  'Relation Name'?: string;
  'Index Name'?: string;
  Filter?: string;
  'Startup Cost'?: number;
  'Total Cost'?: number;
  'Actual Total Time'?: number;
  'Actual Rows'?: number;
  'Plan Rows'?: number;
  Plans?: RawPgPlanNode[];
}

/**
 * Parses PostgreSQL `EXPLAIN (ANALYZE, FORMAT JSON)` output into a visual tree
 * and generates actionable CREATE INDEX recommendations for filtered Seq Scans.
 */
export function parsePostgresExplainJson(
  sql: string,
  rawJson: unknown,
): ParsedExplainReport {
  const payload = typeof rawJson === 'string' ? (JSON.parse(rawJson) as unknown) : rawJson;
  const top = Array.isArray(payload) ? (payload[0] as Record<string, unknown>) : (payload as Record<string, unknown>);
  const rawPlan = (top?.Plan ?? {}) as RawPgPlanNode;

  const recommendations: IndexRecommendation[] = [];
  const seenRecKeys = new Set<string>();
  let nodeCounter = 0;

  const convert = (raw: RawPgPlanNode): ExplainPlanNode => {
    nodeCounter++;
    const nodeType = raw['Node Type'] ?? 'Plan Node';
    const relationName = raw['Relation Name'];
    const filter = raw.Filter;
    const isSeqScan = nodeType === 'Seq Scan';
    const actualRows = raw['Actual Rows'];
    const isSeqScanWarning = isSeqScan && (Boolean(filter) || (actualRows ?? 0) >= 50);

    if (isSeqScan && relationName && filter) {
      // Strip PostgreSQL type casts like (status)::text before extracting column identifier
      const uncast = filter.replace(/::[a-zA-Z_][a-zA-Z0-9_]*/g, '');
      const colMatch =
        /\(+([a-zA-Z_][a-zA-Z0-9_]*)\)*\s*(?:=|>|<|>=|<=|IN|LIKE|ILIKE)/i.exec(uncast);
      const colName = colMatch?.[1];
      if (colName && !seenRecKeys.has(`${relationName}.${colName}`)) {
        seenRecKeys.add(`${relationName}.${colName}`);
        const indexName = `idx_${relationName}_${colName}`;
        recommendations.push({
          tableName: relationName,
          columnName: colName,
          indexName,
          sql: `CREATE INDEX IF NOT EXISTS "${indexName}" ON "${relationName}" ("${colName}");`,
          reason: `Sequential Scan with Filter ${filter} on "${relationName}"`,
        });
      }
    }

    return {
      id: `pg_node_${nodeCounter}`,
      nodeType,
      relationName,
      indexName: raw['Index Name'],
      filter,
      startupCost: raw['Startup Cost'],
      totalCost: raw['Total Cost'],
      actualTimeMs: raw['Actual Total Time'],
      actualRows,
      planRows: raw['Plan Rows'],
      isSeqScanWarning,
      children: (raw.Plans ?? []).map(convert),
    };
  };

  return {
    engine: 'postgresql',
    sql,
    planningTimeMs: typeof top?.['Planning Time'] === 'number' ? top['Planning Time'] : undefined,
    executionTimeMs:
      typeof top?.['Execution Time'] === 'number' ? top['Execution Time'] : undefined,
    root: convert(rawPlan),
    recommendations,
    rawText: JSON.stringify(payload, null, 2),
  };
}

/**
 * Parses SQLite `EXPLAIN QUERY PLAN` rows into the same normalized visual Explain tree.
 */
export function parseSqliteExplainRows(
  sql: string,
  rows: Record<string, unknown>[],
  executionTimeMs: number,
): ParsedExplainReport {
  const recommendations: IndexRecommendation[] = [];
  const seenRecKeys = new Set<string>();
  const IGNORED_PSEUDO_TABLES = new Set(['SUBQUERY', 'CONSTANT', 'CO-ROUTINE', 'COMPOUND', 'MATERIALIZE']);

  // Parse simple table -> alias mapping from FROM/JOIN clauses
  const aliasToTable = new Map<string, string>();
  const tableRefRegex = /\b(?:FROM|JOIN)\s+"?([A-Za-z_][A-Za-z0-9_]*)"?(?:\s+(?:AS\s+)?([A-Za-z_][A-Za-z0-9_]*))?/gi;
  let tm: RegExpExecArray | null;
  while ((tm = tableRefRegex.exec(sql)) !== null) {
    const tbl = tm[1]!;
    const alias = tm[2];
    aliasToTable.set(tbl.toLowerCase(), tbl);
    if (alias && !/^(WHERE|ON|JOIN|INNER|LEFT|RIGHT|GROUP|ORDER|LIMIT|SET)$/i.test(alias)) {
      aliasToTable.set(alias.toLowerCase(), tbl);
    }
  }

  const children: ExplainPlanNode[] = rows.map((row, idx) => {
    const detail = String(row.detail ?? Object.values(row).join(' '));
    const isScan = /\bSCAN\b/i.test(detail) && !/\bUSING.*INDEX\b/i.test(detail);
    const tblMatch = /\b(?:SCAN|SEARCH)\s+(?:TABLE\s+)?([A-Za-z_][A-Za-z0-9_]*)/i.exec(detail);
    const rawRel = tblMatch?.[1];
    const relationName =
      rawRel && !IGNORED_PSEUDO_TABLES.has(rawRel.toUpperCase()) ? rawRel : undefined;

    if (isScan && relationName) {
      const whereMatch =
        /WHERE\s+(?:([a-zA-Z_][a-zA-Z0-9_]*)\.)?"?([a-zA-Z_][a-zA-Z0-9_]*)"?\s*=/i.exec(sql);
      const qualifier = whereMatch?.[1]?.toLowerCase();
      const colName = whereMatch?.[2];
      const matchesTable =
        !qualifier
          ? aliasToTable.size <= 1
          : (aliasToTable.get(qualifier)?.toLowerCase() ?? qualifier) === relationName.toLowerCase();

      if (colName && matchesTable) {
        const indexName = `idx_${relationName}_${colName}`;
        if (!seenRecKeys.has(indexName)) {
          seenRecKeys.add(indexName);
          recommendations.push({
            tableName: relationName,
            columnName: colName,
            indexName,
            sql: `CREATE INDEX IF NOT EXISTS "${indexName}" ON "${relationName}" ("${colName}");`,
            reason: `Full table SCAN on "${relationName}" (${detail})`,
          });
        }
      }
    }

    return {
      id: `sq_node_${idx + 1}`,
      nodeType: isScan ? 'Full Table Scan' : 'Index Search / Operation',
      relationName,
      filter: detail,
      isSeqScanWarning: isScan,
      children: [],
    };
  });

  return {
    engine: 'sqlite',
    sql,
    executionTimeMs,
    root: {
      id: 'sq_root',
      nodeType: 'SQLite Query Plan',
      actualTimeMs: executionTimeMs,
      isSeqScanWarning: children.some((c) => c.isSeqScanWarning),
      children,
    },
    recommendations,
    rawText: rows.map((r) => String(r.detail ?? JSON.stringify(r))).join('\n'),
  };
}
