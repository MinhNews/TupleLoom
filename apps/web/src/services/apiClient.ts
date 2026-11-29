import type {
  CollaboratorRole,
  EngineType,
  SchemaModel,
  TableComment,
  UserProfile,
  VersionSnapshot,
} from '@tupleloom/shared';

export interface AuthProvidersInfo {
  local: boolean;
  google: boolean;
  github: boolean;
}

export interface AuthSessionResponse {
  accessToken: string;
  user: UserProfile;
}

export interface CollaboratorMemberDto {
  userId: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  role: CollaboratorRole;
  addedAt?: string;
}

export interface ProjectShareInfoDto {
  projectId: string;
  myRole: CollaboratorRole;
  owner: CollaboratorMemberDto | null;
  collaborators: CollaboratorMemberDto[];
  isPublicLink: boolean;
  publicLinkRole: 'viewer' | 'editor';
  shareToken: string | null;
}

export interface CloudProjectDto {
  id: string;
  ownerId: string;
  name: string;
  description?: string;
  engine: EngineType;
  schema: SchemaModel;
  starred: boolean;
  trashed: boolean;
  role: CollaboratorRole;
  snapshots: VersionSnapshot[];
  createdAt: string;
  updatedAt: string;
}

const API_BASE = import.meta.env.VITE_API_URL ?? '';

let currentAccessToken: string | null = null;

export function setApiAccessToken(token: string | null): void {
  currentAccessToken = token;
}

export function getApiAccessToken(): string | null {
  return currentAccessToken;
}

