import { PrismaClient, type Prisma } from '@prisma/client';
import type {
  CollaboratorRole,
  EngineType,
  SchemaModel,
  TableComment,
  VersionSnapshot,
} from '@tupleloom/shared';
import type {
  IDataRepository,
  StoredCloudProject,
  StoredOAuthLink,
  StoredRefreshToken,
  StoredUserRecord,
} from './types.js';

type PrismaUserWithLinks = Prisma.UserGetPayload<{
  include: { accounts: true };
}>;

type PrismaProjectWithRelations = Prisma.ProjectGetPayload<{
  include: {
    collaborators: {
      include: { user: true };
    };
    snapshots: true;
  };
}>;

function mapUser(u: PrismaUserWithLinks): StoredUserRecord {
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    avatarUrl: u.avatarUrl ?? undefined,
    passwordHash: u.passwordHash ?? undefined,
    oauthLinks: u.accounts
      .filter((a): a is typeof a & { provider: 'google' | 'github' } =>
        a.provider === 'google' || a.provider === 'github',
      )
      .map((a) => ({
        provider: a.provider,
        providerAccountId: a.providerAccountId,
        avatarUrl: a.avatarUrl ?? undefined,
      })),
    createdAt: u.createdAt.toISOString(),
    updatedAt: u.updatedAt.toISOString(),
  };
}

function mapSnapshot(s: PrismaProjectWithRelations['snapshots'][number]): VersionSnapshot {
  return {
    id: s.id,
    projectId: s.projectId,
    label: s.label,
    summary: s.summary ?? undefined,
    schema: s.schemaJson as unknown as SchemaModel,
    createdBy: s.createdBy ?? undefined,
    createdAt: s.createdAt.toISOString(),
  };
}

