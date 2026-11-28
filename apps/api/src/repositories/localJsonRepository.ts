import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { SchemaModel, TableComment, VersionSnapshot } from '@tupleloom/shared';
import type {
  IDataRepository,
  StoredCloudProject,
  StoredOAuthLink,
  StoredRefreshToken,
  StoredUserRecord,
} from './types.js';

interface JsonStoreData {
  users: StoredUserRecord[];
  refreshTokens: StoredRefreshToken[];
  projects: StoredCloudProject[];
  comments: TableComment[];
}

/**
 * Zero-setup persistent JSON repository for local development (and pure in-memory when filePath=null for Vitest).
 */
export class LocalJsonRepository implements IDataRepository {
  private data: JsonStoreData;
  private readonly filePath: string | null;

  constructor(filePath: string | null = null) {
    this.filePath = filePath;
    this.data = this.loadFromDisk();
  }

  private loadFromDisk(): JsonStoreData {
    if (!this.filePath) {
      return { users: [], refreshTokens: [], projects: [], comments: [] };
    }
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<JsonStoreData>;
        return {
          users: parsed.users ?? [],
          refreshTokens: parsed.refreshTokens ?? [],
          projects: parsed.projects ?? [],
          comments: parsed.comments ?? [],
        };
      }
    } catch {
      // Start clean if local dev file was corrupted
    }
    return { users: [], refreshTokens: [], projects: [], comments: [] };
  }

  private persist(): void {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
  }

  async findUserById(id: string): Promise<StoredUserRecord | null> {
    return this.data.users.find((u) => u.id === id) ?? null;
  }

  async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const lower = email.trim().toLowerCase();
    return this.data.users.find((u) => u.email.toLowerCase() === lower) ?? null;
  }

  async findUserByOAuth(
    provider: 'google' | 'github',
    providerAccountId: string,
  ): Promise<StoredUserRecord | null> {
    return (
      this.data.users.find((u) =>
        u.oauthLinks.some(
          (l) => l.provider === provider && l.providerAccountId === providerAccountId,
        ),
      ) ?? null
    );
  }

  async createUser(input: {
    email: string;
    displayName: string;
    passwordHash?: string;
    avatarUrl?: string;
    oauthLink?: StoredOAuthLink;
  }): Promise<StoredUserRecord> {
    const now = new Date().toISOString();
    const record: StoredUserRecord = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      email: input.email.trim().toLowerCase(),
      displayName: input.displayName.trim(),
      avatarUrl: input.avatarUrl,
      passwordHash: input.passwordHash,
      oauthLinks: input.oauthLink ? [input.oauthLink] : [],
      createdAt: now,
      updatedAt: now,
    };
    this.data.users.push(record);
    this.persist();
    return record;
  }

  async updateUser(
    id: string,
    patch: Partial<Pick<StoredUserRecord, 'displayName' | 'avatarUrl' | 'passwordHash'>>,
  ): Promise<StoredUserRecord | null> {
    const user = this.data.users.find((u) => u.id === id);
    if (!user) return null;
    if (patch.displayName !== undefined) user.displayName = patch.displayName;
    if (patch.avatarUrl !== undefined) user.avatarUrl = patch.avatarUrl;
    if (patch.passwordHash !== undefined) user.passwordHash = patch.passwordHash;
    user.updatedAt = new Date().toISOString();
    this.persist();
    return user;
  }

  async linkOAuthAccount(
    userId: string,
    link: StoredOAuthLink,
  ): Promise<StoredUserRecord | null> {
    const user = this.data.users.find((u) => u.id === userId);
    if (!user) return null;
    const existing = user.oauthLinks.find(
      (l) => l.provider === link.provider && l.providerAccountId === link.providerAccountId,
    );
    if (!existing) {
      user.oauthLinks.push(link);
      user.updatedAt = new Date().toISOString();
      this.persist();
    } else if (link.avatarUrl && existing.avatarUrl !== link.avatarUrl) {
      existing.avatarUrl = link.avatarUrl;
      user.updatedAt = new Date().toISOString();
      this.persist();
    }
    return user;
  }

  async saveRefreshToken(tokenHash: string, userId: string, expiresAt: Date): Promise<void> {
    this.data.refreshTokens.push({
      id: `rt_${crypto.randomBytes(6).toString('hex')}`,
      tokenHash,
      userId,
      expiresAt: expiresAt.toISOString(),
      createdAt: new Date().toISOString(),
    });
    this.persist();
  }

  async findRefreshToken(tokenHash: string): Promise<StoredRefreshToken | null> {
    return this.data.refreshTokens.find((rt) => rt.tokenHash === tokenHash) ?? null;
  }

  async deleteRefreshToken(tokenHash: string): Promise<void> {
    this.data.refreshTokens = this.data.refreshTokens.filter((rt) => rt.tokenHash !== tokenHash);
    this.persist();
  }

  async listProjectsForUser(userId: string): Promise<StoredCloudProject[]> {
    return this.data.projects
      .filter(
        (p) =>
          p.ownerId === userId || p.collaborators.some((c) => c.userId === userId),
      )
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  async findProjectById(projectId: string): Promise<StoredCloudProject | null> {
    return this.data.projects.find((p) => p.id === projectId) ?? null;
  }

  async createProject(input: {
    id?: string;
    ownerId: string;
    schema: SchemaModel;
    starred?: boolean;
    snapshots?: VersionSnapshot[];
  }): Promise<StoredCloudProject> {
    const now = new Date().toISOString();
    const id = input.id ?? `proj_${crypto.randomBytes(8).toString('hex')}`;
    const project: StoredCloudProject = {
      id,
      ownerId: input.ownerId,
      name: input.schema.name,
      description: input.schema.description,
      engine: input.schema.engine,
      schema: { ...input.schema, id },
      starred: input.starred ?? false,
      trashed: false,
      isPublicLink: false,
      publicLinkRole: 'viewer',
      collaborators: [],
      snapshots: (input.snapshots ?? []).map((s) => ({ ...s, projectId: id })),
      createdAt: now,
      updatedAt: now,
    };
    this.data.projects.push(project);
    this.persist();
    return project;
  }

  async updateProject(
    projectId: string,
    patch: Partial<
      Pick<
        StoredCloudProject,
        'name' | 'description' | 'engine' | 'schema' | 'starred' | 'trashed'
      >
    >,
  ): Promise<StoredCloudProject | null> {
    const proj = this.data.projects.find((p) => p.id === projectId);
    if (!proj) return null;
    if (patch.name !== undefined) proj.name = patch.name;
    if (patch.description !== undefined) proj.description = patch.description;
    if (patch.engine !== undefined) proj.engine = patch.engine;
    if (patch.schema !== undefined) {
      proj.schema = { ...patch.schema, id: projectId };
      proj.name = patch.schema.name;
      proj.engine = patch.schema.engine;
    }
    if (patch.starred !== undefined) proj.starred = patch.starred;
    if (patch.trashed !== undefined) proj.trashed = patch.trashed;
    proj.updatedAt = new Date().toISOString();
    this.persist();
    return proj;
  }

  async deleteProject(projectId: string): Promise<boolean> {
    const before = this.data.projects.length;
    this.data.projects = this.data.projects.filter((p) => p.id !== projectId);
    const deleted = this.data.projects.length < before;
    if (deleted) this.persist();
    return deleted;
  }

  async addSnapshot(projectId: string, snapshot: VersionSnapshot): Promise<VersionSnapshot | null> {
    const proj = this.data.projects.find((p) => p.id === projectId);
    if (!proj) return null;
    const saved: VersionSnapshot = { ...snapshot, projectId };
    proj.snapshots = [saved, ...proj.snapshots];
    proj.updatedAt = new Date().toISOString();
    this.persist();
    return saved;
  }

  async deleteSnapshot(projectId: string, snapshotId: string): Promise<boolean> {
    const proj = this.data.projects.find((p) => p.id === projectId);
    if (!proj) return false;
    const before = proj.snapshots.length;
    proj.snapshots = proj.snapshots.filter((s) => s.id !== snapshotId);
    const deleted = proj.snapshots.length < before;
    if (deleted) this.persist();
    return deleted;
  }

  async findProjectByShareToken(shareToken: string): Promise<StoredCloudProject | null> {
    return this.data.projects.find((p) => p.shareToken === shareToken && p.isPublicLink) ?? null;
  }

  async updateShareSettings(
    projectId: string,
    patch: { isPublicLink?: boolean; publicLinkRole?: 'viewer' | 'editor'; shareToken?: string | null },
  ): Promise<StoredCloudProject | null> {
    const proj = this.data.projects.find((p) => p.id === projectId);
    if (!proj) return null;
    if (patch.isPublicLink !== undefined) proj.isPublicLink = patch.isPublicLink;
    if (patch.publicLinkRole !== undefined) proj.publicLinkRole = patch.publicLinkRole;
    if (patch.shareToken !== undefined) proj.shareToken = patch.shareToken ?? undefined;
    proj.updatedAt = new Date().toISOString();
    this.persist();
    return proj;
  }

  async upsertCollaborator(
    projectId: string,
    userId: string,
    role: 'editor' | 'viewer',
  ): Promise<StoredCloudProject | null> {
    const proj = this.data.projects.find((p) => p.id === projectId);
    const user = this.data.users.find((u) => u.id === userId);
    if (!proj || !user) return null;
    const existing = proj.collaborators.find((c) => c.userId === userId);
    if (existing) {
      existing.role = role;
      existing.displayName = user.displayName;
      existing.avatarUrl = user.avatarUrl;
    } else {
      proj.collaborators.push({
        userId: user.id,
        email: user.email,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        role,
        addedAt: new Date().toISOString(),
      });
    }
    proj.updatedAt = new Date().toISOString();
    this.persist();
    return proj;
  }

  async removeCollaborator(projectId: string, userId: string): Promise<StoredCloudProject | null> {
    const proj = this.data.projects.find((p) => p.id === projectId);
    if (!proj) return null;
    proj.collaborators = proj.collaborators.filter((c) => c.userId !== userId);
    proj.updatedAt = new Date().toISOString();
    this.persist();
    return proj;
  }

  async listComments(projectId: string): Promise<TableComment[]> {
    return this.data.comments
      .filter((c) => c.projectId === projectId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  async createComment(input: {
    projectId: string;
    authorId: string;
    authorName: string;
    authorAvatarUrl?: string;
    tableId?: string;
    position?: { x: number; y: number };
    content: string;
  }): Promise<TableComment | null> {
    const proj = this.data.projects.find((p) => p.id === input.projectId);
    if (!proj) return null;
    const now = new Date().toISOString();
    const comment: TableComment = {
      id: `cmt_${crypto.randomBytes(6).toString('hex')}`,
      projectId: input.projectId,
      tableId: input.tableId,
      position: input.position,
      authorId: input.authorId,
      authorName: input.authorName,
      authorAvatarUrl: input.authorAvatarUrl,
      content: input.content.trim(),
      resolved: false,
      createdAt: now,
      updatedAt: now,
    };
    this.data.comments.push(comment);
    this.persist();
    return comment;
  }

  async updateComment(
    projectId: string,
    commentId: string,
    patch: { resolved?: boolean; content?: string },
  ): Promise<TableComment | null> {
    const cmt = this.data.comments.find((c) => c.id === commentId && c.projectId === projectId);
    if (!cmt) return null;
    if (patch.resolved !== undefined) cmt.resolved = patch.resolved;
    if (patch.content !== undefined) cmt.content = patch.content.trim();
    cmt.updatedAt = new Date().toISOString();
    this.persist();
    return cmt;
  }

  async deleteComment(projectId: string, commentId: string): Promise<boolean> {
    const before = this.data.comments.length;
    this.data.comments = this.data.comments.filter(
      (c) => !(c.id === commentId && c.projectId === projectId),
    );
    const deleted = this.data.comments.length < before;
    if (deleted) this.persist();
    return deleted;
  }
}
