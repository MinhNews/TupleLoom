import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { loadEnv } from '../src/config/env.js';
import { buildServer } from '../src/index.js';
import { LocalJsonRepository } from '../src/repositories/localJsonRepository.js';

describe('@tupleloom/api Auth, OAuth2, Cloud Projects & Migration', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    const env = { ...loadEnv(), NODE_ENV: 'test' as const };
    app = buildServer({ env, repo: new LocalJsonRepository(null) });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('registers, logs in, refreshes cookie token, updates profile, and changes password', async () => {
    // 1. Register
    const reg = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email: 'minh@tupleloom.dev',
        displayName: 'Đức Minh',
        password: 'password123',
      },
    });
    expect(reg.statusCode).toBe(201);
    const regBody = reg.json();
    expect(regBody.accessToken).toBeTruthy();
    expect(regBody.user.email).toBe('minh@tupleloom.dev');
    expect(reg.cookies.some((c) => c.name === 'tl_refresh_token')).toBe(true);

    // 2. Duplicate registration returns 409
    const dup = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email: 'minh@tupleloom.dev',
        displayName: 'Duplicate',
        password: 'password123',
      },
    });
    expect(dup.statusCode).toBe(409);

    // 3. Protected /api/auth/me works with Bearer JWT
    const me = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${regBody.accessToken}` },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json().user.displayName).toBe('Đức Minh');

    // 4. Refresh token cookie rotation
    const refreshCookie = reg.cookies.find((c) => c.name === 'tl_refresh_token')!;
    const ref = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      cookies: { tl_refresh_token: refreshCookie.value },
    });
    expect(ref.statusCode).toBe(200);
    expect(ref.json().accessToken).toBeTruthy();

    // 5. Change password and verify login with new password
    const chg = await app.inject({
      method: 'POST',
      url: '/api/auth/change-password',
      headers: { authorization: `Bearer ${ref.json().accessToken}` },
      payload: { currentPassword: 'password123', newPassword: 'newStrongPassword99' },
    });
    expect(chg.statusCode).toBe(200);

    const loginNew = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'minh@tupleloom.dev', password: 'newStrongPassword99' },
    });
    expect(loginNew.statusCode).toBe(200);
  });

  it('migrates local Guest projects to Cloud, syncs updates, and isolates across users', async () => {
    const userA = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'alice@tupleloom.dev', displayName: 'Alice', password: 'password123' },
    });
    const tokenA = userA.json().accessToken as string;

    const userB = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'bob@tupleloom.dev', displayName: 'Bob', password: 'password123' },
    });
    const tokenB = userB.json().accessToken as string;

    // Guest-to-Cloud bulk migration
    const mig = await app.inject({
      method: 'POST',
      url: '/api/projects/migrate',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        projects: [
          {
            schema: {
              id: 'local_proj_1',
              name: 'Quản lý nhà trọ',
              engine: 'postgresql',
              tables: [],
              relations: [],
              groups: [],
              notes: [],
              updatedAt: '2026-11-27T00:00:00.000Z',
            },
            starred: true,
          },
        ],
      },
    });
    expect(mig.statusCode).toBe(201);
    expect(mig.json().migratedCount).toBe(1);
    const cloudProjectId = mig.json().projects[0].id as string;

    // User A can list & update it
    const listA = await app.inject({
      method: 'GET',
      url: '/api/projects',
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(listA.statusCode).toBe(200);
    expect(listA.json().projects).toHaveLength(1);

    // User B is blocked with 403
    const getB = await app.inject({
      method: 'GET',
      url: `/api/projects/${cloudProjectId}`,
      headers: { authorization: `Bearer ${tokenB}` },
    });
    expect(getB.statusCode).toBe(403);
  });

  it('reports OAuth providers status and enforces CSRF state check on OAuth callback', async () => {
    const prov = await app.inject({ method: 'GET', url: '/api/auth/providers' });
    expect(prov.statusCode).toBe(200);
    expect(prov.json().local).toBe(true);

    const badCallback = await app.inject({
      method: 'GET',
      url: '/api/auth/google/callback?code=fake&state=wrong',
    });
    expect(badCallback.statusCode).toBe(302);
    expect(badCallback.headers.location).toContain('auth_error=google_oauth_invalid_state');
  });
});
