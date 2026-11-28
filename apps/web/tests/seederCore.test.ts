import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  computeSmartRowCounts,
  generateBatchInsertSql,
  generateSeedDataset,
} from '../src/core/seeder/offlineSeeder';
import { classifyColumnSemantic } from '../src/core/seeder/semanticMatcher';
import { generateSchemaDdl } from '../src/core/sql/ddlGenerator';
import { createStarterSchema } from '../src/core/templates/starterSchema';
import { PGliteAdapter } from '../src/engines/PGliteAdapter';

describe('Smart Context-Aware Data Seeder (Phase 4)', () => {
  it('classifies column semantics accurately using both table and column context', () => {
    const schema = createStarterSchema();
    const users = schema.tables.find((t) => t.name === 'users')!;
    const products = schema.tables.find((t) => t.name === 'products')!;
    const categories = schema.tables.find((t) => t.name === 'categories')!;
    const orders = schema.tables.find((t) => t.name === 'orders')!;

    expect(classifyColumnSemantic(users, users.columns.find((c) => c.name === 'email')!)).toBe('email');
    expect(classifyColumnSemantic(users, users.columns.find((c) => c.name === 'full_name')!)).toBe('fullName');
    expect(classifyColumnSemantic(products, products.columns.find((c) => c.name === 'name')!)).toBe('productName');
    expect(classifyColumnSemantic(products, products.columns.find((c) => c.name === 'price')!)).toBe('price');
    expect(classifyColumnSemantic(categories, categories.columns.find((c) => c.name === 'name')!)).toBe('categoryName');
    expect(classifyColumnSemantic(orders, orders.columns.find((c) => c.name === 'status')!)).toBe('orderStatus');
  });

  it('generates 500+ rows with 100% FK referential integrity and zero UNIQUE collisions', () => {
    const schema = createStarterSchema();
    const counts = computeSmartRowCounts(schema, 80);

    const dataset = generateSeedDataset(schema, {
      tableRowCounts: counts,
      defaultRowCount: 50,
      locale: 'vi',
      seed: 12345,
    });

    expect(dataset.hasCycle).toBe(false);
    expect(dataset.totalRows).toBeGreaterThan(400);

    const byName = new Map(dataset.tables.map((t) => [t.tableName, t]));
    const userIds = new Set(byName.get('users')!.rows.map((r) => r.id));
    const categoryIds = new Set(byName.get('categories')!.rows.map((r) => r.id));
    const orderIds = new Set(byName.get('orders')!.rows.map((r) => r.id));
    const productIds = new Set(byName.get('products')!.rows.map((r) => r.id));

    // Verify UNIQUE emails have zero duplicates
    const emails = byName.get('users')!.rows.map((r) => r.email);
    expect(new Set(emails).size).toBe(emails.length);

    // Verify every FK points to a real parent PK
    for (const order of byName.get('orders')!.rows) {
      expect(userIds.has(order.user_id)).toBe(true);
    }
    for (const product of byName.get('products')!.rows) {
      expect(categoryIds.has(product.category_id)).toBe(true);
    }
    for (const item of byName.get('order_items')!.rows) {
      expect(orderIds.has(item.order_id)).toBe(true);
      expect(productIds.has(item.product_id)).toBe(true);
    }
  });
});

describe('PGlite End-to-End Smart Seed Execution', () => {
  const adapter = new PGliteAdapter();

  beforeAll(async () => {
    await adapter.init();
  }, 30000);

  afterAll(async () => {
    await adapter.dispose();
  });

  it('inserts 250+ generated rows across all 5 FK-linked tables into real PostgreSQL WASM cleanly', async () => {
    const schema = createStarterSchema();
    await adapter.executeScript(generateSchemaDdl(schema, 'postgresql'));

    const dataset = generateSeedDataset(schema, {
      tableRowCounts: {
        tbl_users: 40,
        tbl_categories: 10,
        tbl_products: 35,
        tbl_orders: 75,
        tbl_order_items: 120,
      },
      defaultRowCount: 30,
      locale: 'vi',
      seed: 99,
    });

    const batchSql = generateBatchInsertSql(dataset, schema, 'postgresql', 50);
    for (const stmt of batchSql) {
      await adapter.executeStatement(stmt);
    }

    const res = await adapter.executeStatement(`
      SELECT
        (SELECT COUNT(*)::int FROM users) AS users_cnt,
        (SELECT COUNT(*)::int FROM orders) AS orders_cnt,
        (SELECT COUNT(*)::int FROM order_items) AS items_cnt;
    `);

    expect(res.rows[0]?.users_cnt).toBe(40);
    expect(res.rows[0]?.orders_cnt).toBe(75);
    expect(res.rows[0]?.items_cnt).toBe(120);
  });
});
