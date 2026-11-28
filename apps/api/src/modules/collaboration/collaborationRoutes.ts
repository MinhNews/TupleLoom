import crypto from 'node:crypto';
import type { CollaboratorRole } from '@tupleloom/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { IDataRepository } from '../../repositories/types.js';
import { authenticateRequest, type JwtPayload } from '../auth/authRoutes.js';
import { resolveProjectRole, type CollabRealtimeHub } from './socketGateway.js';

const InviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(['editor', 'viewer']).default('editor'),
});

const UpdateCollaboratorRoleSchema = z.object({
  role: z.enum(['editor', 'viewer']),
});

const UpdatePublicLinkSchema = z.object({
  isPublicLink: z.boolean().optional(),
  publicLinkRole: z.enum(['viewer', 'editor']).optional(),
  regenerateToken: z.boolean().optional(),
});

const CreateCommentSchema = z.object({
  tableId: z.string().optional(),
  position: z.object({ x: z.number(), y: z.number() }).optional(),
  content: z.string().min(1).max(2000),
  shareToken: z.string().optional(),
});

const UpdateCommentSchema = z.object({
  resolved: z.boolean().optional(),
  content: z.string().min(1).max(2000).optional(),
  shareToken: z.string().optional(),
});

async function tryOptionalAuth(request: FastifyRequest): Promise<JwtPayload | null> {
  try {
    return await request.jwtVerify<JwtPayload>();
  } catch {
    return null;
  }
}

