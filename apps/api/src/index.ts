import path from 'node:path';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import Fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import { loadEnv, type AppEnv } from './config/env.js';
import { registerAuthRoutes } from './modules/auth/authRoutes.js';
import { registerCollaborationRoutes } from './modules/collaboration/collaborationRoutes.js';
import { attachSocketGateway } from './modules/collaboration/socketGateway.js';
import { registerDiagramRoutes } from './modules/diagram/diagramRoutes.js';
import { registerProjectRoutes } from './modules/projects/projectRoutes.js';
import { registerWebStaticRoutes, resolveStaticWebDir } from './modules/static/webStaticRoutes.js';
import { LocalJsonRepository } from './repositories/localJsonRepository.js';
import { PrismaRepository } from './repositories/prismaRepository.js';
import type { IDataRepository } from './repositories/types.js';

export interface HealthResponse {
  status: 'ok';
  service: string;
  version: string;
  storage: 'postgresql-prisma' | 'local-json';
  timestamp: string;
  features: {
    auth: ('local' | 'google' | 'github')[];
    oauthConfigured: {
      google: boolean;
      github: boolean;
    };
    realtime: boolean;
  };
}

export interface BuildServerOptions {
  env?: AppEnv;
  repo?: IDataRepository;
  staticWebDir?: string | null;
}

export function buildServer(options: BuildServerOptions = {}): FastifyInstance {
  const env = options.env ?? loadEnv();
  const usePrisma = !options.repo && Boolean(env.DATABASE_URL) && env.NODE_ENV !== 'test';
  const prismaRepo = usePrisma ? new PrismaRepository() : null;
  const repo: IDataRepository =
    options.repo ??
    prismaRepo ??
    new LocalJsonRepository(
      env.NODE_ENV === 'test' ? null : path.resolve(process.cwd(), '.data/tupleloom-api.json'),
    );

  const app = Fastify({
    logger: env.NODE_ENV !== 'test',
    trustProxy: true,
  });

  if (prismaRepo) {
    app.addHook('onClose', async () => {
      await prismaRepo.disconnect();
    });
  }

  void app.register(cors, {
    origin: [env.WEB_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  });

  void app.register(cookie, {
    secret: env.COOKIE_SECRET,
  });

  void app.register(jwt, {
    secret: env.JWT_SECRET,
  });

  app.get('/api/health', async (): Promise<HealthResponse> => {
    return {
      status: 'ok',
      service: 'tupleloom-api',
      version: '0.2.0',
      storage: prismaRepo ? 'postgresql-prisma' : 'local-json',
      timestamp: new Date().toISOString(),
      features: {
        auth: ['local', 'google', 'github'],
        oauthConfigured: {
          google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
          github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
        },
        realtime: true,
      },
    };
  });

  registerAuthRoutes(app, repo, env);
  registerProjectRoutes(app, repo);
  registerDiagramRoutes(app);

  const hub = attachSocketGateway(app, repo, env);
  registerCollaborationRoutes(app, repo, hub);

  const resolvedStaticDir =
    options.staticWebDir === null
      ? null
      : resolveStaticWebDir(options.staticWebDir ?? env.STATIC_WEB_DIR, env.NODE_ENV);
  if (resolvedStaticDir) {
    registerWebStaticRoutes(app, resolvedStaticDir);
  }

  app.addHook('onClose', async () => {
    await hub.close();
  });

  return app;
}

const isDirectRun =
  process.argv[1] !== undefined &&
  (process.argv[1].endsWith('index.ts') || process.argv[1].endsWith('index.js'));

if (isDirectRun) {
  const env = loadEnv();
  const staticDir = resolveStaticWebDir(env.STATIC_WEB_DIR, env.NODE_ENV);
  const server = buildServer({ env, staticWebDir: staticDir });

  server
    .listen({ port: env.PORT, host: env.HOST })
    .then(() => {
      const storageMode = env.DATABASE_URL ? 'PostgreSQL (Prisma ORM)' : 'Local JSON (.data/tupleloom-api.json)';
      const uiMode = staticDir ? `Static Web UI (${staticDir})` : 'API-only';
      server.log.info(
        `TupleLoom listening on http://${env.HOST}:${env.PORT} [Storage: ${storageMode} | Mode: ${uiMode}]`,
      );
    })
    .catch((err) => {
      server.log.error(err);
      process.exit(1);
    });
}
