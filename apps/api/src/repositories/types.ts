import type {
  AuthProvider,
  CollaboratorRole,
  EngineType,
  SchemaModel,
  TableComment,
  UserProfile,
  VersionSnapshot,
} from '@tupleloom/shared';

export interface StoredOAuthLink {
  provider: 'google' | 'github';
  providerAccountId: string;
  avatarUrl?: string;
}

export interface StoredUserRecord {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  passwordHash?: string;
  oauthLinks: StoredOAuthLink[];
  createdAt: string;
  updatedAt: string;
}

export interface StoredRefreshToken {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: string;
  createdAt: string;
}

export interface StoredCollaborator {
  userId: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  role: CollaboratorRole;
  addedAt: string;
}

export interface StoredCloudProject {
  id: string;
  ownerId: string;
  name: string;
  description?: string;
  engine: EngineType;
  schema: SchemaModel;
  starred: boolean;
  trashed: boolean;
  isPublicLink: boolean;
  publicLinkRole: 'viewer' | 'editor';
  shareToken?: string;
  collaborators: StoredCollaborator[];
  snapshots: VersionSnapshot[];
  createdAt: string;
  updatedAt: string;
}

export function toUserProfile(user: StoredUserRecord): UserProfile {
  const providers: AuthProvider[] = [];
  const providerAvatars: { google?: string; github?: string } = {};

  if (user.passwordHash) providers.push('local');
  for (const link of user.oauthLinks) {
    if (!providers.includes(link.provider)) {
      providers.push(link.provider);
    }
    if (link.avatarUrl) {
      providerAvatars[link.provider] = link.avatarUrl;
    } else if (link.provider === 'github' && link.providerAccountId) {
      providerAvatars.github = `https://avatars.githubusercontent.com/u/${link.providerAccountId}?v=4`;
    } else if (
      link.provider === 'google' &&
      user.avatarUrl?.includes('googleusercontent.com')
    ) {
      providerAvatars.google = user.avatarUrl;
    }
  }
  if (providers.length === 0) providers.push('local');

  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    providerAvatars:
      providerAvatars.google || providerAvatars.github ? providerAvatars : undefined,
    providers,
    createdAt: user.createdAt,
  };
}

/**
 * Repository Pattern interface decoupling Fastify modules from persistence implementation
 * (PostgreSQL via Prisma ORM in production/Docker vs Local JSON file in zero-setup dev).
 */
export interface IDataRepository {
  // Users & Auth
  findUserById(id: string): Promise<StoredUserRecord | null>;
  findUserByEmail(email: string): Promise<StoredUserRecord | null>;
  findUserByOAuth(
    provider: 'google' | 'github',
    providerAccountId: string,
  ): Promise<StoredUserRecord | null>;
  createUser(input: {
    email: string;
    displayName: string;
    passwordHash?: string;
    avatarUrl?: string;
    oauthLink?: StoredOAuthLink;
  }): Promise<StoredUserRecord>;
  updateUser(
    id: string,
    patch: Partial<Pick<StoredUserRecord, 'displayName' | 'avatarUrl' | 'passwordHash'>>,
  ): Promise<StoredUserRecord | null>;
  linkOAuthAccount(userId: string, link: StoredOAuthLink): Promise<StoredUserRecord | null>;

  // Refresh Tokens
  saveRefreshToken(tokenHash: string, userId: string, expiresAt: Date): Promise<void>;
  findRefreshToken(tokenHash: string): Promise<StoredRefreshToken | null>;
  deleteRefreshToken(tokenHash: string): Promise<void>;

  // Cloud Projects & Snapshots
  listProjectsForUser(userId: string): Promise<StoredCloudProject[]>;
  findProjectById(projectId: string): Promise<StoredCloudProject | null>;
  createProject(input: {
    id?: string;
    ownerId: string;
    schema: SchemaModel;
    starred?: boolean;
    snapshots?: VersionSnapshot[];
  }): Promise<StoredCloudProject>;
  updateProject(
    projectId: string,
    patch: Partial<
      Pick<
        StoredCloudProject,
        'name' | 'description' | 'engine' | 'schema' | 'starred' | 'trashed'
      >
    >,
  ): Promise<StoredCloudProject | null>;
  deleteProject(projectId: string): Promise<boolean>;
  addSnapshot(projectId: string, snapshot: VersionSnapshot): Promise<VersionSnapshot | null>;
  deleteSnapshot(projectId: string, snapshotId: string): Promise<boolean>;

  // Phase 7: Sharing, Permissions & Pinned Comments
  findProjectByShareToken(shareToken: string): Promise<StoredCloudProject | null>;
  updateShareSettings(
    projectId: string,
    patch: { isPublicLink?: boolean; publicLinkRole?: 'viewer' | 'editor'; shareToken?: string | null },
  ): Promise<StoredCloudProject | null>;
  upsertCollaborator(
    projectId: string,
    userId: string,
    role: 'editor' | 'viewer',
  ): Promise<StoredCloudProject | null>;
  removeCollaborator(projectId: string, userId: string): Promise<StoredCloudProject | null>;
  listComments(projectId: string): Promise<TableComment[]>;
  createComment(input: {
    projectId: string;
    authorId: string;
    authorName: string;
    authorAvatarUrl?: string;
    tableId?: string;
    position?: { x: number; y: number };
    content: string;
  }): Promise<TableComment | null>;
  updateComment(
    projectId: string,
    commentId: string,
    patch: { resolved?: boolean; content?: string },
  ): Promise<TableComment | null>;
  deleteComment(projectId: string, commentId: string): Promise<boolean>;
}
