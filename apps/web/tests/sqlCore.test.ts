import { describe, expect, it } from 'vitest';
import { generateDropSchemaDdl, generateSchemaDdl } from '../src/core/sql/ddlGenerator';
import { splitSqlStatements } from '../src/core/sql/querySplitter';
import { createStarterSchema } from '../src/core/templates/starterSchema';
import { rowsToCsv, rowsToJson } from '../src/utils/exportData';

describe('DDL Generator (PostgreSQL / SQLite / DuckDB)', () => {
  it('generates valid PostgreSQL DDL with SERIAL/BIGSERIAL, UUID, and ON DELETE rules', () => {
    const schema = createStarterSchema();
    const ddl = generateSchemaDdl(schema, 'postgresql');

    expect(ddl).toContain('CREATE TABLE IF NOT EXISTS "users"');
    expect(ddl).toContain('"id" SERIAL');
    expect(ddl).toContain('"id" BIGSERIAL');
    expect(ddl).toContain('ON DELETE CASCADE');
    expect(ddl).toContain('CREATE UNIQUE INDEX IF NOT EXISTS "idx_users_email"');
  });

  it('generates valid SQLite DDL with PRAGMA foreign_keys and inline AUTOINCREMENT', () => {
    const schema = createStarterSchema();
    const ddl = generateSchemaDdl(schema, 'sqlite');

    expect(ddl).toContain('PRAGMA foreign_keys = ON;');
    expect(ddl).toContain('"id" INTEGER PRIMARY KEY AUTOINCREMENT');
    expect(ddl).toContain('"email" TEXT NOT NULL UNIQUE');
  });

  it('generates clean DuckDB DDL omitting unsupported referential ON DELETE clauses', () => {
    const schema = createStarterSchema();
    const ddl = generateSchemaDdl(schema, 'duckdb');

    expect(ddl).toContain('CREATE TABLE IF NOT EXISTS "orders"');
    expect(ddl).not.toContain('ON DELETE CASCADE');
  });

  it('generates DROP TABLE statements in reverse dependency order (children first)', () => {
    const schema = createStarterSchema();
    const dropSql = generateDropSchemaDdl(schema, 'postgresql');

    expect(dropSql.indexOf('"order_items"')).toBeLessThan(dropSql.indexOf('"orders"'));
    expect(dropSql.indexOf('"orders"')).toBeLessThan(dropSql.indexOf('"users"'));
  });
});

describe('splitSqlStatements & Data Export utilities', () => {
  it('splits multi-statement SQL while preserving strings, comments, and Postgres $$ blocks', () => {
    const script = `
      -- Leading comment; not a statement
      SELECT 'hello; world' AS greeting;
      /* block; comment */
      CREATE FUNCTION fn_test() RETURNS INT AS $$
      BEGIN
        RETURN 42;
      END;
      $$ LANGUAGE plpgsql;
      SELECT 1 + 1 AS two
    `;

    const stmts = splitSqlStatements(script);
    expect(stmts).toHaveLength(3);
    expect(stmts[0]).toContain("'hello; world'");
    expect(stmts[1]).toContain('RETURN 42;');
    expect(stmts[2]).toBe('SELECT 1 + 1 AS two');
  });

  it('exports CSV with RFC-4180 escaping and handles BigInt safely in JSON', () => {
    const csv = rowsToCsv(
      ['name', 'note', 'count'],
      [{ name: 'Alice, "A"', note: 'line1\nline2', count: 9007199254740993n }],
    );
    expect(csv).toContain('"Alice, ""A"""');
    expect(csv).toContain('"line1\nline2"');
    expect(csv).toContain('9007199254740993');

    const json = rowsToJson([{ total: 12345n }]);
    expect(json).toContain('"12345"');
  });
});
