import { z } from 'zod';
import { PositionSchema, SchemaModelSchema } from './schema.js';

export const CollaboratorRoleSchema = z.enum(['owner', 'editor', 'viewer']);
export type CollaboratorRole = z.infer<typeof CollaboratorRoleSchema>;

export const PresenceUserSchema = z.object({
  socketId: z.string().optional(),
  userId: z.string().min(1),
  displayName: z.string().min(1),
  avatarUrl: z.string().optional(),
  color: z.string().min(1),
  role: CollaboratorRoleSchema,
  cursor: PositionSchema.optional(),
  selectedTableId: z.string().optional(),
  lastActiveAt: z.string(),
});
export type PresenceUser = z.infer<typeof PresenceUserSchema>;

export const TableCommentSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  tableId: z.string().optional(),
  position: PositionSchema.optional(),
  authorId: z.string().min(1),
  authorName: z.string().min(1),
  authorAvatarUrl: z.string().optional(),
  content: z.string().min(1),
  resolved: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type TableComment = z.infer<typeof TableCommentSchema>;

export const VersionSnapshotSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  label: z.string().min(1),
  summary: z.string().optional(),
  schema: SchemaModelSchema,
  createdBy: z.string().optional(),
  createdAt: z.string(),
});
export type VersionSnapshot = z.infer<typeof VersionSnapshotSchema>;

export const ShareSettingsSchema = z.object({
  isPublicLinkEnabled: z.boolean().default(false),
  publicLinkRole: z.enum(['viewer', 'editor']).default('viewer'),
  shareToken: z.string().optional(),
});
export type ShareSettings = z.infer<typeof ShareSettingsSchema>;
