import { z } from 'zod';
import { CollaboratorRoleSchema } from './collaboration.js';
import { EngineTypeSchema } from './schema.js';

export const AuthProviderSchema = z.enum(['local', 'google', 'github']);
export type AuthProvider = z.infer<typeof AuthProviderSchema>;

export const UserProfileSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  displayName: z.string().min(1),
  avatarUrl: z.string().optional(),
  providerAvatars: z
    .object({
      google: z.string().optional(),
      github: z.string().optional(),
    })
    .optional(),
  providers: z.array(AuthProviderSchema).default(['local']),
  createdAt: z.string(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const LoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const RegisterRequestSchema = z.object({
  email: z.string().email(),
  displayName: z.string().min(2).max(60),
  password: z.string().min(8).max(128),
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const ProjectStorageModeSchema = z.enum(['local', 'cloud']);
export type ProjectStorageMode = z.infer<typeof ProjectStorageModeSchema>;

export const ProjectSummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  engine: EngineTypeSchema,
  tableCount: z.number().int().nonnegative(),
  storageMode: ProjectStorageModeSchema,
  role: CollaboratorRoleSchema.default('owner'),
  updatedAt: z.string(),
});
export type ProjectSummary = z.infer<typeof ProjectSummarySchema>;
