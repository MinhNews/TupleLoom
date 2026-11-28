import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  SchemaModelSchema,
  UserProfileSchema,
  VersionSnapshotSchema,
} from '../src/index.js';

describe('@tupleloom/shared domain schemas', () => {
  it('validates a complete SchemaModel with tables, relations, groups, and notes', () => {
    const parsed = SchemaModelSchema.parse({
      id: 'proj_1',
      name: 'E-Commerce Core',
      engine: 'postgresql',
      tables: [
        {
          id: 'tbl_users',
          name: 'users',
          position: { x: 100, y: 100 },
          columns: [
            {
              id: 'col_id',
              name: 'id',
              type: 'UUID',
              isPrimaryKey: true,
              isNullable: false,
            },
          ],
        },
      ],
      relations: [],
      groups: [
        {
          id: 'grp_auth',
          name: 'Authentication',
          position: { x: 60, y: 60 },
          size: { width: 400, height: 300 },
        },
      ],
      notes: [
        {
          id: 'note_1',
          content: 'Add soft-delete column later',
          position: { x: 420, y: 120 },
          createdAt: '2026-11-27T00:00:00.000Z',
        },
      ],
      updatedAt: '2026-11-27T00:00:00.000Z',
    });

    expect(parsed.tables[0]?.color).toBe('#6366f1');
    expect(parsed.tables[0]?.indexes).toEqual([]);
    expect(parsed.groups).toHaveLength(1);
    expect(parsed.notes).toHaveLength(1);
  });

  it('rejects invalid engine types and invalid user emails', () => {
    expect(() =>
      SchemaModelSchema.parse({
        id: 'proj_bad',
        name: 'Bad Engine',
        engine: 'oracle',
        updatedAt: '2026-11-27T00:00:00.000Z',
      }),
    ).toThrow();

    expect(() =>
      UserProfileSchema.parse({
        id: 'u1',
        email: 'not-an-email',
        displayName: 'Dev',
        createdAt: '2026-11-27T00:00:00.000Z',
      }),
    ).toThrow();
  });

  it('provides clean default application settings and validates snapshots', () => {
    expect(DEFAULT_SETTINGS.general.language).toBe('vi');
    expect(DEFAULT_SETTINGS.general.theme).toBe('dark');
    expect(DEFAULT_SETTINGS.engine.defaultEngine).toBe('postgresql');
    expect(DEFAULT_SETTINGS.engine.defaultSeedRows).toBe(100);

    const snap = VersionSnapshotSchema.parse({
      id: 'snap_1',
      projectId: 'proj_1',
      label: 'v1.0.0',
      schema: {
        id: 'proj_1',
        name: 'Starter',
        updatedAt: '2026-11-27T00:00:00.000Z',
      },
      createdAt: '2026-11-27T00:00:00.000Z',
    });
    expect(snap.schema.engine).toBe('postgresql');
  });
});
