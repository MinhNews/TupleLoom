import { z } from 'zod';
import { DiagramDocumentSchema, ProjectTypeSchema } from './diagram.js';

export const EngineTypeSchema = z.enum(['postgresql', 'sqlite', 'duckdb']);
export type EngineType = z.infer<typeof EngineTypeSchema>;

export const ColumnDataTypeSchema = z.enum([
  'INTEGER',
  'BIGINT',
  'SMALLINT',
  'DECIMAL',
  'FLOAT',
  'BOOLEAN',
  'VARCHAR',
  'TEXT',
  'UUID',
  'DATE',
  'TIME',
  'TIMESTAMP',
  'JSON',
  'JSONB',
  'BYTEA',
]);
export type ColumnDataType = z.infer<typeof ColumnDataTypeSchema>;

export const ReferentialActionSchema = z.enum([
  'NO ACTION',
  'RESTRICT',
  'CASCADE',
  'SET NULL',
  'SET DEFAULT',
]);
export type ReferentialAction = z.infer<typeof ReferentialActionSchema>;

export const CardinalitySchema = z.enum(['1-1', '1-N', 'N-1', 'N-N']);
export type Cardinality = z.infer<typeof CardinalitySchema>;

export const PositionSchema = z.object({
  x: z.number(),
  y: z.number(),
});
export type Position = z.infer<typeof PositionSchema>;

export const ColumnDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: ColumnDataTypeSchema,
  length: z.number().int().positive().optional(),
  precision: z.number().int().positive().optional(),
  scale: z.number().int().nonnegative().optional(),
  isPrimaryKey: z.boolean().default(false),
  isNullable: z.boolean().default(true),
  isUnique: z.boolean().default(false),
  isAutoIncrement: z.boolean().default(false),
  defaultValue: z.string().optional(),
  comment: z.string().optional(),
});
export type ColumnDef = z.infer<typeof ColumnDefSchema>;

export const IndexDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  columnIds: z.array(z.string().min(1)).min(1),
  isUnique: z.boolean().default(false),
});
export type IndexDef = z.infer<typeof IndexDefSchema>;

export const TableDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  comment: z.string().optional(),
  color: z.string().default('#6366f1'),
  groupId: z.string().optional(),
  position: PositionSchema,
  columns: z.array(ColumnDefSchema),
  indexes: z.array(IndexDefSchema).default([]),
});
export type TableDef = z.infer<typeof TableDefSchema>;

export const RelationDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
  sourceTableId: z.string().min(1),
  sourceColumnId: z.string().min(1),
  targetTableId: z.string().min(1),
  targetColumnId: z.string().min(1),
  cardinality: CardinalitySchema.default('1-N'),
  onDelete: ReferentialActionSchema.default('NO ACTION'),
  onUpdate: ReferentialActionSchema.default('NO ACTION'),
});
export type RelationDef = z.infer<typeof RelationDefSchema>;

export const GroupFrameDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  color: z.string().default('#6366f1'),
  position: PositionSchema,
  size: z.object({
    width: z.number().positive(),
    height: z.number().positive(),
  }),
});
export type GroupFrameDef = z.infer<typeof GroupFrameDefSchema>;

export const StickyNoteDefSchema = z.object({
  id: z.string().min(1),
  content: z.string(),
  color: z.string().default('#f59e0b'),
  position: PositionSchema,
  authorName: z.string().optional(),
  createdAt: z.string(),
});
export type StickyNoteDef = z.infer<typeof StickyNoteDefSchema>;

export const SchemaModelSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  projectType: ProjectTypeSchema.optional(),
  engine: EngineTypeSchema.default('postgresql'),
  tables: z.array(TableDefSchema).default([]),
  relations: z.array(RelationDefSchema).default([]),
  groups: z.array(GroupFrameDefSchema).default([]),
  notes: z.array(StickyNoteDefSchema).default([]),
  diagram: DiagramDocumentSchema.optional(),
  updatedAt: z.string(),
});
export type SchemaModel = z.infer<typeof SchemaModelSchema>;

export const SavedQuerySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  folder: z.string().default('General'),
  sql: z.string(),
  engine: EngineTypeSchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type SavedQuery = z.infer<typeof SavedQuerySchema>;
