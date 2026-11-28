import type { SchemaModel } from '@tupleloom/shared';
import { describe, expect, it } from 'vitest';
import { parsePostgresExplainJson } from '../src/core/analyzer/explainParser';
import { applyLintQuickFix, lintSchema } from '../src/core/analyzer/schemaLinter';
import { diffSchemas } from '../src/core/diff/schemaDiff';
import { EXPORT_FORMATS, exportSchema } from '../src/core/exporters';
import { createStarterSchema } from '../src/core/templates/starterSchema';
import { SCHEMA_TEMPLATES } from '../src/core/templates/templates';
import { engineManager } from '../src/engines/EngineManager';
import { makeUniqueProjectName, type StoredProject } from '../src/stores/useWorkspaceStore';

describe('3-Tier Schema Guard & Quick Fixes (Phase 5)', () => {
  it('detects FK type mismatch, N-N relation, unindexed FK, and resolves them cleanly with Quick Fix', () => {
    const broken: SchemaModel = {
      id: 'test_broken',
      name: 'Broken Demo',
      engine: 'postgresql',
      tables: [
        {
          id: 't_students',
          name: 'students',
          color: '#6366f1',
          position: { x: 0, y: 0 },
          columns: [
            {
              id: 'c_sid',
              name: 'id',
              type: 'UUID',
              isPrimaryKey: true,
              isNullable: false,
              isUnique: true,
              isAutoIncrement: false,
            },
          ],
          indexes: [],
        },
        {
          id: 't_courses',
          name: 'courses',
          color: '#10b981',
          position: { x: 300, y: 0 },
          columns: [
            {
              id: 'c_cid',
              name: 'id',
              type: 'INTEGER',
              isPrimaryKey: true,
              isNullable: false,
              isUnique: true,
              isAutoIncrement: true,
            },
            {
              id: 'c_lead_student',
              name: 'lead_student_id',
              type: 'INTEGER', // Deliberate type mismatch vs UUID!
              isPrimaryKey: false,
              isNullable: false,
              isUnique: false,
              isAutoIncrement: false,
            },
          ],
          indexes: [],
        },
      ],
      relations: [
        {
          id: 'r_mismatch',
          sourceTableId: 't_courses',
          sourceColumnId: 'c_lead_student',
          targetTableId: 't_students',
          targetColumnId: 'c_sid',
          cardinality: 'N-1',
          onDelete: 'SET NULL', // Deliberate conflict with NOT NULL!
          onUpdate: 'NO ACTION',
        },
        {
          id: 'r_nn',
          sourceTableId: 't_students',
          sourceColumnId: 'c_sid',
          targetTableId: 't_courses',
          targetColumnId: 'c_cid',
          cardinality: 'N-N',
          onDelete: 'NO ACTION',
          onUpdate: 'NO ACTION',
        },
      ],
      groups: [],
      notes: [],
      updatedAt: '2026-11-27T00:00:00.000Z',
    };

    const issues = lintSchema(broken);
    const codes = issues.map((i) => i.code);
    expect(codes).toContain('FK_TYPE_MISMATCH');
    expect(codes).toContain('FK_SET_NULL_ON_NOT_NULL');
    expect(codes).toContain('MANY_TO_MANY_UNRESOLVED');
    expect(codes).toContain('UNINDEXED_FOREIGN_KEY');

    // Apply Quick Fix for FK_TYPE_MISMATCH
    const mismatchIssue = issues.find((i) => i.code === 'FK_TYPE_MISMATCH')!;
    let fixed = applyLintQuickFix(broken, mismatchIssue);
    expect(
      fixed.tables.find((t) => t.id === 't_courses')?.columns.find((c) => c.id === 'c_lead_student')
        ?.type,
    ).toBe('UUID');

    // Apply Quick Fix for N-N -> automatically creates junction table!
    const nnIssue = lintSchema(fixed).find((i) => i.code === 'MANY_TO_MANY_UNRESOLVED')!;
    fixed = applyLintQuickFix(fixed, nnIssue);
    expect(fixed.tables.some((t) => t.name === 'students_courses')).toBe(true);
    expect(lintSchema(fixed).some((i) => i.code === 'MANY_TO_MANY_UNRESOLVED')).toBe(false);
  });

  it('passes Tier 3 real PostgreSQL WASM Dry-Run for the starter schema', async () => {
    const starter = createStarterSchema();
    const report = await engineManager.dryRunSchemaDdl(starter, 'postgresql');
    expect(report.ok).toBe(true);
    expect(report.statementsChecked).toBeGreaterThanOrEqual(5);
  }, 30000);
});

