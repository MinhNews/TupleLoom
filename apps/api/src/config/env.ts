import 'dotenv/config';
import { z } from 'zod';

const emptyToUndefined = (val: unknown) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

function resolvePlatformExternalUrl(): string | undefined {
  const renderUrl = process.env.RENDER_EXTERNAL_URL?.trim();
  if (renderUrl) return renderUrl.replace(/\/+$/, '');

  const railwayDomain = process.env.RAILWAY_PUBLIC_DOMAIN?.trim();
  if (railwayDomain) return `https://${railwayDomain.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;

  return undefined;
}

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default('0.0.0.0'),
  API_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  WEB_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  STATIC_WEB_DIR: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : undefined)),
  JWT_SECRET: z.preprocess(
    emptyToUndefined,
    z.string().min(16).default('tupleloom-dev-jwt-secret-change-in-production-32chars'),
  ),
  COOKIE_SECRET: z.preprocess(
    emptyToUndefined,
    z.string().min(16).default('tupleloom-dev-cookie-secret-change-in-production'),
  ),
  DATABASE_URL: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : undefined)),
  GOOGLE_CLIENT_ID: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : undefined)),
  GOOGLE_CLIENT_SECRET: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : undefined)),
  GITHUB_CLIENT_ID: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : undefined)),
  GITHUB_CLIENT_SECRET: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : undefined)),
});

export interface AppEnv extends Omit<z.infer<typeof EnvSchema>, 'API_URL' | 'WEB_URL'> {
  API_URL: string;
  WEB_URL: string;
}

export function loadEnv(): AppEnv {
  const parsed = EnvSchema.parse(process.env);
  const platformUrl = resolvePlatformExternalUrl();
  return {
    ...parsed,
    API_URL: parsed.API_URL ?? platformUrl ?? 'http://localhost:4000',
    WEB_URL: parsed.WEB_URL ?? platformUrl ?? 'http://localhost:5173',
  };
}
