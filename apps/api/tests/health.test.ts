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
});
