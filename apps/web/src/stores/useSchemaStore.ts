import type {
  ColumnDef,
  DiagramDocument,
  EngineType,
  GroupFrameDef,
  IndexDef,
  Position,
  RelationDef,
  SchemaModel,
  StickyNoteDef,
  TableDef,
} from '@tupleloom/shared';
import { temporal } from 'zundo';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createStarterSchema } from '@/core/templates/starterSchema';

interface SchemaState {
  schema: SchemaModel;
  selectedTableId: string | null;
  selectedRelationId: string | null;
  selectedGroupId: string | null;
  selectedNoteId: string | null;

  // Selection helpers (mutually exclusive for clean Inspector panel)
  selectTable: (tableId: string | null) => void;
  selectRelation: (relationId: string | null) => void;
  selectGroup: (groupId: string | null) => void;
  selectNote: (noteId: string | null) => void;
  clearSelection: () => void;

  // Workspace-level
  setEngine: (engine: EngineType) => void;
  setWorkspaceName: (name: string) => void;
  loadSchema: (schema: SchemaModel) => void;
  applyRemoteSchema: (schema: SchemaModel) => void;
  applyFixedSchema: (schema: SchemaModel) => void;
  resetStarterSchema: () => void;

  // Tables CRUD
  addTable: (table: TableDef) => void;
  updateTable: (tableId: string, patch: Partial<Pick<TableDef, 'name' | 'comment' | 'color' | 'groupId'>>) => void;
  updateTablePosition: (tableId: string, position: Position) => void;
  applyLayoutPositions: (positions: Record<string, Position>) => void;
  removeTable: (tableId: string) => void;

  // Columns CRUD
  addColumn: (tableId: string, column: ColumnDef) => void;
  updateColumn: (tableId: string, columnId: string, patch: Partial<ColumnDef>) => void;
  removeColumn: (tableId: string, columnId: string) => void;
  moveColumn: (tableId: string, columnId: string, direction: 'up' | 'down') => void;

  // Indexes CRUD
  addIndex: (tableId: string, index: IndexDef) => void;
  removeIndex: (tableId: string, indexId: string) => void;

  // Relations CRUD
  addRelation: (relation: RelationDef) => void;
  updateRelation: (
    relationId: string,
    patch: Partial<Pick<RelationDef, 'name' | 'cardinality' | 'onDelete' | 'onUpdate'>>,
  ) => void;
  removeRelation: (relationId: string) => void;

  // Group Frames (Figma Sections)
  addGroup: (group: GroupFrameDef) => void;
  updateGroup: (groupId: string, patch: Partial<GroupFrameDef>) => void;
  removeGroup: (groupId: string) => void;

  // Sticky Notes
  addNote: (note: StickyNoteDef) => void;
  updateNote: (noteId: string, patch: Partial<StickyNoteDef>) => void;
  removeNote: (noteId: string) => void;

  // Bulk Import / Replace
  replaceSchemaContent: (tables: TableDef[], relations: RelationDef[], name?: string) => void;
  mergeSchemaContent: (tables: TableDef[], relations: RelationDef[]) => void;

  // Diagram Studio document mutation (participates in Undo/Redo & Cloud/Socket sync)
  updateDiagram: (updater: (doc: DiagramDocument) => DiagramDocument) => void;
}

const touch = () => new Date().toISOString();

