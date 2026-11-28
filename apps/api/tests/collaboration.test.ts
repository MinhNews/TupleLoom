import type { AddressInfo } from 'node:net';
import { io as ioc } from 'socket.io-client';
import { describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { LocalJsonRepository } from '../src/repositories/localJsonRepository.js';

const BASE_SCHEMA = {
  id: 'proj_collab_demo',
  name: 'Collab Demo',
  engine: 'postgresql' as const,
  tables: [
    {
      id: 'tbl_users',
      name: 'users',
      color: '#6366f1',
      position: { x: 100, y: 100 },
      columns: [
        {
          id: 'col_id',
          name: 'id',
          type: 'UUID' as const,
          isPrimaryKey: true,
          isNullable: false,
          isUnique: true,
          isAutoIncrement: false,
        },
      ],
      indexes: [],
    },
  ],
  relations: [],
  groups: [],
  notes: [],
  savedQueries: [],
  updatedAt: new Date().toISOString(),
};

describe('@tupleloom/api Phase 7 Sharing, Comments & Socket.io Multiplayer', () => {
  it('supports email invites, RBAC role updates, public share links, and pinned comments', async () => {
    const app = buildServer({ repo: new LocalJsonRepository(null) });

    // Register Owner & Teammate
    const ownerRes = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'owner@tupleloom.dev', displayName: 'Owner', password: 'password123' },
    });
    const ownerToken = ownerRes.json().accessToken as string;

    const mateRes = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'mate@tupleloom.dev', displayName: 'Teammate', password: 'password123' },
    });
    const mateToken = mateRes.json().accessToken as string;
    const mateId = mateRes.json().user.id as string;

    // Create project as Owner
    const projRes = await app.inject({
      method: 'POST',
      url: '/api/projects',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { schema: BASE_SCHEMA },
    });
    expect(projRes.statusCode).toBe(201);
    const projectId = projRes.json().project.id as string;

    // Invite Teammate as Viewer
    const inviteRes = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/share/invite`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { email: 'mate@tupleloom.dev', role: 'viewer' },
    });
    expect(inviteRes.statusCode).toBe(201);
    expect(inviteRes.json().collaborators).toHaveLength(1);
    expect(inviteRes.json().collaborators[0].role).toBe('viewer');

    // Viewer cannot mutate project via REST PUT
    const forbiddenPut = await app.inject({
      method: 'PUT',
      url: `/api/projects/${projectId}`,
      headers: { authorization: `Bearer ${mateToken}` },
      payload: { name: 'Hacked Name' },
    });
    expect(forbiddenPut.statusCode).toBe(403);

    // Upgrade Teammate to Editor -> now PUT succeeds!
    const upgradeRes = await app.inject({
      method: 'PATCH',
      url: `/api/projects/${projectId}/share/collaborators/${mateId}`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { role: 'editor' },
    });
    expect(upgradeRes.statusCode).toBe(200);
    expect(upgradeRes.json().collaborators[0].role).toBe('editor');

    const allowedPut = await app.inject({
      method: 'PUT',
      url: `/api/projects/${projectId}`,
      headers: { authorization: `Bearer ${mateToken}` },
      payload: { name: 'Co-Edited Name' },
    });
    expect(allowedPut.statusCode).toBe(200);

    // Enable Public Link (viewer) and verify Guest access without JWT
    const linkRes = await app.inject({
      method: 'PATCH',
      url: `/api/projects/${projectId}/share/link`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { isPublicLink: true, publicLinkRole: 'viewer' },
    });
    expect(linkRes.statusCode).toBe(200);
    const shareToken = linkRes.json().shareToken as string;
    expect(shareToken).toBeTruthy();

    const guestFetch = await app.inject({
      method: 'GET',
      url: `/api/shared/${shareToken}`,
    });
    expect(guestFetch.statusCode).toBe(200);
    expect(guestFetch.json().project.role).toBe('viewer');

    // Pinned Comments CRUD
    const cmtRes = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/comments`,
      headers: { authorization: `Bearer ${mateToken}` },
      payload: { tableId: 'tbl_users', content: 'Should email have a unique index?' },
    });
    expect(cmtRes.statusCode).toBe(201);
    const commentId = cmtRes.json().comment.id as string;

    const resolveRes = await app.inject({
      method: 'PATCH',
      url: `/api/projects/${projectId}/comments/${commentId}`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { resolved: true },
    });
    expect(resolveRes.statusCode).toBe(200);
    expect(resolveRes.json().comment.resolved).toBe(true);

    const delCmt = await app.inject({
      method: 'DELETE',
      url: `/api/projects/${projectId}/comments/${commentId}`,
      headers: { authorization: `Bearer ${ownerToken}` },
    });
    expect(delCmt.statusCode).toBe(200);

    await app.close();
  }, 15000);

  it('streams live presence, multiplayer cursors, schema sync, and blocks Viewer writes over Socket.io', async () => {
    const app = buildServer({ repo: new LocalJsonRepository(null) });
    await app.listen({ port: 0, host: '127.0.0.1' });
    const port = (app.server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const ownerRes = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'live-owner@tupleloom.dev', displayName: 'Live Owner', password: 'password123' },
    });
    const ownerToken = ownerRes.json().accessToken as string;

    const viewerRes = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'live-viewer@tupleloom.dev', displayName: 'Live Viewer', password: 'password123' },
    });
    const viewerToken = viewerRes.json().accessToken as string;

    const projRes = await app.inject({
      method: 'POST',
      url: '/api/projects',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { schema: BASE_SCHEMA },
    });
    const projectId = projRes.json().project.id as string;

    await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/share/invite`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { email: 'live-viewer@tupleloom.dev', role: 'viewer' },
    });

    const ownerSocket = ioc(baseUrl, {
      transports: ['websocket'],
      auth: { token: ownerToken },
    });
    const viewerSocket = ioc(baseUrl, {
      transports: ['websocket'],
      auth: { token: viewerToken },
    });

    try {
      await Promise.all([
        new Promise<void>((resolve) => ownerSocket.on('connect', () => resolve())),
        new Promise<void>((resolve) => viewerSocket.on('connect', () => resolve())),
      ]);

      const ownerJoin = await new Promise<{ ok: boolean; role?: string }>((resolve) =>
        ownerSocket.emit('room:join', { projectId }, resolve),
      );
      const viewerJoin = await new Promise<{ ok: boolean; role?: string; peers?: unknown[] }>(
        (resolve) => viewerSocket.emit('room:join', { projectId }, resolve),
      );
      expect(ownerJoin.ok).toBe(true);
      expect(ownerJoin.role).toBe('owner');
      expect(viewerJoin.ok).toBe(true);
      expect(viewerJoin.role).toBe('viewer');
      expect(viewerJoin.peers).toHaveLength(2);

      // 1. Live Multiplayer Cursor delivery
      const cursorPromise = new Promise<{ cursor: { x: number; y: number } }>((resolve) =>
        viewerSocket.once('cursor:update', resolve),
      );
      ownerSocket.emit('cursor:move', { x: 320, y: 180, selectedTableId: 'tbl_users' });
      const cursorEvt = await cursorPromise;
      expect(cursorEvt.cursor).toEqual({ x: 320, y: 180 });

      // 2. Live Schema Sync from Owner -> Viewer
      const syncPromise = new Promise<{ schema: { name: string } }>((resolve) =>
        viewerSocket.once('schema:sync', resolve),
      );
      const updatedSchema = { ...BASE_SCHEMA, id: projectId, name: 'Realtime Synced ERD' };
      const ownerAck = await new Promise<{ ok: boolean }>((resolve) =>
        ownerSocket.emit('schema:update', { projectId, schema: updatedSchema }, resolve),
      );
      expect(ownerAck.ok).toBe(true);
      const synced = await syncPromise;
      expect(synced.schema.name).toBe('Realtime Synced ERD');

      // 3. Server-side RBAC blocks Viewer schema mutation over Socket.io
      const viewerAck = await new Promise<{ ok: boolean; error?: string }>((resolve) =>
        viewerSocket.emit(
          'schema:update',
          { projectId, schema: { ...updatedSchema, name: 'Illegal Edit' } },
          resolve,
        ),
      );
      expect(viewerAck.ok).toBe(false);
      expect(viewerAck.error).toContain('Viewer');
    } finally {
      ownerSocket.disconnect();
      viewerSocket.disconnect();
      await app.close();
    }
  });
});
