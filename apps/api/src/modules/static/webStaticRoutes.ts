import fs from 'node:fs';
import path from 'node:path';
import type { FastifyInstance, FastifyReply } from 'fastify';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.data': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function applyWasmSecurityHeaders(reply: FastifyReply): void {
  reply.header('Cross-Origin-Opener-Policy', 'same-origin');
  reply.header('Cross-Origin-Embedder-Policy', 'require-corp');
  reply.header('Cross-Origin-Resource-Policy', 'same-origin');
  reply.header('X-Content-Type-Options', 'nosniff');
}

function hasIndexHtml(dirPath: string): boolean {
  try {
    return fs.statSync(path.join(dirPath, 'index.html')).isFile();
  } catch {
    return false;
  }
}

export function resolveStaticWebDir(explicitDir?: string, nodeEnv?: string): string | null {
  if (explicitDir) {
    const resolved = path.resolve(explicitDir);
    return hasIndexHtml(resolved) ? resolved : null;
  }

  if (nodeEnv !== 'production') {
    return null;
  }

  const candidates = [
    path.resolve(process.cwd(), 'apps/web/dist'),
    path.resolve(process.cwd(), '../web/dist'),
  ];
  for (const candidate of candidates) {
    if (hasIndexHtml(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function registerWebStaticRoutes(app: FastifyInstance, webDistDir: string): void {
  const rootDir = path.resolve(webDistDir);
  const rootPrefix = rootDir.endsWith(path.sep) ? rootDir : `${rootDir}${path.sep}`;
  const indexFilePath = path.join(rootDir, 'index.html');

  app.setNotFoundHandler((request, reply) => {
    const rawUrl = request.url;
    const pathnameOnly = rawUrl.split('?')[0] ?? '/';

    // Preserve JSON 404 for unknown API or non-GET/HEAD requests
    if (
      pathnameOnly.startsWith('/api/') ||
      pathnameOnly === '/api' ||
      pathnameOnly.startsWith('/socket.io/') ||
      (request.method !== 'GET' && request.method !== 'HEAD')
    ) {
      return reply.status(404).send({ error: 'Not Found' });
    }

    let decodedPath: string;
    try {
      decodedPath = decodeURIComponent(pathnameOnly);
    } catch {
      return reply.status(400).send({ error: 'Bad Request' });
    }

    const relativePath = decodedPath.replace(/^\/+/, '');
    const candidatePath = path.resolve(rootDir, relativePath || 'index.html');

    // Prevent directory traversal outside webDistDir
    if (candidatePath !== rootDir && !candidatePath.startsWith(rootPrefix)) {
      return reply.status(403).send({ error: 'Forbidden' });
    }

    const sendFile = (filePath: string, cacheControl: string) => {
      const stat = fs.statSync(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';

      applyWasmSecurityHeaders(reply);
      reply.header('Content-Type', contentType);
      reply.header('Content-Length', stat.size);
      reply.header('Cache-Control', cacheControl);

      if (request.method === 'HEAD') {
        return reply.status(200).send();
      }
      return reply.status(200).send(fs.createReadStream(filePath));
    };

    try {
      if (relativePath && fs.statSync(candidatePath).isFile()) {
        const isImmutableAsset = decodedPath.startsWith('/assets/');
        const cacheControl = isImmutableAsset
          ? 'public, max-age=31536000, immutable'
          : relativePath === 'index.html'
            ? 'no-cache'
            : 'public, max-age=3600';
        return sendFile(candidatePath, cacheControl);
      }
    } catch {
      // File does not exist; fall through to asset 404 check or SPA fallback
    }

    // Missing static assets (e.g. /assets/foo.js or .wasm) must return 404, not index.html
    if (decodedPath.startsWith('/assets/') || path.extname(decodedPath) !== '') {
      return reply.status(404).send({ error: 'Asset not found' });
    }

    return sendFile(indexFilePath, 'no-cache');
  });
}
