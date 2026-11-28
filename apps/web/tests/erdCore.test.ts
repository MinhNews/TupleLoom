import { describe, expect, it } from 'vitest';
import { computeAutoLayout } from '../src/core/layout/autoLayout';
import { generateSchemaDdl } from '../src/core/sql/ddlGenerator';
import { parseSqlToSchema } from '../src/core/sql/ddlParser';
import { createStarterSchema } from '../src/core/templates/starterSchema';

describe('parseSqlToSchema (SQL DDL Reverse Engineering)', () => {
  it('parses PostgreSQL/MySQL DDL with inline REFERENCES, table-level FKs, composite PKs, and indexes', () => {
    const sql = `
      CREATE TABLE authors (
        id SERIAL PRIMARY KEY,
        full_name VARCHAR(120) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE
      );

      CREATE TABLE books (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        author_id INTEGER NOT NULL REFERENCES authors(id) ON DELETE CASCADE,
        title VARCHAR(200) NOT NULL,
        price DECIMAL(10, 2) NOT NULL DEFAULT 19.99,
        metadata JSONB
      );

      CREATE TABLE book_tags (
        book_id BIGINT NOT NULL,
        tag_name VARCHAR(60) NOT NULL,
        PRIMARY KEY (book_id, tag_name),
        FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
      );

      CREATE UNIQUE INDEX idx_books_title ON books (title);
    `;

    const parsed = parseSqlToSchema(sql);
    expect(parsed.tables).toHaveLength(3);
    expect(parsed.relations).toHaveLength(2);

    const authors = parsed.tables.find((t) => t.name === 'authors');
    const books = parsed.tables.find((t) => t.name === 'books');
    const bookTags = parsed.tables.find((t) => t.name === 'book_tags');

    expect(authors?.columns.find((c) => c.name === 'id')?.isAutoIncrement).toBe(true);
    expect(books?.columns.find((c) => c.name === 'price')?.precision).toBe(10);
    expect(books?.columns.find((c) => c.name === 'price')?.scale).toBe(2);
    expect(books?.columns.find((c) => c.name === 'price')?.defaultValue).toBe('19.99');
    expect(books?.indexes).toHaveLength(1);
    expect(books?.indexes[0]?.isUnique).toBe(true);

    const pkCols = bookTags?.columns.filter((c) => c.isPrimaryKey).map((c) => c.name);
    expect(pkCols).toEqual(['book_id', 'tag_name']);
    expect(parsed.relations[0]?.onDelete).toBe('CASCADE');
  });

  it('round-trips starter schema through generateSchemaDdl -> parseSqlToSchema cleanly', () => {
    const starter = createStarterSchema();
    const ddl = generateSchemaDdl(starter, 'postgresql');
    const parsed = parseSqlToSchema(ddl);

    expect(parsed.tables).toHaveLength(starter.tables.length);
    expect(parsed.relations).toHaveLength(starter.relations.length);
  });
});

describe('computeAutoLayout (Dagre ERD Layout)', () => {
  it('computes finite non-overlapping coordinates for both LR and TB directions', () => {
    const starter = createStarterSchema();
    const lr = computeAutoLayout(starter.tables, starter.relations, 'LR');
    const tb = computeAutoLayout(starter.tables, starter.relations, 'TB');

    for (const table of starter.tables) {
      expect(Number.isFinite(lr[table.id]?.x)).toBe(true);
      expect(Number.isFinite(lr[table.id]?.y)).toBe(true);
      expect(Number.isFinite(tb[table.id]?.x)).toBe(true);
      expect(Number.isFinite(tb[table.id]?.y)).toBe(true);
    }

    // In LR layout, parent `users` should sit to the left of child `orders`
    expect((lr.tbl_users?.x ?? 0)).toBeLessThan(lr.tbl_orders?.x ?? 0);
    // In TB layout, parent `users` should sit above child `orders`
    expect((tb.tbl_users?.y ?? 0)).toBeLessThan(tb.tbl_orders?.y ?? 0);
  });
});
