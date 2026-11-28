import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import { lintSchema } from '@/core/analyzer/schemaLinter';
import { generateSchemaDdl } from '@/core/sql/ddlGenerator';
import {
  createSchemaFromPrompt,
  SCHEMA_TEMPLATES,
} from '@/core/templates/templates';

describe('Schema Templates Gallery', () => {
  it('contains 22+ diverse templates with zero blocking lint errors and valid PostgreSQL DDL', async () => {
    expect(SCHEMA_TEMPLATES.length).toBeGreaterThanOrEqual(22);

    const uniqueIds = new Set(SCHEMA_TEMPLATES.map((t) => t.id));
    expect(uniqueIds.size).toBe(SCHEMA_TEMPLATES.length);

    const pg = new PGlite();
    try {
      for (const tpl of SCHEMA_TEMPLATES) {
        const schema = tpl.build('postgresql');
        expect(schema.tables.length, `${tpl.id} tables`).toBeGreaterThanOrEqual(5);
        expect(schema.relations.length, `${tpl.id} relations`).toBeGreaterThanOrEqual(4);

        const lint = lintSchema(schema);
        const blocking = lint.filter((issue) => issue.severity === 'error');
        expect(blocking, `${tpl.id} blocking lint errors`).toEqual([]);

        // Verify generated DDL executes cleanly in real PostgreSQL WASM (PGlite)
        const ddl = generateSchemaDdl(schema, 'postgresql');
        await pg.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
        await pg.exec(ddl);
      }
    } finally {
      await pg.close();
    }
  }, 30000);

  it('matches Vietnamese and English prompts to specialized templates', () => {
    const library = createSchemaFromPrompt('Quản lý thư viện đại học', 'postgresql');
    expect(library.tables.some((t) => t.name === 'books')).toBe(true);

    const cinema = createSchemaFromPrompt('Đặt vé rạp chiếu phim CGV', 'postgresql');
    expect(cinema.tables.some((t) => t.name === 'showtimes')).toBe(true);

    const hotel = createSchemaFromPrompt('Quản lý khách sạn 5 sao', 'postgresql');
    expect(hotel.tables.some((t) => t.name === 'rooms')).toBe(true);

    const banking = createSchemaFromPrompt('Ví điện tử & ngân hàng số', 'postgresql');
    expect(banking.tables.some((t) => t.name === 'accounts')).toBe(true);
  });
});