function mapProject(p: PrismaProjectWithRelations): StoredCloudProject {
  const schema = p.schemaJson as unknown as SchemaModel;
  return {
    id: p.id,
    ownerId: p.ownerId,
    name: p.name,
    description: p.description ?? undefined,
    engine: (p.engine as EngineType) ?? 'postgresql',
    schema: { ...schema, id: p.id },
    starred: p.starred,
    trashed: p.trashed,
    isPublicLink: p.isPublicLink,
    publicLinkRole: p.publicLinkRole === 'editor' ? 'editor' : 'viewer',
    shareToken: p.shareToken ?? undefined,
    collaborators: p.collaborators.map((c) => ({
      userId: c.userId,
      email: c.user.email,
      displayName: c.user.displayName,
      avatarUrl: c.user.avatarUrl ?? undefined,
      role: (c.role as CollaboratorRole) ?? 'editor',
      addedAt: c.createdAt.toISOString(),
    })),
    snapshots: [...p.snapshots]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map(mapSnapshot),
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

/**
 * Production PostgreSQL repository powered by Prisma ORM.
 * Activated automatically whenever DATABASE_URL is configured in apps/api/.env.
 */
export class PrismaRepository implements IDataRepository {
  private readonly prisma: PrismaClient;

  constructor(prismaClient?: PrismaClient) {
    this.prisma = prismaClient ?? new PrismaClient();
  }

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }

  async findUserById(id: string): Promise<StoredUserRecord | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { accounts: true },
    });
    return user ? mapUser(user) : null;
  }

  async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      include: { accounts: true },
    });
    return user ? mapUser(user) : null;
  }

  async findUserByOAuth(
    provider: 'google' | 'github',
    providerAccountId: string,
  ): Promise<StoredUserRecord | null> {
    const account = await this.prisma.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider,
          providerAccountId,
        },
      },
      include: {
        user: {
          include: { accounts: true },
        },
      },
    });
    return account ? mapUser(account.user) : null;
  }

  async createUser(input: {
    email: string;
    displayName: string;
    passwordHash?: string;
    avatarUrl?: string;
    oauthLink?: StoredOAuthLink;
  }): Promise<StoredUserRecord> {
    const created = await this.prisma.user.create({
      data: {
        email: input.email.trim().toLowerCase(),
        displayName: input.displayName.trim(),
        passwordHash: input.passwordHash ?? null,
        avatarUrl: input.avatarUrl ?? null,
        accounts: input.oauthLink
          ? {
              create: {
                provider: input.oauthLink.provider,
                providerAccountId: input.oauthLink.providerAccountId,
                avatarUrl: input.oauthLink.avatarUrl ?? null,
              },
            }
          : undefined,
      },
      include: { accounts: true },
    });
    return mapUser(created);
  }

  async updateUser(
    id: string,
    patch: Partial<Pick<StoredUserRecord, 'displayName' | 'avatarUrl' | 'passwordHash'>>,
  ): Promise<StoredUserRecord | null> {
    try {
      const updated = await this.prisma.user.update({
        where: { id },
        data: {
          ...(patch.displayName !== undefined ? { displayName: patch.displayName } : {}),
          ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl } : {}),
          ...(patch.passwordHash !== undefined ? { passwordHash: patch.passwordHash } : {}),
        },
        include: { accounts: true },
      });
      return mapUser(updated);
    } catch {
      return null;
    }
  }

  async linkOAuthAccount(
    userId: string,
    link: StoredOAuthLink,
  ): Promise<StoredUserRecord | null> {
    await this.prisma.oAuthAccount.upsert({
      where: {
        provider_providerAccountId: {
          provider: link.provider,
          providerAccountId: link.providerAccountId,
        },
      },
      update: {
        ...(link.avatarUrl ? { avatarUrl: link.avatarUrl } : {}),
      },
      create: {
        userId,
        provider: link.provider,
        providerAccountId: link.providerAccountId,
        avatarUrl: link.avatarUrl ?? null,
      },
    });
    return this.findUserById(userId);
  }

  async saveRefreshToken(tokenHash: string, userId: string, expiresAt: Date): Promise<void> {
    await this.prisma.refreshToken.create({
      data: {
        tokenHash,
        userId,
        expiresAt,
      },
    });
  }

  async findRefreshToken(tokenHash: string): Promise<StoredRefreshToken | null> {
    const token = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });
    if (!token) return null;
    return {
      id: token.id,
      tokenHash: token.tokenHash,
      userId: token.userId,
      expiresAt: token.expiresAt.toISOString(),
      createdAt: token.createdAt.toISOString(),
    };
  }

  async deleteRefreshToken(tokenHash: string): Promise<void> {
    await this.prisma.refreshToken.deleteMany({
      where: { tokenHash },
    });
  }

  async listProjectsForUser(userId: string): Promise<StoredCloudProject[]> {
    const projects = await this.prisma.project.findMany({
      where: {
        OR: [{ ownerId: userId }, { collaborators: { some: { userId } } }],
      },
      include: {
        collaborators: { include: { user: true } },
        snapshots: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
    return projects.map(mapProject);
  }

  async findProjectById(projectId: string): Promise<StoredCloudProject | null> {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      include: {
        collaborators: { include: { user: true } },
        snapshots: true,
      },
    });
    return project ? mapProject(project) : null;
  }

  async createProject(input: {
    id?: string;
    ownerId: string;
    schema: SchemaModel;
    starred?: boolean;
    snapshots?: VersionSnapshot[];
  }): Promise<StoredCloudProject> {
    const created = await this.prisma.project.create({
      data: {
        ...(input.id ? { id: input.id } : {}),
        ownerId: input.ownerId,
        name: input.schema.name,
        description: input.schema.description ?? null,
        engine: input.schema.engine,
        schemaJson: input.schema as unknown as Prisma.InputJsonValue,
        starred: input.starred ?? false,
        snapshots: input.snapshots?.length
          ? {
              create: input.snapshots.map((s) => ({
                id: s.id,
                label: s.label,
                summary: s.summary ?? null,
                schemaJson: s.schema as unknown as Prisma.InputJsonValue,
                createdBy: s.createdBy ?? null,
                createdAt: s.createdAt ? new Date(s.createdAt) : new Date(),
              })),
            }
          : undefined,
      },
      include: {
        collaborators: { include: { user: true } },
        snapshots: true,
      },
    });
    return mapProject(created);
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
    try {
      const updated = await this.prisma.project.update({
        where: { id: projectId },
        data: {
          ...(patch.name !== undefined ? { name: patch.name } : {}),
          ...(patch.description !== undefined ? { description: patch.description } : {}),
          ...(patch.engine !== undefined ? { engine: patch.engine } : {}),
          ...(patch.schema !== undefined
            ? {
                name: patch.schema.name,
                engine: patch.schema.engine,
                schemaJson: {
                  ...patch.schema,
                  id: projectId,
                } as unknown as Prisma.InputJsonValue,
              }
            : {}),
          ...(patch.starred !== undefined ? { starred: patch.starred } : {}),
          ...(patch.trashed !== undefined ? { trashed: patch.trashed } : {}),
        },
        include: {
          collaborators: { include: { user: true } },
          snapshots: true,
        },
      });
      return mapProject(updated);
    } catch {
      return null;
    }
  }

  async deleteProject(projectId: string): Promise<boolean> {
    try {
      await this.prisma.project.delete({ where: { id: projectId } });
      return true;
    } catch {
      return false;
    }
  }

  async addSnapshot(projectId: string, snapshot: VersionSnapshot): Promise<VersionSnapshot | null> {
    try {
      const created = await this.prisma.projectSnapshot.create({
        data: {
          id: snapshot.id,
          projectId,
          label: snapshot.label,
          summary: snapshot.summary ?? null,
          schemaJson: snapshot.schema as unknown as Prisma.InputJsonValue,
          createdBy: snapshot.createdBy ?? null,
        },
      });
      return mapSnapshot(created);
    } catch {
      return null;
    }
  }

  async deleteSnapshot(projectId: string, snapshotId: string): Promise<boolean> {
    const res = await this.prisma.projectSnapshot.deleteMany({
      where: {
        id: snapshotId,
        projectId,
      },
    });
    return res.count > 0;
  }

  async findProjectByShareToken(shareToken: string): Promise<StoredCloudProject | null> {
    const project = await this.prisma.project.findFirst({
      where: { shareToken, isPublicLink: true },
      include: {
        collaborators: { include: { user: true } },
        snapshots: true,
      },
    });
    return project ? mapProject(project) : null;
  }

  async updateShareSettings(
    projectId: string,
    patch: { isPublicLink?: boolean; publicLinkRole?: 'viewer' | 'editor'; shareToken?: string | null },
  ): Promise<StoredCloudProject | null> {
    try {
      const updated = await this.prisma.project.update({
        where: { id: projectId },
        data: {
          ...(patch.isPublicLink !== undefined ? { isPublicLink: patch.isPublicLink } : {}),
          ...(patch.publicLinkRole !== undefined ? { publicLinkRole: patch.publicLinkRole } : {}),
          ...(patch.shareToken !== undefined ? { shareToken: patch.shareToken } : {}),
        },
        include: {
          collaborators: { include: { user: true } },
          snapshots: true,
        },
      });
      return mapProject(updated);
    } catch {
      return null;
    }
  }

  async upsertCollaborator(
    projectId: string,
    userId: string,
    role: 'editor' | 'viewer',
  ): Promise<StoredCloudProject | null> {
    try {
      await this.prisma.projectCollaborator.upsert({
        where: { projectId_userId: { projectId, userId } },
        update: { role },
        create: { projectId, userId, role },
      });
      return this.findProjectById(projectId);
    } catch {
      return null;
    }
  }

  async removeCollaborator(projectId: string, userId: string): Promise<StoredCloudProject | null> {
    await this.prisma.projectCollaborator.deleteMany({
      where: { projectId, userId },
    });
    return this.findProjectById(projectId);
  }

  async listComments(projectId: string): Promise<TableComment[]> {
    const rows = await this.prisma.projectComment.findMany({
      where: { projectId },
      include: { author: true },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => ({
      id: r.id,
      projectId: r.projectId,
      tableId: r.tableId ?? undefined,
      position:
        r.posX !== null && r.posY !== null ? { x: r.posX, y: r.posY } : undefined,
      authorId: r.authorId,
      authorName: r.author.displayName,
      authorAvatarUrl: r.author.avatarUrl ?? undefined,
      content: r.content,
      resolved: r.resolved,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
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
    try {
      const created = await this.prisma.projectComment.create({
        data: {
          projectId: input.projectId,
          authorId: input.authorId,
          tableId: input.tableId ?? null,
          posX: input.position?.x ?? null,
          posY: input.position?.y ?? null,
          content: input.content.trim(),
        },
        include: { author: true },
      });
      return {
        id: created.id,
        projectId: created.projectId,
        tableId: created.tableId ?? undefined,
        position:
          created.posX !== null && created.posY !== null
            ? { x: created.posX, y: created.posY }
            : undefined,
        authorId: created.authorId,
        authorName: created.author.displayName,
        authorAvatarUrl: created.author.avatarUrl ?? undefined,
        content: created.content,
        resolved: created.resolved,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      };
    } catch {
      return null;
    }
  }

  async updateComment(
    projectId: string,
    commentId: string,
    patch: { resolved?: boolean; content?: string },
  ): Promise<TableComment | null> {
    try {
      const existing = await this.prisma.projectComment.findFirst({
        where: { id: commentId, projectId },
      });
      if (!existing) return null;
      const updated = await this.prisma.projectComment.update({
        where: { id: commentId },
        data: {
          ...(patch.resolved !== undefined ? { resolved: patch.resolved } : {}),
          ...(patch.content !== undefined ? { content: patch.content.trim() } : {}),
        },
        include: { author: true },
      });
      return {
        id: updated.id,
        projectId: updated.projectId,
        tableId: updated.tableId ?? undefined,
        position:
          updated.posX !== null && updated.posY !== null
            ? { x: updated.posX, y: updated.posY }
            : undefined,
        authorId: updated.authorId,
        authorName: updated.author.displayName,
        authorAvatarUrl: updated.author.avatarUrl ?? undefined,
        content: updated.content,
        resolved: updated.resolved,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      };
    } catch {
      return null;
    }
  }

  async deleteComment(projectId: string, commentId: string): Promise<boolean> {
    const res = await this.prisma.projectComment.deleteMany({
      where: { id: commentId, projectId },
    });
    return res.count > 0;
  }
}
