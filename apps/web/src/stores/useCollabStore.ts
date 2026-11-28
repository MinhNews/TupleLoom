import type { CollaboratorRole, PresenceUser, SchemaModel, TableComment } from '@tupleloom/shared';
import { io, type Socket } from 'socket.io-client';
import { create } from 'zustand';
import { apiClient, getApiAccessToken } from '@/services/apiClient';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useUiStore } from '@/stores/useUiStore';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';

interface CollabState {
  connected: boolean;
  roomProjectId: string | null;
  shareToken: string | null;
  myRole: CollaboratorRole;
  mySocketId: string | null;
  peers: PresenceUser[];
  comments: TableComment[];
  isCommentsOpen: boolean;
  lastRemoteSyncAt: number;

  setCommentsOpen: (open: boolean) => void;
  toggleCommentsOpen: () => void;
  connectToProject: (projectId: string, options?: { shareToken?: string; initialRole?: CollaboratorRole }) => void;
  disconnect: () => void;
  emitCursor: (x: number, y: number, selectedTableId?: string) => void;
  emitSchemaChange: (schema: SchemaModel) => void;
  loadComments: (projectId: string, shareToken?: string) => Promise<void>;
  addComment: (input: { tableId?: string; position?: { x: number; y: number }; content: string }) => Promise<TableComment | null>;
  toggleResolveComment: (commentId: string) => Promise<void>;
  deleteComment: (commentId: string) => Promise<void>;
}

let socketInstance: Socket | null = null;
let connectedAuthToken: string | null = null;
let lastCursorSentAt = 0;
let lastRemoteAppliedSchema: SchemaModel | null = null;

export function isApplyingRemoteCollabSync(schema?: SchemaModel): boolean {
  if (!lastRemoteAppliedSchema) return false;
  if (!schema) return true;
  return schema === lastRemoteAppliedSchema;
}

const SOCKET_URL = import.meta.env.VITE_API_URL || window.location.origin;

