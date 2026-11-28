import { SchemaModelSchema, VersionSnapshotSchema } from '@tupleloom/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { IDataRepository, StoredCloudProject } from '../../repositories/types.js';
import { authenticateRequest } from '../auth/authRoutes.js';

const CreateProjectSchema = z.object({
  id: z.string().min(1).optional(),
  schema: SchemaModelSchema,
  starred: z.boolean().optional(),
  snapshots: z.array(VersionSnapshotSchema).optional(),
});

const UpdateProjectSchema = z.object({
  schema: SchemaModelSchema.optional(),
  name: z.string().min(1).max(120).optional(),
  starred: z.boolean().optional(),
  trashed: z.boolean().optional(),
});

const MigrateProjectsSchema = z.object({
  projects: z.array(CreateProjectSchema).max(50),
});

const CreateSnapshotSchema = z.object({
  id: z.string().min(1).optional(),
  label: z.string().min(1).max(80),
  summary: z.string().max(240).optional(),
  schema: SchemaModelSchema,
});

function getUserRoleForProject(
  project: StoredCloudProject,
  userId: string,
): 'owner' | 'editor' | 'viewer' | null {
  if (project.ownerId === userId) return 'owner';
  const collab = project.collaborators.find((c) => c.userId === userId);
  return collab?.role ?? null;
}

export function registerProjectRoutes(app: FastifyInstance, repo: IDataRepository): void {
  // List all Cloud projects owned by or shared with current user
  app.get('/api/projects', async (request, reply) => {
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;

    const projects = await repo.listProjectsForUser(auth.sub);
    return {
      projects: projects.map((p) => ({
        ...p,
        role: getUserRoleForProject(p, auth.sub) ?? 'viewer',
      })),
    };
  });

  // Fetch single Cloud project
  app.get('/api/projects/:id', async (request, reply) => {
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;
    const { id } = request.params as { id: string };

    const project = await repo.findProjectById(id);
    if (!project) return reply.status(404).send({ error: 'Project not found.' });

    const role = getUserRoleForProject(project, auth.sub);
    if (!role) return reply.status(403).send({ error: 'Access denied.' });

    return { project: { ...project, role } };
  });

  // Create new Cloud project
  app.post('/api/projects', async (request, reply) => {
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;

    const parsed = CreateProjectSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid project payload.' });
    }

    if (parsed.data.id) {
      const clash = await repo.findProjectById(parsed.data.id);
      if (clash) {
        return reply.status(409).send({ error: 'Project with this ID already exists.' });
      }
    }

    const created = await repo.createProject({
      id: parsed.data.id,
      ownerId: auth.sub,
      schema: parsed.data.schema,
      starred: parsed.data.starred,
      snapshots: parsed.data.snapshots,
    });

    return reply.status(201).send({ project: { ...created, role: 'owner' } });
  });

  // Update / Sync existing Cloud project
  app.put('/api/projects/:id', async (request, reply) => {
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;
    const { id } = request.params as { id: string };

    const existing = await repo.findProjectById(id);
    if (!existing) return reply.status(404).send({ error: 'Project not found.' });

    const role = getUserRoleForProject(existing, auth.sub);
    if (role !== 'owner' && role !== 'editor') {
      return reply.status(403).send({ error: 'Editor or Owner permission required.' });
    }

    const parsed = UpdateProjectSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid project update payload.' });
    }

    // Only the project owner may trash/restore or star the project globally
    if (
      role !== 'owner' &&
      (parsed.data.trashed !== undefined || parsed.data.starred !== undefined)
    ) {
      return reply.status(403).send({ error: 'Only the project owner can trash or star this project.' });
    }

    const updated = await repo.updateProject(id, parsed.data);
    return { project: updated ? { ...updated, role } : null };
  });

  // Permanently delete Cloud project (Owner only)
  app.delete('/api/projects/:id', async (request, reply) => {
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;
    const { id } = request.params as { id: string };

    const existing = await repo.findProjectById(id);
    if (!existing) return reply.status(404).send({ error: 'Project not found.' });
    if (existing.ownerId !== auth.sub) {
      return reply.status(403).send({ error: 'Only the project owner can permanently delete it.' });
    }

    await repo.deleteProject(id);
    return { ok: true };
  });

  // Guest-to-Cloud Bulk Migration (uploads local IndexedDB projects into the signed-in account)
  app.post('/api/projects/migrate', async (request, reply) => {
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;

    const parsed = MigrateProjectsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid migration payload.' });
    }

    const existingUserProjects = await repo.listProjectsForUser(auth.sub);
    const takenNames = new Set(
      existingUserProjects
        .filter((p) => !p.trashed)
        .map((p) => p.name.trim().toLowerCase()),
    );

    const resolveUniqueName = (rawName: string): string => {
      const base = rawName.trim() || 'Untitled Database';
      if (!takenNames.has(base.toLowerCase())) {
        takenNames.add(base.toLowerCase());
        return base;
      }
      const stripped = base.replace(/\s*\(\d+\)$/, '').trim() || base;
      let counter = 1;
      while (takenNames.has(`${stripped} (${counter})`.toLowerCase())) {
        counter++;
      }
      const finalName = `${stripped} (${counter})`;
      takenNames.add(finalName.toLowerCase());
      return finalName;
    };

    const migrated: StoredCloudProject[] = [];
    for (const item of parsed.data.projects) {
      const existing = item.id ? await repo.findProjectById(item.id) : null;
      if (existing && existing.ownerId === auth.sub) {
        const updated = await repo.updateProject(existing.id, {
          schema: item.schema,
          starred: item.starred,
        });
        if (updated) migrated.push(updated);
      } else {
        const uniqueName = resolveUniqueName(item.schema.name);
        const created = await repo.createProject({
          ownerId: auth.sub,
          schema: { ...item.schema, name: uniqueName },
          starred: item.starred,
          snapshots: item.snapshots,
        });
        migrated.push(created);
      }
    }

    return reply.status(201).send({
      migratedCount: migrated.length,
      projects: migrated.map((p) => ({ ...p, role: 'owner' as const })),
    });
  });

  // Cloud Version Snapshots
  app.post('/api/projects/:id/snapshots', async (request, reply) => {
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;
    const { id } = request.params as { id: string };

    const existing = await repo.findProjectById(id);
    if (!existing) return reply.status(404).send({ error: 'Project not found.' });
    const role = getUserRoleForProject(existing, auth.sub);
    if (role !== 'owner' && role !== 'editor') {
      return reply.status(403).send({ error: 'Insufficient permissions.' });
    }

    const parsed = CreateSnapshotSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'Invalid snapshot payload.' });

    const snap = await repo.addSnapshot(id, {
      id: parsed.data.id ?? `snap_${Date.now().toString(36)}`,
      projectId: id,
      label: parsed.data.label,
      summary: parsed.data.summary,
      schema: parsed.data.schema,
      createdBy: auth.email,
      createdAt: new Date().toISOString(),
    });

    return reply.status(201).send({ snapshot: snap });
  });

  app.delete('/api/projects/:id/snapshots/:snapshotId', async (request, reply) => {
    const auth = await authenticateRequest(request, reply);
    if (!auth) return;
    const { id, snapshotId } = request.params as { id: string; snapshotId: string };

    const existing = await repo.findProjectById(id);
    if (!existing) return reply.status(404).send({ error: 'Project not found.' });
    const role = getUserRoleForProject(existing, auth.sub);
    if (role !== 'owner' && role !== 'editor') {
      return reply.status(403).send({ error: 'Editor or Owner permission required.' });
    }

    await repo.deleteSnapshot(id, snapshotId);
    return { ok: true };
  });
}