export function getOAuthUrl(provider: 'google' | 'github'): string {
  return `${API_BASE}/api/auth/${provider}`;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function rawFetch<T>(
  endpoint: string,
  init: RequestInit = {},
  allowRefresh = true,
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (currentAccessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${currentAccessToken}`);
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && allowRefresh && !endpoint.startsWith('/api/auth/')) {
    try {
      const refreshed = await rawFetch<AuthSessionResponse>(
        '/api/auth/refresh',
        { method: 'POST' },
        false,
      );
      currentAccessToken = refreshed.accessToken;
      return rawFetch<T>(endpoint, init, false);
    } catch {
      currentAccessToken = null;
    }
  }

  const text = await res.text();
  const data = text ? (JSON.parse(text) as Record<string, unknown>) : {};

  if (!res.ok) {
    const msg = typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new ApiError(msg, res.status);
  }

  return data as T;
}

export const apiClient = {
  getProviders: () => rawFetch<AuthProvidersInfo>('/api/auth/providers', { method: 'GET' }, false),

  register: (payload: { email: string; displayName: string; password: string }) =>
    rawFetch<AuthSessionResponse>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
      false,
    ),

  login: (payload: { email: string; password: string }) =>
    rawFetch<AuthSessionResponse>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      false,
    ),

  refresh: () => rawFetch<AuthSessionResponse>('/api/auth/refresh', { method: 'POST' }, false),

  logout: () => rawFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, false),

  me: () => rawFetch<{ user: UserProfile }>('/api/auth/me', { method: 'GET' }),

  updateProfile: (payload: { displayName?: string; avatarUrl?: string }) =>
    rawFetch<{ user: UserProfile }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  changePassword: (payload: { currentPassword?: string; newPassword: string }) =>
    rawFetch<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listProjects: () => rawFetch<{ projects: CloudProjectDto[] }>('/api/projects', { method: 'GET' }),

  createProject: (payload: {
    id?: string;
    schema: SchemaModel;
    starred?: boolean;
    snapshots?: VersionSnapshot[];
  }) =>
    rawFetch<{ project: CloudProjectDto }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProject: (
    projectId: string,
    payload: {
      schema?: SchemaModel;
      name?: string;
      starred?: boolean;
      trashed?: boolean;
    },
  ) =>
    rawFetch<{ project: CloudProjectDto }>(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteProject: (projectId: string) =>
    rawFetch<{ ok: boolean }>(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: 'DELETE',
    }),

  createSnapshot: (
    projectId: string,
    payload: { id?: string; label: string; summary?: string; schema: SchemaModel },
  ) =>
    rawFetch<{ snapshot: VersionSnapshot }>(
      `/api/projects/${encodeURIComponent(projectId)}/snapshots`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  deleteSnapshot: (projectId: string, snapshotId: string) =>
    rawFetch<{ ok: boolean }>(
      `/api/projects/${encodeURIComponent(projectId)}/snapshots/${encodeURIComponent(snapshotId)}`,
      { method: 'DELETE' },
    ),

  migrateProjects: (
    projects: {
      id?: string;
      schema: SchemaModel;
      starred?: boolean;
      snapshots?: VersionSnapshot[];
    }[],
  ) =>
    rawFetch<{ migratedCount: number; projects: CloudProjectDto[] }>('/api/projects/migrate', {
      method: 'POST',
      body: JSON.stringify({ projects }),
    }),

  // Phase 7: Sharing, Permissions & Public Links
  getShareInfo: (projectId: string) =>
    rawFetch<ProjectShareInfoDto>(`/api/projects/${encodeURIComponent(projectId)}/share`, {
      method: 'GET',
    }),

  inviteCollaborator: (projectId: string, payload: { email: string; role: 'editor' | 'viewer' }) =>
    rawFetch<{ collaborators: CollaboratorMemberDto[] }>(
      `/api/projects/${encodeURIComponent(projectId)}/share/invite`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  updateCollaboratorRole: (projectId: string, userId: string, role: 'editor' | 'viewer') =>
    rawFetch<{ collaborators: CollaboratorMemberDto[] }>(
      `/api/projects/${encodeURIComponent(projectId)}/share/collaborators/${encodeURIComponent(userId)}`,
      { method: 'PATCH', body: JSON.stringify({ role }) },
    ),

  removeCollaborator: (projectId: string, userId: string) =>
    rawFetch<{ collaborators: CollaboratorMemberDto[] }>(
      `/api/projects/${encodeURIComponent(projectId)}/share/collaborators/${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
    ),

  updatePublicLink: (
    projectId: string,
    payload: { isPublicLink?: boolean; publicLinkRole?: 'viewer' | 'editor'; regenerateToken?: boolean },
  ) =>
    rawFetch<{
      isPublicLink: boolean;
      publicLinkRole: 'viewer' | 'editor';
      shareToken: string | null;
    }>(`/api/projects/${encodeURIComponent(projectId)}/share/link`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getSharedProject: (shareToken: string) =>
    rawFetch<{ project: CloudProjectDto; shareToken: string }>(
      `/api/shared/${encodeURIComponent(shareToken)}`,
      { method: 'GET' },
      false,
    ),

  // Phase 7: Pinned Comments
  listComments: (projectId: string, shareToken?: string) => {
    const qs = shareToken ? `?shareToken=${encodeURIComponent(shareToken)}` : '';
    return rawFetch<{ comments: TableComment[] }>(
      `/api/projects/${encodeURIComponent(projectId)}/comments${qs}`,
      { method: 'GET' },
    );
  },

  createComment: (
    projectId: string,
    payload: {
      tableId?: string;
      position?: { x: number; y: number };
      content: string;
      shareToken?: string;
    },
  ) =>
    rawFetch<{ comment: TableComment }>(
      `/api/projects/${encodeURIComponent(projectId)}/comments`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  updateComment: (
    projectId: string,
    commentId: string,
    payload: { resolved?: boolean; content?: string; shareToken?: string },
  ) =>
    rawFetch<{ comment: TableComment }>(
      `/api/projects/${encodeURIComponent(projectId)}/comments/${encodeURIComponent(commentId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
    ),

  deleteComment: (projectId: string, commentId: string) =>
    rawFetch<{ ok: boolean }>(
      `/api/projects/${encodeURIComponent(projectId)}/comments/${encodeURIComponent(commentId)}`,
      { method: 'DELETE' },
    ),

  renderPlantUml: (code: string, serverUrl?: string) =>
    rawFetch<{ svg: string }>('/api/diagram/plantuml', {
      method: 'POST',
      body: JSON.stringify({ code, serverUrl: serverUrl?.trim() || undefined }),
    }),
};
