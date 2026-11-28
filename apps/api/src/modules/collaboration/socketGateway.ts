import {
  SchemaModelSchema,
  type CollaboratorRole,
  type PresenceUser,
  type SchemaModel,
  type TableComment,
} from '@tupleloom/shared';
import type { FastifyInstance } from 'fastify';
import { Server as SocketIOServer } from 'socket.io';
import type { AppEnv } from '../../config/env.js';
import type { IDataRepository, StoredCloudProject } from '../../repositories/types.js';
import type { JwtPayload } from '../auth/authRoutes.js';

const PEER_COLORS = [
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#8b5cf6',
  '#f97316',
  '#14b8a6',
];

function pickColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return PEER_COLORS[hash % PEER_COLORS.length]!;
}

export function resolveProjectRole(
  project: StoredCloudProject,
  userId?: string,
  shareToken?: string,
): CollaboratorRole | null {
  if (userId) {
    if (project.ownerId === userId) return 'owner';
    const collab = project.collaborators.find((c) => c.userId === userId);
    if (collab) return collab.role;
  }
  if (shareToken && project.isPublicLink && project.shareToken === shareToken) {
    return project.publicLinkRole;
  }
  return null;
}

export interface CollabRealtimeHub {
  io: SocketIOServer;
  broadcastCommentAdded: (projectId: string, comment: TableComment) => void;
  broadcastCommentUpdated: (projectId: string, comment: TableComment) => void;
  broadcastCommentDeleted: (projectId: string, commentId: string) => void;
  syncRoomPermissions: (projectId: string) => Promise<void>;
  close: () => Promise<void>;
}

interface ActivePeer extends PresenceUser {
  socketId: string;
  projectId: string;
  authUserId?: string;
  shareToken?: string;
}

