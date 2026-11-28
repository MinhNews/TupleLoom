import type { EngineType } from '@tupleloom/shared';

/**
 * Generates compact, referentially valid demo seed rows for the starter E-Commerce schema
 * so users can immediately run JOIN & aggregation queries on PostgreSQL, SQLite, and DuckDB.
 */
export function generateStarterDemoSeedSql(engine: EngineType): string {
  // Compatible across PostgreSQL, SQLite, and DuckDB
  const ts = (iso: string) => (engine === 'sqlite' ? `'${iso}'` : `TIMESTAMP '${iso}'`);

  return [
    `INSERT INTO "users" ("id", "email", "full_name", "created_at") VALUES
      ('11111111-1111-4111-8111-111111111101', 'minh.nguyen@tupleloom.dev', 'Nguyễn Nhật Minh', ${ts('2026-10-01 08:15:00')}),
      ('11111111-1111-4111-8111-111111111102', 'linh.tran@tupleloom.dev', 'Trần Khánh Linh', ${ts('2026-10-12 14:30:00')}),
      ('11111111-1111-4111-8111-111111111103', 'alex.chen@tupleloom.dev', 'Alex Chen', ${ts('2026-11-02 09:45:00')}),
      ('11111111-1111-4111-8111-111111111104', 'ha.le@tupleloom.dev', 'Lê Thu Hà', ${ts('2026-11-15 19:10:00')});`,

    `INSERT INTO "categories" ("id", "name", "slug") VALUES
      (1, 'Keyboards & Input', 'keyboards-input'),
      (2, 'Displays & Monitors', 'displays-monitors'),
      (3, 'Audio & Acoustics', 'audio-acoustics');`,

    `INSERT INTO "products" ("id", "category_id", "name", "price", "stock_qty") VALUES
      ('22222222-2222-4222-8222-222222222201', 1, 'LoomKey 75 Mechanical', 189.00, 42),
      ('22222222-2222-4222-8222-222222222202', 1, 'Precision Trackpad Pro', 129.50, 18),
      ('22222222-2222-4222-8222-222222222203', 2, 'StudioDisplay 27 5K', 1499.00, 7),
      ('22222222-2222-4222-8222-222222222204', 3, 'Reference Studio Headphones', 349.00, 25);`,

    `INSERT INTO "orders" ("id", "user_id", "status", "total_amount", "created_at") VALUES
      ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111101', 'completed', 538.00, ${ts('2026-11-18 10:20:00')}),
      ('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111102', 'completed', 1688.00, ${ts('2026-11-20 16:05:00')}),
      ('33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111103', 'processing', 259.00, ${ts('2026-11-24 11:40:00')}),
      ('33333333-3333-4333-8333-333333333304', '11111111-1111-4111-8111-111111111101', 'pending', 349.00, ${ts('2026-11-26 21:15:00')});`,

    `INSERT INTO "order_items" ("id", "order_id", "product_id", "quantity", "unit_price") VALUES
      (1, '33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201', 1, 189.00),
      (2, '33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222204', 1, 349.00),
      (3, '33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222203', 1, 1499.00),
      (4, '33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222201', 1, 189.00),
      (5, '33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222202', 2, 129.50),
      (6, '33333333-3333-4333-8333-333333333304', '22222222-2222-4222-8222-222222222204', 1, 349.00);`,
  ].join('\n\n');
}
