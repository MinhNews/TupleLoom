import { describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';

describe('@tupleloom/api health endpoint', () => {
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
});
