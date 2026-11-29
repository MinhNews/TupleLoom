import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';

describe('@tupleloom/api health & unified static hosting', () => {
  it('returns service metadata and supported auth providers', async () => {
    const app = buildServer();
    const response = await app.inject({
      method: 'GET',
      url: '/api/health',
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.status).toBe('ok');
    expect(body.service).toBe('tupleloom-api');
    expect(body.features.auth).toEqual(['local', 'google', 'github']);

    await app.close();
  });

  it('serves built web SPA with COOP/COEP headers, WASM MIME type, and API 404 isolation', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tupleloom-web-dist-'));
    try {
      fs.mkdirSync(path.join(tmpDir, 'assets'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'index.html'), '<!doctype html><div id="root">TupleLoom</div>');
      fs.writeFileSync(path.join(tmpDir, 'assets', 'engine.wasm'), Buffer.from([0x00, 0x61, 0x73, 0x6d]));

      const app = buildServer({ staticWebDir: tmpDir });

      const spaRes = await app.inject({ method: 'GET', url: '/?share=abc123' });
      expect(spaRes.statusCode).toBe(200);
      expect(spaRes.headers['content-type']).toContain('text/html');
      expect(spaRes.headers['cross-origin-opener-policy']).toBe('same-origin');
      expect(spaRes.headers['cross-origin-embedder-policy']).toBe('require-corp');
      expect(spaRes.body).toContain('TupleLoom');

      const wasmRes = await app.inject({ method: 'GET', url: '/assets/engine.wasm' });
      expect(wasmRes.statusCode).toBe(200);
      expect(wasmRes.headers['content-type']).toBe('application/wasm');
      expect(wasmRes.headers['cache-control']).toContain('immutable');

      const missingAsset = await app.inject({ method: 'GET', url: '/assets/missing.js' });
      expect(missingAsset.statusCode).toBe(404);

      const unknownApi = await app.inject({ method: 'GET', url: '/api/does-not-exist' });
      expect(unknownApi.statusCode).toBe(404);
      expect(unknownApi.json()).toEqual({ error: 'Not Found' });

      await app.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('injects per-route SEO meta tags for specialized landing URLs and serves llms.txt', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tupleloom-seo-dist-'));
    try {
      fs.writeFileSync(
        path.join(tmpDir, 'index.html'),
        '<!doctype html><head><title>TupleLoom</title><meta name="description" content="Default" /><link rel="canonical" href="https://tupleloom.id.vn/" /><meta property="og:title" content="TupleLoom" /><meta property="og:description" content="Default" /><meta property="og:url" content="https://tupleloom.id.vn/" /><meta name="twitter:title" content="TupleLoom" /><meta name="twitter:description" content="Default" /></head><body><div id="root"></div></body>',
      );
      fs.writeFileSync(path.join(tmpDir, 'llms.txt'), '# TupleLoom\nVisual Diagram & SQL Studio');

      const app = buildServer({ staticWebDir: tmpDir });

      const umlRes = await app.inject({ method: 'GET', url: '/uml-diagram' });
      expect(umlRes.statusCode).toBe(200);
      expect(umlRes.body).toContain('Free Online UML 2.5 Diagram Studio');
      expect(umlRes.body).toContain('href="https://tupleloom.id.vn/uml-diagram"');

      const sqlRes = await app.inject({ method: 'GET', url: '/erd-sql' });
      expect(sqlRes.statusCode).toBe(200);
      expect(sqlRes.body).toContain('PostgreSQL, SQLite, DuckDB');
      expect(sqlRes.body).toContain('href="https://tupleloom.id.vn/erd-sql"');

      const llmsRes = await app.inject({ method: 'GET', url: '/llms.txt' });
      expect(llmsRes.statusCode).toBe(200);
      expect(llmsRes.headers['content-type']).toContain('text/plain');
      expect(llmsRes.body).toContain('# TupleLoom');

      await app.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
