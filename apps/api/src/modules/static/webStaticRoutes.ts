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

interface RouteSeoMeta {
  title: string;
  description: string;
  canonical: string;
}

const SITE_ORIGIN = 'https://tupleloom.id.vn';

const ROUTE_SEO_META: Record<string, RouteSeoMeta> = {
  '/uml-diagram': {
    title: 'Free Online UML 2.5 Diagram Studio (Class, Sequence, Use Case) — TupleLoom',
    description:
      'Draw UML 2.5 Class, Abstract, Interface, Sequence (MVC Lifelines), Use Case, Activity, State & Cloud Architecture diagrams with 60+ shapes and 13 true SVG UML connectors in your browser.',
    canonical: `${SITE_ORIGIN}/uml-diagram`,
  },
  '/erd-sql': {
    title: 'Online ERD Designer & Browser PostgreSQL, SQLite, DuckDB SQL Playground — TupleLoom',
    description:
      'Design Entity-Relationship Diagrams visually and execute real PostgreSQL 16 (PGlite), SQLite, and DuckDB SQL queries in WebAssembly with Faker mock data, EXPLAIN analyzer & ORM exporters.',
    canonical: `${SITE_ORIGIN}/erd-sql`,
  },
  '/mermaid-plantuml': {
    title: 'Online Mermaid & PlantUML Diagram Editor with Live Preview — TupleLoom',
    description:
      'Write Mermaid.js (100% offline) and PlantUML diagrams with instant live preview, insert double-click-editable SVG blocks, or convert diagram code into editable drag-and-drop canvas shapes.',
    canonical: `${SITE_ORIGIN}/mermaid-plantuml`,
  },
  '/templates': {
    title: '34+ Free UML, System Architecture & Database ERD Templates — TupleLoom',
    description:
      'Launch ready-made UML Sequence, Activity, State Machine, Cloud Architecture, and 26 relational database ERD templates (E-Commerce, SaaS, Healthcare, Education, Fintech) in one click.',
    canonical: `${SITE_ORIGIN}/templates`,
  },
  '/app': {
    title: 'Workspace — TupleLoom Visual Diagram, ERD & SQL Studio',
    description:
      'Open your TupleLoom workspace to create UML diagrams, Flowcharts, Cloud Architectures, ERDs, and run live PostgreSQL, SQLite, or DuckDB SQL queries.',
    canonical: `${SITE_ORIGIN}/app`,
  },
};

function escapeHtmlAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function injectRouteSeoMeta(html: string, meta: RouteSeoMeta): string {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeCanonical = escapeHtmlAttr(meta.canonical);

  return html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/?>/i,
      `<meta name="description" content="${safeDesc}" />`,
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${safeCanonical}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[\s\S]*?"\s*\/?>/i,
      `<meta property="og:description" content="${safeDesc}" />`,
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${safeCanonical}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[\s\S]*?"\s*\/?>/i,
      `<meta name="twitter:description" content="${safeDesc}" />`,
    );
}

export function registerWebStaticRoutes(app: FastifyInstance, webDistDir: string): void {
  const rootDir = path.resolve(webDistDir);
  const rootPrefix = rootDir.endsWith(path.sep) ? rootDir : `${rootDir}${path.sep}`;
  const indexFilePath = path.join(rootDir, 'index.html');
  const cachedIndexHtml = fs.existsSync(indexFilePath) ? fs.readFileSync(indexFilePath, 'utf8') : null;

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

    const normalizedRoute = decodedPath.replace(/\/+$/, '') || '/';
    const routeMeta = ROUTE_SEO_META[normalizedRoute];
    if (routeMeta && cachedIndexHtml) {
      const injected = injectRouteSeoMeta(cachedIndexHtml, routeMeta);
      applyWasmSecurityHeaders(reply);
      reply.header('Content-Type', 'text/html; charset=utf-8');
      reply.header('Content-Length', Buffer.byteLength(injected, 'utf8'));
      reply.header('Cache-Control', 'no-cache');
      if (request.method === 'HEAD') {
        return reply.status(200).send();
      }
      return reply.status(200).send(injected);
    }

    return sendFile(indexFilePath, 'no-cache');
  });
}
