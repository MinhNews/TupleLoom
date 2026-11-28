import { describe, expect, it } from 'vitest';
import { topologicalSortTables } from '../src/core/graph/topologicalSort';
import { createStarterSchema } from '../src/core/templates/starterSchema';

describe('topologicalSortTables (Kahn Algorithm)', () => {
  it('places parent tables before child tables in the starter e-commerce schema', () => {
    const schema = createStarterSchema();
    const result = topologicalSortTables(schema.tables, schema.relations);

    expect(result.hasCycle).toBe(false);
    expect(result.cycleTableIds).toEqual([]);

    const names = result.orderedTables.map((t) => t.name);
    expect(names.indexOf('users')).toBeLessThan(names.indexOf('orders'));
    expect(names.indexOf('categories')).toBeLessThan(names.indexOf('products'));
    expect(names.indexOf('orders')).toBeLessThan(names.indexOf('order_items'));
    expect(names.indexOf('products')).toBeLessThan(names.indexOf('order_items'));
  });

  it('allows self-referencing foreign keys without false cycle detection', () => {
    const schema = createStarterSchema();
    const catTable = schema.tables.find((t) => t.id === 'tbl_categories');
    expect(catTable).toBeDefined();

    const result = topologicalSortTables(schema.tables, [
      ...schema.relations,
      {
        id: 'rel_self_cat',
        sourceTableId: 'tbl_categories',
        sourceColumnId: 'col_cat_id',
        targetTableId: 'tbl_categories',
        targetColumnId: 'col_cat_id',
        cardinality: 'N-1',
        onDelete: 'SET NULL',
        onUpdate: 'NO ACTION',
      },
    ]);

    expect(result.hasCycle).toBe(false);
  });

  it('detects circular dependencies between distinct tables and preserves all tables', () => {
    const tables = [
      { id: 'a', name: 'a', color: '#000', position: { x: 0, y: 0 }, columns: [], indexes: [] },
      { id: 'b', name: 'b', color: '#000', position: { x: 0, y: 0 }, columns: [], indexes: [] },
    ];
    const relations = [
      {
        id: 'r1',
        sourceTableId: 'a',
        sourceColumnId: 'c1',
        targetTableId: 'b',
        targetColumnId: 'c2',
        cardinality: '1-1' as const,
        onDelete: 'NO ACTION' as const,
        onUpdate: 'NO ACTION' as const,
      },
      {
        id: 'r2',
        sourceTableId: 'b',
        sourceColumnId: 'c2',
        targetTableId: 'a',
        targetColumnId: 'c1',
        cardinality: '1-1' as const,
        onDelete: 'NO ACTION' as const,
        onUpdate: 'NO ACTION' as const,
      },
    ];

    const result = topologicalSortTables(tables, relations);
    expect(result.hasCycle).toBe(true);
    expect(result.cycleTableIds).toEqual(['a', 'b']);
    expect(result.orderedTables).toHaveLength(2);
  });
});