export function registerCollaborationRoutes(
  app: FastifyInstance,
  repo: IDataRepository,
  hub: CollabRealtimeHub,
): void {
  // Get Share & Collaborators info for a project
  app.get('/api/projects/:id/share', async (request, reply) => {
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;
    const { id } = request.params as { id: string };
    const { shareToken } = request.query as { shareToken?: string };

    const project = await repo.findProjectById(id);
    if (!project) return reply.status(404).send({ error: 'Project not found.' });

    const role = resolveProjectRole(project, auth.sub, shareToken);
    if (!role) return reply.status(403).send({ error: 'Access denied.' });

    const owner = await repo.findUserById(project.ownerId);

    return {
      projectId: project.id,
      myRole: role,
      owner: owner
        ? {
            userId: owner.id,
            email: owner.email,
            displayName: owner.displayName,
            avatarUrl: owner.avatarUrl,
            role: 'owner' as CollaboratorRole,
          }
        : null,
      collaborators: project.collaborators,
      isPublicLink: project.isPublicLink,
      publicLinkRole: project.publicLinkRole,
      shareToken: project.shareToken ?? null,
    };
  });

  // Invite collaborator by Email (Owner only)
  app.post('/api/projects/:id/share/invite', async (request, reply) => {
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;
    const { id } = request.params as { id: string };

    const project = await repo.findProjectById(id);
    if (!project) return reply.status(404).send({ error: 'Project not found.' });
    if (project.ownerId !== auth.sub) {
      return reply.status(403).send({ error: 'Only the project owner can invite teammates.' });
    }

    const parsed = InviteSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Please provide a valid email address and role.' });
    }

    const invitee = await repo.findUserByEmail(parsed.data.email);
    if (!invitee) {
      return reply.status(404).send({
        error: `No TupleLoom account found for "${parsed.data.email}". Ask them to sign in once, or share the Public Link instead.`,
      });
    }
    if (invitee.id === project.ownerId) {
      return reply.status(400).send({ error: 'You are already the owner of this project.' });
    }

    const updated = await repo.upsertCollaborator(project.id, invitee.id, parsed.data.role);
    if (!updated) return reply.status(500).send({ error: 'Could not add collaborator.' });

    return reply.status(201).send({
      collaborators: updated.collaborators,
    });
  });

  // Change collaborator role (Owner only)
  app.patch('/api/projects/:id/share/collaborators/:userId', async (request, reply) => {
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;
    const { id, userId } = request.params as { id: string; userId: string };

    const project = await repo.findProjectById(id);
    if (!project) return reply.status(404).send({ error: 'Project not found.' });
    if (project.ownerId !== auth.sub) {
      return reply.status(403).send({ error: 'Only the project owner can manage roles.' });
    }
    if (userId === project.ownerId) {
      return reply.status(400).send({ error: 'Cannot change the project owner role.' });
    }
    if (!project.collaborators.some((c) => c.userId === userId)) {
      return reply.status(404).send({ error: 'Collaborator not found.' });
    }

    const parsed = UpdateCollaboratorRoleSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid role.' });
    }

    const updated = await repo.upsertCollaborator(project.id, userId, parsed.data.role);
    if (!updated) return reply.status(404).send({ error: 'Collaborator not found.' });

    await hub.syncRoomPermissions(project.id);
    return { collaborators: updated.collaborators };
  });

  // Remove collaborator (Owner or self-leave)
  app.delete('/api/projects/:id/share/collaborators/:userId', async (request, reply) => {
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;
    const { id, userId } = request.params as { id: string; userId: string };

    const project = await repo.findProjectById(id);
    if (!project) return reply.status(404).send({ error: 'Project not found.' });
    if (project.ownerId !== auth.sub && auth.sub !== userId) {
      return reply.status(403).send({ error: 'Permission denied.' });
    }

    const updated = await repo.removeCollaborator(project.id, userId);
    await hub.syncRoomPermissions(project.id);
    return { collaborators: updated?.collaborators ?? [] };
  });

  // Toggle / Configure Public Share Link (Owner only)
  app.patch('/api/projects/:id/share/link', async (request, reply) => {
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;
    const { id } = request.params as { id: string };

    const project = await repo.findProjectById(id);
    if (!project) return reply.status(404).send({ error: 'Project not found.' });
    if (project.ownerId !== auth.sub) {
      return reply.status(403).send({ error: 'Only the project owner can change link settings.' });
    }

    const parsed = UpdatePublicLinkSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid link settings.' });
    }

    const nextEnabled = parsed.data.isPublicLink ?? project.isPublicLink;
    let nextToken = project.shareToken;
    if ((nextEnabled && !nextToken) || parsed.data.regenerateToken) {
      nextToken = crypto.randomBytes(12).toString('base64url');
    }

    const updated = await repo.updateShareSettings(project.id, {
      isPublicLink: nextEnabled,
      publicLinkRole: parsed.data.publicLinkRole ?? project.publicLinkRole,
      shareToken: nextToken,
    });
    await hub.syncRoomPermissions(project.id);

    return {
      isPublicLink: updated?.isPublicLink ?? false,
      publicLinkRole: updated?.publicLinkRole ?? 'viewer',
      shareToken: updated?.shareToken ?? null,
    };
  });

  // Public Share Link Resolver (works for BOTH Guests and Signed-In Users!)
  app.get('/api/shared/:shareToken', async (request, reply) => {
    const { shareToken } = request.params as { shareToken: string };
    const project = await repo.findProjectByShareToken(shareToken);
    if (!project || project.trashed) {
      return reply.status(404).send({ error: 'This share link is invalid or has been disabled.' });
    }

    const auth = await tryOptionalAuth(request);
    const role = resolveProjectRole(project, auth?.sub, shareToken) ?? project.publicLinkRole;

    return {
      project: {
        id: project.id,
        ownerId: project.ownerId,
        name: project.name,
        description: project.description,
        engine: project.engine,
        schema: project.schema,
        starred: project.starred,
        trashed: project.trashed,
        role,
        snapshots: project.snapshots,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      },
      shareToken,
    };
  });

  // =========================================================================
  // Pinned Table & Canvas Comments
  // =========================================================================
  app.get('/api/projects/:id/comments', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { shareToken } = request.query as { shareToken?: string };
    const project = await repo.findProjectById(id);
    if (!project) return reply.status(404).send({ error: 'Project not found.' });

    const auth = await tryOptionalAuth(request);
    const role = resolveProjectRole(project, auth?.sub, shareToken);
    if (!role) return reply.status(403).send({ error: 'Access denied.' });

    const comments = await repo.listComments(id);
    return { comments };
  });

  app.post('/api/projects/:id/comments', async (request, reply) => {
    const { id } = request.params as { id: string };
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;

    const project = await repo.findProjectById(id);
    if (!project) return reply.status(404).send({ error: 'Project not found.' });

    const parsed = CreateCommentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Comment content is required.' });
    }

    const role = resolveProjectRole(project, auth.sub, parsed.data.shareToken);
    if (!role) return reply.status(403).send({ error: 'Access denied.' });

    const user = await repo.findUserById(auth.sub);
    if (!user) return reply.status(404).send({ error: 'User not found.' });

    const comment = await repo.createComment({
      projectId: id,
      authorId: user.id,
      authorName: user.displayName,
      authorAvatarUrl: user.avatarUrl,
      tableId: parsed.data.tableId,
      position: parsed.data.position,
      content: parsed.data.content,
    });
    if (!comment) return reply.status(500).send({ error: 'Failed to create comment.' });

    hub.broadcastCommentAdded(id, comment);
    return reply.status(201).send({ comment });
  });

  app.patch('/api/projects/:id/comments/:commentId', async (request, reply) => {
    const { id, commentId } = request.params as { id: string; commentId: string };
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;

    const project = await repo.findProjectById(id);
    if (!project) return reply.status(404).send({ error: 'Project not found.' });

    const parsed = UpdateCommentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid comment update.' });
    }

    const role = resolveProjectRole(project, auth.sub, parsed.data.shareToken);
    if (!role || role === 'viewer') {
      return reply.status(403).send({ error: 'Editor or Owner permission required.' });
    }

    if (parsed.data.content !== undefined) {
      const existingComments = await repo.listComments(id);
      const target = existingComments.find((c) => c.id === commentId);
      if (!target) return reply.status(404).send({ error: 'Comment not found.' });
      if (target.authorId !== auth.sub) {
        return reply.status(403).send({ error: 'Only the comment author can edit its content.' });
      }
    }

    const updated = await repo.updateComment(id, commentId, {
      resolved: parsed.data.resolved,
      content: parsed.data.content,
    });
    if (!updated) return reply.status(404).send({ error: 'Comment not found.' });

    hub.broadcastCommentUpdated(id, updated);
    return { comment: updated };
  });

  app.delete('/api/projects/:id/comments/:commentId', async (request, reply) => {
    const { id, commentId } = request.params as { id: string; commentId: string };
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;

    const project = await repo.findProjectById(id);
    if (!project) return reply.status(404).send({ error: 'Project not found.' });

    const comments = await repo.listComments(id);
    const target = comments.find((c) => c.id === commentId);
    if (!target) return reply.status(404).send({ error: 'Comment not found.' });

    if (target.authorId !== auth.sub && project.ownerId !== auth.sub) {
      return reply.status(403).send({ error: 'Only the author or project owner can delete this comment.' });
    }

    await repo.deleteComment(id, commentId);
    hub.broadcastCommentDeleted(id, commentId);
    return { ok: true };
  });
}
