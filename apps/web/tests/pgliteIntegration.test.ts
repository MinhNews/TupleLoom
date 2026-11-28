import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { generateSchemaDdl } from '../src/core/sql/ddlGenerator';
import { createStarterSchema } from '../src/core/templates/starterSchema';
import { generateStarterDemoSeedSql } from '../src/core/templates/starterSeedSql';
import { PGliteAdapter } from '../src/engines/PGliteAdapter';

describe('PGliteAdapter real PostgreSQL WASM execution', () => {
  const adapter = new PGliteAdapter();

  beforeAll(async () => {
    const info = await adapter.init();
    expect(info.version.toLowerCase()).toContain('postgresql');
  }, 30000);

  afterAll(async () => {
    await adapter.dispose();
  });

  it('executes generated starter DDL, seeds demo rows, and runs a multi-table JOIN query', async () => {
    const schema = createStarterSchema();
    const ddl = generateSchemaDdl(schema, 'postgresql');
    const seed = generateStarterDemoSeedSql('postgresql');

    await adapter.executeScript(ddl);
    await adapter.executeScript(seed);

    const joinRes = await adapter.executeStatement(`
      SELECT
        u.full_name,
        COUNT(o.id)::int AS total_orders,
        COALESCE(SUM(o.total_amount), 0)::float AS lifetime_spend
      FROM users u
      LEFT JOIN orders o ON o.user_id = u.id
      GROUP BY u.id, u.full_name
      ORDER BY lifetime_spend DESC;
    `);

    expect(joinRes.columns).toEqual(['full_name', 'total_orders', 'lifetime_spend']);
    expect(joinRes.rowCount).toBe(4);
    expect(joinRes.rows[0]?.full_name).toBe('Trần Khánh Linh');
    expect(joinRes.rows[0]?.lifetime_spend).toBe(1688);
    expect(joinRes.rows[1]?.full_name).toBe('Nguyễn Nhật Minh');
    expect(joinRes.rows[1]?.total_orders).toBe(2);
  });
});
