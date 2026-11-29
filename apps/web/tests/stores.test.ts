import { describe, expect, it } from 'vitest';
import { useSchemaStore } from '../src/stores/useSchemaStore';
import { useSettingsStore } from '../src/stores/useSettingsStore';

describe('TupleLoom Web Stores (Phase 1)', () => {
  it('supports adding tables and Undo/Redo via zundo temporal middleware', () => {
    useSchemaStore.getState().resetStarterSchema();
    useSchemaStore.temporal.getState().clear();

    const initialCount = useSchemaStore.getState().schema.tables.length;
    expect(initialCount).toBe(5);

    useSchemaStore.getState().addTable({
      id: 'tbl_payments',
      name: 'payments',
      color: '#06b6d4',
      position: { x: 240, y: 240 },
      columns: [
        {
          id: 'col_pay_id',
          name: 'id',
          type: 'UUID',
          isPrimaryKey: true,
          isNullable: false,
          isUnique: true,
          isAutoIncrement: false,
        },
      ],
      indexes: [],
    });

    expect(useSchemaStore.getState().schema.tables.length).toBe(initialCount + 1);

    useSchemaStore.temporal.getState().undo();
    expect(useSchemaStore.getState().schema.tables.length).toBe(initialCount);

    useSchemaStore.temporal.getState().redo();
    expect(useSchemaStore.getState().schema.tables.length).toBe(initialCount + 1);
  });

  it('updates and resets application settings cleanly', () => {
    useSettingsStore.getState().resetSettings();
    expect(useSettingsStore.getState().settings.general.language).toBe('en');
    expect(useSettingsStore.getState().settings.general.theme).toBe('light');

    useSettingsStore.getState().updateGeneral({ language: 'vi', accentColor: 'emerald' });
    useSettingsStore.getState().updateEngine({ defaultSeedRows: 500 });

    const current = useSettingsStore.getState().settings;
    expect(current.general.language).toBe('vi');
    expect(current.general.accentColor).toBe('emerald');
    expect(current.engine.defaultSeedRows).toBe(500);

    useSettingsStore.getState().resetSettings();
    expect(useSettingsStore.getState().settings.general.language).toBe('en');
    expect(useSettingsStore.getState().settings.engine.defaultSeedRows).toBe(100);
  });
});