export const useSchemaStore = create<SchemaState>()(
  temporal(
    persist(
      (set) => ({
      schema: createStarterSchema(),
      selectedTableId: 'tbl_users',
      selectedRelationId: null,
      selectedGroupId: null,
      selectedNoteId: null,

      selectTable: (tableId) =>
        set({
          selectedTableId: tableId,
          selectedRelationId: null,
          selectedGroupId: null,
          selectedNoteId: null,
        }),
      selectRelation: (relationId) =>
        set({
          selectedTableId: null,
          selectedRelationId: relationId,
          selectedGroupId: null,
          selectedNoteId: null,
        }),
      selectGroup: (groupId) =>
        set({
          selectedTableId: null,
          selectedRelationId: null,
          selectedGroupId: groupId,
          selectedNoteId: null,
        }),
      selectNote: (noteId) =>
        set({
          selectedTableId: null,
          selectedRelationId: null,
          selectedGroupId: null,
          selectedNoteId: noteId,
        }),
      clearSelection: () =>
        set({
          selectedTableId: null,
          selectedRelationId: null,
          selectedGroupId: null,
          selectedNoteId: null,
        }),

      setEngine: (engine) =>
        set((state) => ({
          schema: { ...state.schema, engine, updatedAt: touch() },
        })),

      setWorkspaceName: (name) =>
        set((state) => ({
          schema: { ...state.schema, name, updatedAt: touch() },
        })),

      loadSchema: (schema) =>
        set((state) => {
          // Preserve inspector selection (including closed = null) when reloading the SAME project
          if (state.schema.id === schema.id) {
            return {
              schema,
              selectedTableId:
                state.selectedTableId && schema.tables.some((t) => t.id === state.selectedTableId)
                  ? state.selectedTableId
                  : null,
              selectedRelationId:
                state.selectedRelationId &&
                schema.relations.some((r) => r.id === state.selectedRelationId)
                  ? state.selectedRelationId
                  : null,
              selectedGroupId:
                state.selectedGroupId && schema.groups.some((g) => g.id === state.selectedGroupId)
                  ? state.selectedGroupId
                  : null,
              selectedNoteId:
                state.selectedNoteId && schema.notes.some((n) => n.id === state.selectedNoteId)
                  ? state.selectedNoteId
                  : null,
            };
          }
          return {
            schema,
            selectedTableId: schema.tables[0]?.id ?? null,
            selectedRelationId: null,
            selectedGroupId: null,
            selectedNoteId: null,
          };
        }),

      applyRemoteSchema: (schema) =>
        set((state) => ({
          schema,
          selectedTableId:
            state.selectedTableId && schema.tables.some((t) => t.id === state.selectedTableId)
              ? state.selectedTableId
              : null,
          selectedRelationId:
            state.selectedRelationId &&
            schema.relations.some((r) => r.id === state.selectedRelationId)
              ? state.selectedRelationId
              : null,
          selectedGroupId:
            state.selectedGroupId && schema.groups.some((g) => g.id === state.selectedGroupId)
              ? state.selectedGroupId
              : null,
          selectedNoteId:
            state.selectedNoteId && schema.notes.some((n) => n.id === state.selectedNoteId)
              ? state.selectedNoteId
              : null,
        })),

      applyFixedSchema: (schema) =>
        set((state) => ({
          schema,
          selectedTableId:
            state.selectedTableId && schema.tables.some((t) => t.id === state.selectedTableId)
              ? state.selectedTableId
              : (schema.tables[0]?.id ?? null),
          selectedRelationId:
            state.selectedRelationId &&
            schema.relations.some((r) => r.id === state.selectedRelationId)
              ? state.selectedRelationId
              : null,
          selectedGroupId:
            state.selectedGroupId && schema.groups.some((g) => g.id === state.selectedGroupId)
              ? state.selectedGroupId
              : null,
          selectedNoteId:
            state.selectedNoteId && schema.notes.some((n) => n.id === state.selectedNoteId)
              ? state.selectedNoteId
              : null,
        })),

      resetStarterSchema: () =>
        set({
          schema: createStarterSchema(),
          selectedTableId: 'tbl_users',
          selectedRelationId: null,
          selectedGroupId: null,
          selectedNoteId: null,
        }),

      addTable: (table) =>
        set((state) => ({
          schema: {
            ...state.schema,
            tables: [...state.schema.tables, table],
            updatedAt: touch(),
          },
          selectedTableId: table.id,
          selectedRelationId: null,
          selectedGroupId: null,
          selectedNoteId: null,
        })),

      updateTable: (tableId, patch) =>
        set((state) => ({
          schema: {
            ...state.schema,
            tables: state.schema.tables.map((t) => (t.id === tableId ? { ...t, ...patch } : t)),
            updatedAt: touch(),
          },
        })),

      updateTablePosition: (tableId, position) =>
        set((state) => ({
          schema: {
            ...state.schema,
            tables: state.schema.tables.map((t) =>
              t.id === tableId ? { ...t, position } : t,
            ),
            updatedAt: touch(),
          },
        })),

      applyLayoutPositions: (positions) =>
        set((state) => ({
          schema: {
            ...state.schema,
            tables: state.schema.tables.map((t) =>
              positions[t.id] ? { ...t, position: positions[t.id]! } : t,
            ),
            updatedAt: touch(),
          },
        })),

      removeTable: (tableId) =>
        set((state) => ({
          schema: {
            ...state.schema,
            tables: state.schema.tables.filter((t) => t.id !== tableId),
            relations: state.schema.relations.filter(
              (r) => r.sourceTableId !== tableId && r.targetTableId !== tableId,
            ),
            updatedAt: touch(),
          },
          selectedTableId: state.selectedTableId === tableId ? null : state.selectedTableId,
        })),

      addColumn: (tableId, column) =>
        set((state) => ({
          schema: {
            ...state.schema,
            tables: state.schema.tables.map((t) =>
              t.id === tableId ? { ...t, columns: [...t.columns, column] } : t,
            ),
            updatedAt: touch(),
          },
        })),

      updateColumn: (tableId, columnId, patch) =>
        set((state) => ({
          schema: {
            ...state.schema,
            tables: state.schema.tables.map((t) =>
              t.id === tableId
                ? {
                    ...t,
                    columns: t.columns.map((c) => {
                      if (c.id !== columnId) return c;
                      const updated = { ...c, ...patch };
                      if (updated.isPrimaryKey) {
                        updated.isNullable = false;
                      }
                      return updated;
                    }),
                  }
                : t,
            ),
            updatedAt: touch(),
          },
        })),

      removeColumn: (tableId, columnId) =>
        set((state) => ({
          schema: {
            ...state.schema,
            tables: state.schema.tables.map((t) =>
              t.id === tableId
                ? {
                    ...t,
                    columns: t.columns.filter((c) => c.id !== columnId),
                    indexes: t.indexes
                      .map((idx) => ({
                        ...idx,
                        columnIds: idx.columnIds.filter((cid) => cid !== columnId),
                      }))
                      .filter((idx) => idx.columnIds.length > 0),
                  }
                : t,
            ),
            relations: state.schema.relations.filter(
              (r) => r.sourceColumnId !== columnId && r.targetColumnId !== columnId,
            ),
            updatedAt: touch(),
          },
        })),

      moveColumn: (tableId, columnId, direction) =>
        set((state) => ({
          schema: {
            ...state.schema,
            tables: state.schema.tables.map((t) => {
              if (t.id !== tableId) return t;
              const idx = t.columns.findIndex((c) => c.id === columnId);
              if (idx === -1) return t;
              const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
              if (targetIdx < 0 || targetIdx >= t.columns.length) return t;
              const nextCols = [...t.columns];
              const [moved] = nextCols.splice(idx, 1);
              if (moved) nextCols.splice(targetIdx, 0, moved);
              return { ...t, columns: nextCols };
            }),
            updatedAt: touch(),
          },
        })),

      addIndex: (tableId, index) =>
        set((state) => ({
          schema: {
            ...state.schema,
            tables: state.schema.tables.map((t) =>
              t.id === tableId ? { ...t, indexes: [...t.indexes, index] } : t,
            ),
            updatedAt: touch(),
          },
        })),

      removeIndex: (tableId, indexId) =>
        set((state) => ({
          schema: {
            ...state.schema,
            tables: state.schema.tables.map((t) =>
              t.id === tableId
                ? { ...t, indexes: t.indexes.filter((idx) => idx.id !== indexId) }
                : t,
            ),
            updatedAt: touch(),
          },
        })),

      addRelation: (relation) =>
        set((state) => {
          const exists = state.schema.relations.some(
            (r) =>
              r.sourceTableId === relation.sourceTableId &&
              r.sourceColumnId === relation.sourceColumnId &&
              r.targetTableId === relation.targetTableId &&
              r.targetColumnId === relation.targetColumnId,
          );
          if (exists) return state;
          return {
            schema: {
              ...state.schema,
              relations: [...state.schema.relations, relation],
              updatedAt: touch(),
            },
            selectedRelationId: relation.id,
            selectedTableId: null,
            selectedGroupId: null,
            selectedNoteId: null,
          };
        }),

      updateRelation: (relationId, patch) =>
        set((state) => ({
          schema: {
            ...state.schema,
            relations: state.schema.relations.map((r) =>
              r.id === relationId ? { ...r, ...patch } : r,
            ),
            updatedAt: touch(),
          },
        })),

      removeRelation: (relationId) =>
        set((state) => ({
          schema: {
            ...state.schema,
            relations: state.schema.relations.filter((r) => r.id !== relationId),
            updatedAt: touch(),
          },
          selectedRelationId:
            state.selectedRelationId === relationId ? null : state.selectedRelationId,
        })),

      addGroup: (group) =>
        set((state) => ({
          schema: {
            ...state.schema,
            groups: [...state.schema.groups, group],
            updatedAt: touch(),
          },
          selectedGroupId: group.id,
          selectedTableId: null,
          selectedRelationId: null,
          selectedNoteId: null,
        })),

      updateGroup: (groupId, patch) =>
        set((state) => ({
          schema: {
            ...state.schema,
            groups: state.schema.groups.map((g) => (g.id === groupId ? { ...g, ...patch } : g)),
            updatedAt: touch(),
          },
        })),

      removeGroup: (groupId) =>
        set((state) => ({
          schema: {
            ...state.schema,
            groups: state.schema.groups.filter((g) => g.id !== groupId),
            updatedAt: touch(),
          },
          selectedGroupId: state.selectedGroupId === groupId ? null : state.selectedGroupId,
        })),

      addNote: (note) =>
        set((state) => ({
          schema: {
            ...state.schema,
            notes: [...state.schema.notes, note],
            updatedAt: touch(),
          },
          selectedNoteId: note.id,
          selectedTableId: null,
          selectedRelationId: null,
          selectedGroupId: null,
        })),

      updateNote: (noteId, patch) =>
        set((state) => ({
          schema: {
            ...state.schema,
            notes: state.schema.notes.map((n) => (n.id === noteId ? { ...n, ...patch } : n)),
            updatedAt: touch(),
          },
        })),

      removeNote: (noteId) =>
        set((state) => ({
          schema: {
            ...state.schema,
            notes: state.schema.notes.filter((n) => n.id !== noteId),
            updatedAt: touch(),
          },
          selectedNoteId: state.selectedNoteId === noteId ? null : state.selectedNoteId,
        })),

      replaceSchemaContent: (tables, relations, name) =>
        set((state) => ({
          schema: {
            ...state.schema,
            name: name ?? state.schema.name,
            tables,
            relations,
            groups: [],
            notes: [],
            updatedAt: touch(),
          },
          selectedTableId: tables[0]?.id ?? null,
          selectedRelationId: null,
          selectedGroupId: null,
          selectedNoteId: null,
        })),

      mergeSchemaContent: (tables, relations) =>
        set((state) => {
          const existingNames = new Set(state.schema.tables.map((t) => t.name.toLowerCase()));
          const newTables = tables.filter((t) => !existingNames.has(t.name.toLowerCase()));
          const validTableIds = new Set([
            ...state.schema.tables.map((t) => t.id),
            ...newTables.map((t) => t.id),
          ]);
          const newRels = relations.filter(
            (r) => validTableIds.has(r.sourceTableId) && validTableIds.has(r.targetTableId),
          );
          return {
            schema: {
              ...state.schema,
              tables: [...state.schema.tables, ...newTables],
              relations: [...state.schema.relations, ...newRels],
              updatedAt: touch(),
            },
            selectedTableId: newTables[0]?.id ?? state.selectedTableId,
          };
        }),

      updateDiagram: (updater) =>
        set((state) => {
          const fallbackPageId = 'page_1';
          const currentDoc: DiagramDocument = state.schema.diagram ?? {
            activePageId: fallbackPageId,
            pages: [{ id: fallbackPageId, name: 'Page 1', nodes: [], edges: [] }],
          };
          const nextDoc = updater(currentDoc);
          return {
            schema: {
              ...state.schema,
              projectType: 'diagram',
              diagram: nextDoc,
              updatedAt: touch(),
            },
          };
        }),
      }),
      {
        name: 'tupleloom-active-schema',
        partialize: (state) => ({
          schema: state.schema,
          selectedTableId: state.selectedTableId,
          selectedRelationId: state.selectedRelationId,
          selectedGroupId: state.selectedGroupId,
          selectedNoteId: state.selectedNoteId,
        }),
      },
    ),
    {
      limit: 60,
      partialize: (state) => ({ schema: state.schema }),
      equality: (pastState, currentState) => pastState.schema === currentState.schema,
    },
  ),
);