export function attachSocketGateway(
  app: FastifyInstance,
  repo: IDataRepository,
  env: AppEnv,
): CollabRealtimeHub {
  const io = new SocketIOServer(app.server, {
    path: '/socket.io',
    cors: {
      origin: [env.WEB_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    },
  });

  // Track active peers per project room: projectId -> (socketId -> ActivePeer)
  const rooms = new Map<string, Map<string, ActivePeer>>();
  const socketToProject = new Map<string, string>();

  const getRoomPeers = (projectId: string): PresenceUser[] => {
    const map = rooms.get(projectId);
    if (!map) return [];
    return [...map.values()].map(
      ({ projectId: _pid, authUserId: _auid, shareToken: _st, ...peer }) => peer,
    );
  };

  const leaveCurrentRoom = (socketId: string, socket: { leave: (room: string) => void }) => {
    const prevProjectId = socketToProject.get(socketId);
    if (!prevProjectId) return;
    socketToProject.delete(socketId);
    socket.leave(`project:${prevProjectId}`);
    const room = rooms.get(prevProjectId);
    if (room) {
      room.delete(socketId);
      if (room.size === 0) {
        rooms.delete(prevProjectId);
      } else {
        io.to(`project:${prevProjectId}`).emit('presence:update', {
          projectId: prevProjectId,
          peers: getRoomPeers(prevProjectId),
        });
      }
    }
  };

  io.on('connection', (socket) => {
    const rawToken =
      typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : undefined;

    const verifySocketUser = async (): Promise<{
      userId: string;
      displayName: string;
      avatarUrl?: string;
    } | null> => {
      if (!rawToken) return null;
      try {
        const payload = app.jwt.verify<JwtPayload>(rawToken);
        const user = await repo.findUserById(payload.sub);
        if (!user) return null;
        return {
          userId: user.id,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
        };
      } catch {
        return null;
      }
    };

    socket.on(
      'room:join',
      async (
        payload: { projectId?: string; shareToken?: string; guestName?: string },
        ack?: (res: { ok: boolean; role?: CollaboratorRole; peers?: PresenceUser[]; error?: string }) => void,
      ) => {
        const projectId = payload?.projectId;
        if (!projectId) {
          ack?.({ ok: false, error: 'Missing projectId' });
          return;
        }

        const project = await repo.findProjectById(projectId);
        if (!project || project.trashed) {
          ack?.({ ok: false, error: 'Project not found' });
          return;
        }

        const authUser = await verifySocketUser();
        const role = resolveProjectRole(project, authUser?.userId, payload.shareToken);
        if (!role) {
          ack?.({ ok: false, error: 'Access denied' });
          return;
        }

        leaveCurrentRoom(socket.id, socket);

        const peerId = authUser?.userId ?? `guest_${socket.id.slice(0, 8)}`;
        const displayName =
          authUser?.displayName ?? (payload.guestName?.trim() || 'Guest Viewer');
        const peer: ActivePeer = {
          socketId: socket.id,
          projectId,
          authUserId: authUser?.userId,
          shareToken: payload.shareToken,
          userId: peerId,
          displayName,
          avatarUrl: authUser?.avatarUrl,
          color: pickColor(peerId),
          role,
          lastActiveAt: new Date().toISOString(),
        };

        let room = rooms.get(projectId);
        if (!room) {
          room = new Map();
          rooms.set(projectId, room);
        }
        room.set(socket.id, peer);
        socketToProject.set(socket.id, projectId);
        void socket.join(`project:${projectId}`);

        const peers = getRoomPeers(projectId);
        ack?.({ ok: true, role, peers });
        io.to(`project:${projectId}`).emit('presence:update', { projectId, peers });
      },
    );

    socket.on('room:leave', () => {
      leaveCurrentRoom(socket.id, socket);
    });

    socket.on(
      'cursor:move',
      (payload: { x: number; y: number; selectedTableId?: string }) => {
        const projectId = socketToProject.get(socket.id);
        if (!projectId) return;
        const room = rooms.get(projectId);
        const peer = room?.get(socket.id);
        if (!peer) return;

        peer.cursor = { x: payload.x, y: payload.y };
        peer.selectedTableId = payload.selectedTableId;
        peer.lastActiveAt = new Date().toISOString();

        socket.to(`project:${projectId}`).emit('cursor:update', {
          socketId: socket.id,
          userId: peer.userId,
          displayName: peer.displayName,
          avatarUrl: peer.avatarUrl,
          color: peer.color,
          role: peer.role,
          cursor: peer.cursor,
          selectedTableId: peer.selectedTableId,
        });
      },
    );

    socket.on(
      'schema:update',
      async (
        payload: { projectId?: string; schema?: SchemaModel },
        ack?: (res: { ok: boolean; error?: string }) => void,
      ) => {
        const projectId = socketToProject.get(socket.id) ?? payload?.projectId;
        if (!projectId || !payload?.schema) {
          ack?.({ ok: false, error: 'Invalid schema update' });
          return;
        }
        const room = rooms.get(projectId);
        const peer = room?.get(socket.id);
        if (!peer) {
          ack?.({ ok: false, error: 'Not joined to project room' });
          return;
        }

        // Live server-side RBAC + payload validation (never trust stale cached peer.role)
        const latestProject = await repo.findProjectById(projectId);
        if (!latestProject || latestProject.trashed) {
          ack?.({ ok: false, error: 'Project no longer available.' });
          return;
        }
        const liveRole = resolveProjectRole(latestProject, peer.authUserId, peer.shareToken);
        if (liveRole !== 'owner' && liveRole !== 'editor') {
          peer.role = liveRole ?? 'viewer';
          ack?.({ ok: false, error: 'Read-only Viewer permission cannot modify schema.' });
          return;
        }
        peer.role = liveRole;

        const parsedSchema = SchemaModelSchema.safeParse(payload.schema);
        if (!parsedSchema.success) {
          ack?.({ ok: false, error: 'Invalid schema payload.' });
          return;
        }

        await repo.updateProject(projectId, { schema: parsedSchema.data });
        socket.to(`project:${projectId}`).emit('schema:sync', {
          projectId,
          schema: parsedSchema.data,
          updatedBy: {
            userId: peer.userId,
            displayName: peer.displayName,
            color: peer.color,
          },
          updatedAt: new Date().toISOString(),
        });
        ack?.({ ok: true });
      },
    );

    socket.on('disconnect', () => {
      leaveCurrentRoom(socket.id, socket);
    });
  });

  return {
    io,
    broadcastCommentAdded(projectId, comment) {
      io.to(`project:${projectId}`).emit('comment:added', { projectId, comment });
    },
    broadcastCommentUpdated(projectId, comment) {
      io.to(`project:${projectId}`).emit('comment:updated', { projectId, comment });
    },
    broadcastCommentDeleted(projectId, commentId) {
      io.to(`project:${projectId}`).emit('comment:deleted', { projectId, commentId });
    },
    async syncRoomPermissions(projectId) {
      const room = rooms.get(projectId);
      if (!room || room.size === 0) return;

      const project = await repo.findProjectById(projectId);
      let changed = false;

      for (const [sockId, peer] of [...room.entries()]) {
        const nextRole =
          project && !project.trashed
            ? resolveProjectRole(project, peer.authUserId, peer.shareToken)
            : null;
        const sock = io.sockets.sockets.get(sockId);

        if (!nextRole) {
          room.delete(sockId);
          socketToProject.delete(sockId);
          changed = true;
          if (sock) {
            sock.emit('access:revoked', {
              projectId,
              reason: 'Your access to this project was revoked by the owner.',
            });
            void sock.leave(`project:${projectId}`);
          }
        } else if (nextRole !== peer.role) {
          peer.role = nextRole;
          changed = true;
          if (sock) {
            sock.emit('role:updated', { projectId, role: nextRole });
          }
        }
      }

      if (room.size === 0) {
        rooms.delete(projectId);
      } else if (changed) {
        io.to(`project:${projectId}`).emit('presence:update', {
          projectId,
          peers: getRoomPeers(projectId),
        });
      }
    },
    async close() {
      await io.close();
    },
  };
}