export const useCollabStore = create<CollabState>((set, get) => ({
  connected: false,
  roomProjectId: null,
  shareToken: null,
  myRole: 'owner',
  mySocketId: null,
  peers: [],
  comments: [],
  isCommentsOpen: false,
  lastRemoteSyncAt: 0,

  setCommentsOpen: (open) => set({ isCommentsOpen: open }),
  toggleCommentsOpen: () => set((s) => ({ isCommentsOpen: !s.isCommentsOpen })),

  connectToProject: (projectId, options) => {
    const shareToken = options?.shareToken ?? null;
    const token = getApiAccessToken();

    // Only connect to Socket.io for Cloud or Shared-Link projects
    if (!token && !shareToken) {
      get().disconnect();
      set({ myRole: options?.initialRole ?? 'owner', shareToken: null });
      return;
    }

    if (
      socketInstance?.connected &&
      get().roomProjectId === projectId &&
      get().shareToken === shareToken &&
      connectedAuthToken === (token ?? null)
    ) {
      return;
    }

    get().disconnect();
    connectedAuthToken = token ?? null;

    set({
      roomProjectId: projectId,
      shareToken,
      myRole: options?.initialRole ?? 'owner',
    });

    const socket = io(SOCKET_URL, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      withCredentials: true,
      auth: (cb) => {
        cb({ token: getApiAccessToken() ?? undefined });
      },
    });
    socketInstance = socket;

    const joinRoom = () => {
      socket.emit(
        'room:join',
        { projectId, shareToken: shareToken ?? undefined },
        (res?: {
          ok: boolean;
          role?: CollaboratorRole;
          peers?: PresenceUser[];
          error?: string;
        }) => {
          if (res?.ok) {
            set({
              connected: true,
              mySocketId: socket.id ?? null,
              myRole: res.role ?? options?.initialRole ?? 'owner',
              peers: res.peers ?? [],
            });
          } else if (res?.error === 'Access denied') {
            get().disconnect();
            useWorkspaceStore.getState().goToDashboard();
            useUiStore.getState().pushToast('Access denied to this project.', 'warning');
          }
        },
      );
    };

    socket.on('connect', () => {
      set({ mySocketId: socket.id ?? null });
      joinRoom();
    });

    socket.on('disconnect', () => {
      set({ connected: false });
    });

    socket.on('role:updated', (payload: { projectId: string; role: CollaboratorRole }) => {
      if (payload.projectId !== get().roomProjectId) return;
      set({ myRole: payload.role });
      useUiStore
        .getState()
        .pushToast(
          payload.role === 'viewer'
            ? 'Your permission was changed to View-only.'
            : 'Your permission was updated to Editor.',
          'info',
        );
    });

    socket.on('access:revoked', (payload: { projectId: string; reason?: string }) => {
      if (payload.projectId !== get().roomProjectId) return;
      get().disconnect();
      useWorkspaceStore.getState().goToDashboard();
      useUiStore
        .getState()
        .pushToast(payload.reason || 'Your access to this project was revoked.', 'warning');
    });

    socket.on('presence:update', (payload: { projectId: string; peers: PresenceUser[] }) => {
      if (payload.projectId !== get().roomProjectId) return;
      set({ peers: payload.peers });
    });

    socket.on('cursor:update', (peerCursor: PresenceUser & { socketId: string }) => {
      set((state) => {
        const idx = state.peers.findIndex((p) => p.socketId === peerCursor.socketId);
        if (idx === -1) {
          return { peers: [...state.peers, peerCursor] };
        }
        const next = [...state.peers];
        next[idx] = { ...next[idx]!, ...peerCursor };
        return { peers: next };
      });
    });

    socket.on(
      'schema:sync',
      (payload: { projectId: string; schema: SchemaModel; updatedAt: string }) => {
        if (payload.projectId !== get().roomProjectId) return;
        // Prevent echo loop and avoid polluting local Undo stack or hijacking local selection
        lastRemoteAppliedSchema = payload.schema;
        const temporal = useSchemaStore.temporal.getState();
        temporal.pause();
        useSchemaStore.getState().applyRemoteSchema(payload.schema);
        temporal.resume();
        set({ lastRemoteSyncAt: Date.now() });
      },
    );

    socket.on('comment:added', (payload: { projectId: string; comment: TableComment }) => {
      if (payload.projectId !== get().roomProjectId) return;
      set((state) => {
        if (state.comments.some((c) => c.id === payload.comment.id)) return state;
        return { comments: [...state.comments, payload.comment] };
      });
    });

    socket.on('comment:updated', (payload: { projectId: string; comment: TableComment }) => {
      if (payload.projectId !== get().roomProjectId) return;
      set((state) => ({
        comments: state.comments.map((c) =>
          c.id === payload.comment.id ? payload.comment : c,
        ),
      }));
    });

    socket.on('comment:deleted', (payload: { projectId: string; commentId: string }) => {
      if (payload.projectId !== get().roomProjectId) return;
      set((state) => ({
        comments: state.comments.filter((c) => c.id !== payload.commentId),
      }));
    });

    void get().loadComments(projectId, shareToken ?? undefined);
  },

  disconnect: () => {
    if (socketInstance) {
      socketInstance.emit('room:leave');
      socketInstance.removeAllListeners();
      socketInstance.disconnect();
      socketInstance = null;
    }
    connectedAuthToken = null;
    lastRemoteAppliedSchema = null;
    set({
      connected: false,
      roomProjectId: null,
      shareToken: null,
      myRole: 'owner',
      mySocketId: null,
      peers: [],
      comments: [],
    });
  },

  emitCursor: (x, y, selectedTableId) => {
    if (!socketInstance?.connected || !get().roomProjectId) return;
    const now = Date.now();
    if (now - lastCursorSentAt < 45) return;
    lastCursorSentAt = now;
    socketInstance.emit('cursor:move', { x, y, selectedTableId });
  },

  emitSchemaChange: (schema) => {
    if (isApplyingRemoteCollabSync(schema)) return;
    const { roomProjectId, myRole } = get();
    if (!socketInstance?.connected || !roomProjectId) return;
    if (myRole !== 'owner' && myRole !== 'editor') return;
    socketInstance.emit('schema:update', { projectId: roomProjectId, schema });
  },

  loadComments: async (projectId, shareToken) => {
    try {
      const { comments } = await apiClient.listComments(projectId, shareToken);
      if (get().roomProjectId !== projectId) return;
      set({ comments });
    } catch {
      // Ignore if offline or local project
    }
  },

  addComment: async (input) => {
    const projectId = get().roomProjectId ?? useSchemaStore.getState().schema.id;
    const shareToken = get().shareToken ?? undefined;
    const { comment } = await apiClient.createComment(projectId, {
      ...input,
      shareToken,
    });
    set((state) => ({
      comments: state.comments.some((c) => c.id === comment.id)
        ? state.comments
        : [...state.comments, comment],
    }));
    return comment;
  },

  toggleResolveComment: async (commentId) => {
    const projectId = get().roomProjectId ?? useSchemaStore.getState().schema.id;
    const target = get().comments.find((c) => c.id === commentId);
    if (!target) return;
    const { comment } = await apiClient.updateComment(projectId, commentId, {
      resolved: !target.resolved,
      shareToken: get().shareToken ?? undefined,
    });
    set((state) => ({
      comments: state.comments.map((c) => (c.id === comment.id ? comment : c)),
    }));
  },

  deleteComment: async (commentId) => {
    const projectId = get().roomProjectId ?? useSchemaStore.getState().schema.id;
    await apiClient.deleteComment(projectId, commentId);
    set((state) => ({
      comments: state.comments.filter((c) => c.id !== commentId),
    }));
  },
}));