describe('Multi-Dialect Exporters, Schema Diff, Templates & EXPLAIN Parser', () => {
  it('compiles starter schema cleanly to all 8 export formats', () => {
    const starter = createStarterSchema();
    for (const fmt of EXPORT_FORMATS) {
      const output = exportSchema(starter, fmt.id);
      expect(output.length).toBeGreaterThan(100);
    }

    expect(exportSchema(starter, 'mysql')).toContain('ENGINE=InnoDB');
    expect(exportSchema(starter, 'sqlserver')).toContain('UNIQUEIDENTIFIER');
    expect(exportSchema(starter, 'prisma')).toContain('model Users');
    expect(exportSchema(starter, 'drizzle')).toContain("pgTable('users'");
    expect(exportSchema(starter, 'typescript')).toContain('export interface Users');
    expect(exportSchema(starter, 'dbml')).toContain('Table users {');
  });

  it('computes accurate Schema Diff between two snapshots', () => {
    const base = createStarterSchema();
    const modified: SchemaModel = structuredClone(base);
    modified.tables.push({
      id: 'tbl_reviews',
      name: 'reviews',
      color: '#f43f5e',
      position: { x: 0, y: 0 },
      columns: [],
      indexes: [],
    });
    modified.tables[0]!.columns.push({
      id: 'col_phone',
      name: 'phone',
      type: 'VARCHAR',
      length: 20,
      isPrimaryKey: false,
      isNullable: true,
      isUnique: false,
      isAutoIncrement: false,
    });

    const diff = diffSchemas(base, modified);
    expect(diff.addedTables.map((t) => t.name)).toEqual(['reviews']);
    expect(diff.modifiedTables[0]?.tableName).toBe('users');
    expect(diff.modifiedTables[0]?.columnDiff.added[0]?.name).toBe('phone');
    expect(diff.totalChanges).toBe(2);
  });

  it('builds all real-world templates and parses PostgreSQL EXPLAIN JSON with Index recommendation', () => {
    expect(SCHEMA_TEMPLATES.length).toBeGreaterThanOrEqual(20);
    for (const tpl of SCHEMA_TEMPLATES) {
      const s = tpl.build('postgresql');
      expect(s.tables.length).toBeGreaterThanOrEqual(5);
      expect(s.relations.length).toBeGreaterThanOrEqual(4);
    }

    const sampleExplain = [
      {
        Plan: {
          'Node Type': 'Seq Scan',
          'Relation Name': 'orders',
          Filter: "((status)::text = 'completed'::text)",
          'Startup Cost': 0.0,
          'Total Cost': 25.5,
          'Actual Total Time': 1.42,
          'Actual Rows': 120,
          'Plan Rows': 100,
        },
        'Planning Time': 0.12,
        'Execution Time': 1.55,
      },
    ];

    const parsed = parsePostgresExplainJson("SELECT * FROM orders WHERE status = 'completed'", sampleExplain);
    expect(parsed.root.isSeqScanWarning).toBe(true);
    expect(parsed.recommendations).toHaveLength(1);
    expect(parsed.recommendations[0]?.sql).toContain('CREATE INDEX IF NOT EXISTS "idx_orders_status"');
  });

  it('auto-increments duplicate project names with (1), (2), ... cleanly', () => {
    const starter = createStarterSchema();
    const makeProj = (id: string, name: string): StoredProject => ({
      id,
      schema: { ...starter, id, name },
      snapshots: [],
      starred: false,
      trashed: false,
      storageMode: 'local',
      createdAt: '2026-11-27T00:00:00.000Z',
      updatedAt: '2026-11-27T00:00:00.000Z',
    });

    const existing = [
      makeProj('p1', 'Dự án Import mới'),
      makeProj('p2', 'Dự án Import mới (1)'),
    ];

    expect(makeUniqueProjectName('Dự án mới', existing)).toBe('Dự án mới');
    expect(makeUniqueProjectName('Dự án Import mới', existing)).toBe('Dự án Import mới (2)');
    expect(makeUniqueProjectName('Dự án Import mới (1)', existing)).toBe('Dự án Import mới (2)');
    // Keeping own name when renaming self should NOT append (1)
    expect(makeUniqueProjectName('Dự án Import mới', existing, 'p1')).toBe('Dự án Import mới');
  });
});
