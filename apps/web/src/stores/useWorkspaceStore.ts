import type {
  CollaboratorRole,
  DiagramPage,
  EngineType,
  SchemaModel,
  VersionSnapshot,
} from '@tupleloom/shared';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import { create } from 'zustand';
import { diffSchemas } from '@/core/diff/schemaDiff';
import { createSchemaFromPrompt, SCHEMA_TEMPLATES } from '@/core/templates/templates';
import { apiClient, getApiAccessToken, type CloudProjectDto } from '@/services/apiClient';
import { useSchemaStore } from '@/stores/useSchemaStore';

export interface StoredProject {
  id: string;
  schema: SchemaModel;
  snapshots: VersionSnapshot[];
  starred: boolean;
  trashed: boolean;
  storageMode: 'local' | 'cloud';
  role?: CollaboratorRole;
  createdAt: string;
  updatedAt: string;
}

const IDB_PROJECTS_KEY = 'tupleloom-projects-v1';
const NAV_STATE_KEY = 'tupleloom-nav-v1';

export type WorkspaceView = 'landing' | 'dashboard' | 'studio';

function isWorkspacePath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === '/app' || normalized === '/workspace';
}

function readInitialNavState(): { activeView: WorkspaceView; activeProjectId: string | null } {
  if (typeof window === 'undefined') {
    return { activeView: 'landing', activeProjectId: null };
  }
  const params = new URLSearchParams(window.location.search);
  if (params.get('share') || params.get('auth_token')) {
    return { activeView: 'dashboard', activeProjectId: null };
  }
  const urlProjectId = params.get('project');
  if (urlProjectId) {
    return { activeView: 'studio', activeProjectId: urlProjectId };
  }
  if (isWorkspacePath(window.location.pathname)) {
    return { activeView: 'dashboard', activeProjectId: null };
  }
  return { activeView: 'landing', activeProjectId: null };
}

function saveNavState(
  activeView: WorkspaceView,
  activeProjectId: string | null,
  options?: { preserveShare?: boolean; replace?: boolean },
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NAV_STATE_KEY, JSON.stringify({ activeView, activeProjectId }));
  } catch {
    // Ignore storage errors
  }
  const params = new URLSearchParams(window.location.search);
  let targetUrl: string;

  if (activeView === 'studio' && activeProjectId) {
    if (params.get('share')) {
      return;
    }
    params.set('project', activeProjectId);
    targetUrl = `/app?${params.toString()}`;
  } else if (activeView === 'dashboard') {
    params.delete('project');
    if (!options?.preserveShare) {
      params.delete('share');
    }
    const qs = params.toString();
    targetUrl = qs ? `/app?${qs}` : '/app';
  } else {
    // Landing page at root '/'
    params.delete('project');
    if (!options?.preserveShare) {
      params.delete('share');
    }
    const qs = params.toString();
    targetUrl = qs ? `/?${qs}` : '/';
  }

  const currentUrl = `${window.location.pathname}${window.location.search}`;
  if (currentUrl !== targetUrl) {
    if (options?.replace) {
      window.history.replaceState({}, '', targetUrl);
    } else {
      window.history.pushState({}, '', targetUrl);
    }
  }
}

interface WorkspaceState {
  activeView: WorkspaceView;
  activeProjectId: string | null;
  projects: StoredProject[];
  hydrated: boolean;
  syncing: boolean;

  hydrateProjects: () => Promise<void>;
  openProject: (projectId: string) => StoredProject | undefined;
  goToDashboard: () => void;
  goToLanding: () => void;
  syncFromUrl: () => void;
  createBlankProject: (engine: EngineType, name?: string) => StoredProject;
  createDiagramProject: (name?: string, initialPages?: DiagramPage[]) => StoredProject;
  createFromTemplate: (templateId: string, engine: EngineType) => StoredProject;
  createFromPrompt: (prompt: string, engine: EngineType) => StoredProject;
  saveActiveSchema: (schema: SchemaModel) => void;
  toggleStar: (projectId: string) => void;
  renameProject: (projectId: string, name: string) => string;
  duplicateProject: (projectId: string) => StoredProject | undefined;
  moveToTrash: (projectId: string) => void;
  restoreFromTrash: (projectId: string) => void;
  deleteForever: (projectId: string) => void;
  createSnapshot: (projectId: string, label: string, summary?: string) => VersionSnapshot | undefined;
  autoCheckpointIfChanged: (projectId: string, schema: SchemaModel) => VersionSnapshot | undefined;
  deleteSnapshot: (projectId: string, snapshotId: string) => void;
  syncWithCloud: () => Promise<void>;
  migrateLocalProjectsToCloud: () => Promise<number>;
  ensureProjectOnCloud: (projectId: string) => Promise<boolean>;
  openSharedProject: (project: CloudProjectDto) => StoredProject;
  clearCloudProjectsOnLogout: () => void;
}

/**
 * Ensures project names remain unique among active projects by appending (1), (2), ...
 */
export function makeUniqueProjectName(
  desiredName: string,
  projects: StoredProject[],
  excludeProjectId?: string,
): string {
  const base = desiredName.trim() || 'Untitled Database';
  const taken = new Set(
    projects
      .filter((p) => !p.trashed && p.id !== excludeProjectId)
      .map((p) => p.schema.name.trim().toLowerCase()),
  );

  if (!taken.has(base.toLowerCase())) {
    return base;
  }

  // Strip an existing trailing " (N)" so duplicating "Demo (1)" yields "Demo (2)" instead of "Demo (1) (1)"
  const strippedBase = base.replace(/\s*\(\d+\)$/, '').trim() || base;
  let counter = 1;
  while (taken.has(`${strippedBase} (${counter})`.toLowerCase())) {
    counter++;
  }
  return `${strippedBase} (${counter})`;
}

function persistProjectsAsync(projects: StoredProject[]): void {
  if (typeof window === 'undefined' || typeof window.indexedDB === 'undefined') return;
  void idbSet(IDB_PROJECTS_KEY, projects).catch(() => {
    // Ignore IDB quota/private-mode errors gracefully
  });
}

const initialNav = readInitialNavState();

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  activeView: initialNav.activeView,
  activeProjectId: initialNav.activeProjectId,
  projects: [],
  hydrated: false,
  syncing: false,

  hydrateProjects: async () => {
    if (get().hydrated) return;
    if (typeof window === 'undefined' || typeof window.indexedDB === 'undefined') {
      set({ hydrated: true });
      return;
    }
    try {
      const saved = await idbGet<StoredProject[]>(IDB_PROJECTS_KEY);
      const list = Array.isArray(saved) ? saved : [];

      const { activeView, activeProjectId } = get();
      if (activeView === 'studio' && activeProjectId) {
        const match = list.find((p) => p.id === activeProjectId && !p.trashed);
        if (match) {
          useSchemaStore.getState().loadSchema(match.schema);
          set({ projects: list, hydrated: true });
          saveNavState('studio', match.id);
          return;
        }
      }

      set({ projects: list, hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },

  openProject: (projectId) => {
    const found = get().projects.find((p) => p.id === projectId && !p.trashed);
    if (!found) return undefined;
    set({ activeProjectId: found.id, activeView: 'studio' });
    saveNavState('studio', found.id);
    return found;
  },

  goToDashboard: () => {
    set({ activeView: 'dashboard', activeProjectId: null });
    saveNavState('dashboard', null);
  },

  goToLanding: () => {
    set({ activeView: 'landing', activeProjectId: null });
    saveNavState('landing', null);
  },

  syncFromUrl: () => {
    const next = readInitialNavState();
    if (next.activeView === 'studio' && next.activeProjectId) {
      const match = get().projects.find((p) => p.id === next.activeProjectId && !p.trashed);
      if (match) {
        useSchemaStore.getState().loadSchema(match.schema);
        set({ activeView: 'studio', activeProjectId: match.id });
        return;
      }
      set({ activeView: 'dashboard', activeProjectId: null });
      return;
    }
    set({ activeView: next.activeView, activeProjectId: null });
  },

  createBlankProject: (engine, name) => {
    const uniqueName = makeUniqueProjectName(name ?? 'Untitled Database', get().projects);
    const schema = createSchemaFromPrompt(uniqueName, engine);
    schema.name = uniqueName;
    const now = new Date().toISOString();
    const isSignedIn = Boolean(getApiAccessToken());
    const project: StoredProject = {
      id: schema.id,
      schema,
      snapshots: [
        {
          id: `snap_${Date.now().toString(36)}`,
          projectId: schema.id,
          label: 'Auto · v1.0',
          schema: structuredClone(schema),
          createdAt: now,
        },
      ],
      starred: false,
      trashed: false,
      storageMode: isSignedIn ? 'cloud' : 'local',
      createdAt: now,
      updatedAt: now,
    };
    const next = [project, ...get().projects];
    set({ projects: next, activeProjectId: project.id, activeView: 'studio' });
    saveNavState('studio', project.id);
    persistProjectsAsync(next);
    if (isSignedIn) {
      void apiClient
        .createProject({ id: project.id, schema: project.schema, snapshots: project.snapshots })
        .catch(() => {
          // Offline resilience: stays persisted locally until next sync
        });
    }
    return project;
  },

  createDiagramProject: (name, initialPages) => {
    const uniqueName = makeUniqueProjectName(name ?? 'Untitled Diagram', get().projects);
    const now = new Date().toISOString();
    const pages: DiagramPage[] =
      initialPages && initialPages.length > 0
        ? initialPages
        : [{ id: `page_${Date.now().toString(36)}`, name: 'Page 1', nodes: [], edges: [] }];
    const schema: SchemaModel = {
      id: `diag_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: uniqueName,
      projectType: 'diagram',
      engine: 'postgresql',
      tables: [],
      relations: [],
      groups: [],
      notes: [],
      diagram: {
        activePageId: pages[0]!.id,
        pages,
      },
      updatedAt: now,
    };
    const isSignedIn = Boolean(getApiAccessToken());
    const project: StoredProject = {
      id: schema.id,
      schema,
      snapshots: [
        {
          id: `snap_${Date.now().toString(36)}`,
          projectId: schema.id,
          label: 'Auto · v1.0',
          schema: structuredClone(schema),
          createdAt: now,
        },
      ],
      starred: false,
      trashed: false,
      storageMode: isSignedIn ? 'cloud' : 'local',
      createdAt: now,
      updatedAt: now,
    };
    const next = [project, ...get().projects];
    set({ projects: next, activeProjectId: project.id, activeView: 'studio' });
    saveNavState('studio', project.id);
    persistProjectsAsync(next);
    if (isSignedIn) {
      void apiClient
        .createProject({ id: project.id, schema: project.schema, snapshots: project.snapshots })
        .catch(() => {});
    }
    return project;
  },

  createFromTemplate: (templateId, engine) => {
    const tpl = SCHEMA_TEMPLATES.find((t) => t.id === templateId) ?? SCHEMA_TEMPLATES[0]!;
    const rawSchema = tpl.build(engine);
    const uniqueName = makeUniqueProjectName(rawSchema.name, get().projects);
    const schema = { ...rawSchema, name: uniqueName };
    const now = new Date().toISOString();
    const isSignedIn = Boolean(getApiAccessToken());
    const project: StoredProject = {
      id: schema.id,
      schema,
      snapshots: [
        {
          id: `snap_${Date.now().toString(36)}`,
          projectId: schema.id,
          label: 'v1.0 — Template Base',
          schema,
          createdAt: now,
        },
      ],
      starred: false,
      trashed: false,
      storageMode: isSignedIn ? 'cloud' : 'local',
      createdAt: now,
      updatedAt: now,
    };
    const next = [project, ...get().projects];
    set({ projects: next, activeProjectId: project.id, activeView: 'studio' });
    saveNavState('studio', project.id);
    persistProjectsAsync(next);
    if (isSignedIn) {
      void apiClient
        .createProject({ id: project.id, schema: project.schema, snapshots: project.snapshots })
        .catch(() => {});
    }
    return project;
  },

  createFromPrompt: (prompt, engine) => {
    const rawSchema = createSchemaFromPrompt(prompt, engine);
    const uniqueName = makeUniqueProjectName(rawSchema.name, get().projects);
    const schema = { ...rawSchema, name: uniqueName };
    const now = new Date().toISOString();
    const isSignedIn = Boolean(getApiAccessToken());
    const project: StoredProject = {
      id: schema.id,
      schema,
      snapshots: [
        {
          id: `snap_${Date.now().toString(36)}`,
          projectId: schema.id,
          label: 'Auto · v1.0',
          schema: structuredClone(schema),
          createdAt: now,
        },
      ],
      starred: false,
      trashed: false,
      storageMode: isSignedIn ? 'cloud' : 'local',
      createdAt: now,
      updatedAt: now,
    };
    const next = [project, ...get().projects];
    set({ projects: next, activeProjectId: project.id, activeView: 'studio' });
    saveNavState('studio', project.id);
    persistProjectsAsync(next);
    if (isSignedIn) {
      void apiClient
        .createProject({ id: project.id, schema: project.schema, snapshots: project.snapshots })
        .catch(() => {});
    }
    return project;
  },

  saveActiveSchema: (schema) => {
    const activeId = get().activeProjectId ?? schema.id;
    const existing = get().projects.find((p) => p.id === activeId);
    // Never overwrite or push edits for read-only Viewer projects
    if (existing?.role === 'viewer') return;
    const isSignedIn = Boolean(getApiAccessToken());
    const now = new Date().toISOString();
    const next = existing
      ? get().projects.map((p) =>
          p.id === activeId
            ? { ...p, schema, storageMode: isSignedIn ? 'cloud' : p.storageMode, updatedAt: now }
            : p,
        )
      : [
          {
            id: activeId,
            schema,
            snapshots: [],
            starred: false,
            trashed: false,
            storageMode: isSignedIn ? ('cloud' as const) : ('local' as const),
            role: 'owner' as const,
            createdAt: now,
            updatedAt: now,
          },
          ...get().projects,
        ];
    set({ projects: next });
    persistProjectsAsync(next);

    // Automatic background Cloud sync whenever signed in (never create duplicate on 403)
    if (isSignedIn) {
      void apiClient.updateProject(activeId, { schema }).catch((err: unknown) => {
        const status = (err as { status?: number } | null)?.status;
        if (status === 404 && (!existing || existing.role === 'owner' || !existing.role)) {
          void apiClient.createProject({ id: activeId, schema }).catch(() => {});
        }
      });
    }
  },

  toggleStar: (projectId) => {
    const target = get().projects.find((p) => p.id === projectId);
    const nextStarred = target ? !target.starred : true;
    const next = get().projects.map((p) =>
      p.id === projectId ? { ...p, starred: nextStarred } : p,
    );
    set({ projects: next });
    persistProjectsAsync(next);
    if (getApiAccessToken() && target?.storageMode === 'cloud') {
      void apiClient.updateProject(projectId, { starred: nextStarred }).catch(() => {});
    }
  },

  renameProject: (projectId, name) => {
    const trimmed = name.trim();
    const target = get().projects.find((p) => p.id === projectId);
    if (!trimmed) {
      return target?.schema.name ?? 'Untitled Database';
    }
    const uniqueName = makeUniqueProjectName(trimmed, get().projects, projectId);
    const now = new Date().toISOString();
    const updatedSchema = target ? { ...target.schema, name: uniqueName, updatedAt: now } : undefined;
    const next = get().projects.map((p) =>
      p.id === projectId
        ? { ...p, schema: { ...p.schema, name: uniqueName, updatedAt: now }, updatedAt: now }
        : p,
    );
    set({ projects: next });
    persistProjectsAsync(next);
    if (getApiAccessToken() && target?.storageMode === 'cloud' && updatedSchema) {
      void apiClient.updateProject(projectId, { name: uniqueName, schema: updatedSchema }).catch(() => {});
    }
    return uniqueName;
  },

  duplicateProject: (projectId) => {
    const src = get().projects.find((p) => p.id === projectId);
    if (!src) return undefined;
    const now = new Date().toISOString();
    const newId = `proj_${Date.now().toString(36)}`;
    const uniqueName = makeUniqueProjectName(src.schema.name, get().projects);
    const isSignedIn = Boolean(getApiAccessToken());
    const copy: StoredProject = {
      ...src,
      id: newId,
      role: 'owner',
      starred: false,
      storageMode: isSignedIn ? 'cloud' : 'local',
      schema: {
        ...structuredClone(src.schema),
        id: newId,
        name: uniqueName,
        updatedAt: now,
      },
      snapshots: [],
      trashed: false,
      createdAt: now,
      updatedAt: now,
    };
    const next = [copy, ...get().projects];
    set({ projects: next });
    persistProjectsAsync(next);
    if (isSignedIn) {
      void apiClient.createProject({ id: copy.id, schema: copy.schema }).catch(() => {});
    }
    return copy;
  },

  moveToTrash: (projectId) => {
    const target = get().projects.find((p) => p.id === projectId);
    const next = get().projects.map((p) =>
      p.id === projectId ? { ...p, trashed: true } : p,
    );
    set((s) => ({
      projects: next,
      activeProjectId: s.activeProjectId === projectId ? null : s.activeProjectId,
      activeView: s.activeProjectId === projectId ? 'dashboard' : s.activeView,
    }));
    persistProjectsAsync(next);
    if (getApiAccessToken() && target?.storageMode === 'cloud') {
      void apiClient.updateProject(projectId, { trashed: true }).catch(() => {});
    }
  },

  restoreFromTrash: (projectId) => {
    const target = get().projects.find((p) => p.id === projectId);
    const next = get().projects.map((p) =>
      p.id === projectId ? { ...p, trashed: false } : p,
    );
    set({ projects: next });
    persistProjectsAsync(next);
    if (getApiAccessToken() && target?.storageMode === 'cloud') {
      void apiClient.updateProject(projectId, { trashed: false }).catch(() => {});
    }
  },

  deleteForever: (projectId) => {
    const target = get().projects.find((p) => p.id === projectId);
    const next = get().projects.filter((p) => p.id !== projectId);
    set({ projects: next });
    persistProjectsAsync(next);
    if (getApiAccessToken() && target?.storageMode === 'cloud') {
      void apiClient.deleteProject(projectId).catch(() => {});
    }
  },

  createSnapshot: (projectId, label, summary) => {
    const proj = get().projects.find((p) => p.id === projectId);
    if (!proj) return undefined;
    const snap: VersionSnapshot = {
      id: `snap_${Date.now().toString(36)}`,
      projectId,
      label: label.trim() || `v${proj.snapshots.length + 1}.0`,
      summary: summary?.trim() || undefined,
      schema: structuredClone(proj.schema),
      createdAt: new Date().toISOString(),
    };
    const next = get().projects.map((p) =>
      p.id === projectId ? { ...p, snapshots: [snap, ...p.snapshots] } : p,
    );
    set({ projects: next });
    persistProjectsAsync(next);
    if (getApiAccessToken() && proj.storageMode === 'cloud') {
      void apiClient
        .createSnapshot(projectId, {
          id: snap.id,
          label: snap.label,
          summary: snap.summary,
          schema: snap.schema,
        })
        .catch(() => {});
    }
    return snap;
  },

  autoCheckpointIfChanged: (projectId, schema) => {
    const proj = get().projects.find((p) => p.id === projectId);
    if (!proj || proj.role === 'viewer') return undefined;

    const latest = proj.snapshots[0];
    if (!latest) {
      const syncedProj = get().projects.map((p) =>
        p.id === projectId ? { ...p, schema: structuredClone(schema) } : p,
      );
      set({ projects: syncedProj });
      return get().createSnapshot(projectId, 'Auto · v1.0');
    }

    const diff = diffSchemas(latest.schema, schema);
    if (diff.totalChanges === 0) return undefined;

    // Build a concise human-readable auto-checkpoint summary
    const parts: string[] = [];
    if (diff.addedTables.length > 0) parts.push(`+${diff.addedTables.length}T`);
    if (diff.removedTables.length > 0) parts.push(`-${diff.removedTables.length}T`);
    if (diff.modifiedTables.length > 0) parts.push(`~${diff.modifiedTables.length}T`);
    if (diff.addedRelations.length > 0) parts.push(`+${diff.addedRelations.length}FK`);
    if (diff.removedRelations.length > 0) parts.push(`-${diff.removedRelations.length}FK`);

    const label = `Auto · ${parts.join(' ') || `${diff.totalChanges} changes`}`;

    // Save latest schema into store before snapshotting
    const syncedProj = get().projects.map((p) =>
      p.id === projectId ? { ...p, schema: structuredClone(schema) } : p,
    );
    set({ projects: syncedProj });

    const created = get().createSnapshot(projectId, label);

    // Keep at most 15 automatic checkpoints per project (never prune manual named snapshots)
    const updatedProj = get().projects.find((p) => p.id === projectId);
    if (updatedProj) {
      const autoSnaps = updatedProj.snapshots.filter((s) => s.label.startsWith('Auto ·'));
      if (autoSnaps.length > 15) {
        const oldestAuto = autoSnaps[autoSnaps.length - 1];
        if (oldestAuto) {
          get().deleteSnapshot(projectId, oldestAuto.id);
        }
      }
    }

    return created;
  },

  deleteSnapshot: (projectId, snapshotId) => {
    const proj = get().projects.find((p) => p.id === projectId);
    const next = get().projects.map((p) =>
      p.id === projectId
        ? { ...p, snapshots: p.snapshots.filter((s) => s.id !== snapshotId) }
        : p,
    );
    set({ projects: next });
    persistProjectsAsync(next);
    if (getApiAccessToken() && proj?.storageMode === 'cloud') {
      void apiClient.deleteSnapshot(projectId, snapshotId).catch(() => {});
    }
  },

  syncWithCloud: async () => {
    if (!getApiAccessToken()) return;
    set({ syncing: true });
    try {
      // Automatically migrate any pending local active drafts to Cloud when signed in
      const localPending = get().projects.filter(
        (p) => p.storageMode === 'local' && !p.trashed,
      );
      if (localPending.length > 0) {
        await apiClient
          .migrateProjects(
            localPending.map((p) => ({
              id: p.id,
              schema: p.schema,
              starred: p.starred,
              snapshots: p.snapshots,
            })),
          )
          .catch(() => {});
      }

      const { projects: cloudList } = await apiClient.listProjects();
      const cloudMapped: StoredProject[] = cloudList.map((cp) => ({
        id: cp.id,
        schema: cp.schema,
        snapshots: cp.snapshots,
        starred: cp.starred,
        trashed: cp.trashed,
        storageMode: 'cloud',
        role: cp.role,
        createdAt: cp.createdAt,
        updatedAt: cp.updatedAt,
      }));
      const cloudIds = new Set(cloudMapped.map((c) => c.id));
      const localTrashed = get().projects.filter(
        (p) => p.storageMode === 'local' && p.trashed && !cloudIds.has(p.id),
      );
      const activeId = get().activeProjectId;
      const hasPublicShareParam =
        typeof window !== 'undefined' &&
        Boolean(new URLSearchParams(window.location.search).get('share'));
      const activeSharedLinkProject =
        hasPublicShareParam && activeId && !cloudIds.has(activeId)
          ? get().projects.find((p) => p.id === activeId && !p.trashed)
          : undefined;

      const merged = activeSharedLinkProject
        ? [activeSharedLinkProject, ...cloudMapped, ...localTrashed]
        : [...cloudMapped, ...localTrashed];

      const isInStudio = get().activeView === 'studio' && Boolean(activeId);
      const activeStillExists = activeId
        ? merged.find((p) => p.id === activeId && !p.trashed)
        : undefined;

      if (isInStudio && activeStillExists) {
        const currentSchema = useSchemaStore.getState().schema;
        const serverIsNewer =
          currentSchema.id !== activeStillExists.id ||
          new Date(activeStillExists.schema.updatedAt).getTime() >
            new Date(currentSchema.updatedAt).getTime();
        if (serverIsNewer) {
          useSchemaStore.getState().loadSchema(activeStillExists.schema);
        }
        set({ projects: merged, syncing: false });
      } else if (isInStudio && !activeStillExists) {
        set({ projects: merged, syncing: false, activeView: 'dashboard', activeProjectId: null });
        saveNavState('dashboard', null);
      } else {
        set({ projects: merged, syncing: false });
      }
      persistProjectsAsync(merged.filter((p) => p.id !== activeSharedLinkProject?.id));
    } catch {
      // Keep local workspace intact when offline
      set({ syncing: false });
    }
  },

  migrateLocalProjectsToCloud: async () => {
    if (!getApiAccessToken()) return 0;
    const localActive = get().projects.filter(
      (p) => p.storageMode === 'local' && !p.trashed,
    );
    if (localActive.length === 0) return 0;

    const { migratedCount, projects: uploaded } = await apiClient.migrateProjects(
      localActive.map((p) => ({
        id: p.id,
        schema: p.schema,
        starred: p.starred,
        snapshots: p.snapshots,
      })),
    );

    const cloudMapped: StoredProject[] = uploaded.map((cp) => ({
      id: cp.id,
      schema: cp.schema,
      snapshots: cp.snapshots,
      starred: cp.starred,
      trashed: cp.trashed,
      storageMode: 'cloud',
      createdAt: cp.createdAt,
      updatedAt: cp.updatedAt,
    }));

    const existingCloud = get().projects.filter((p) => p.storageMode === 'cloud');
    const uploadedIds = new Set(cloudMapped.map((c) => c.id));
    const keptCloud = existingCloud.filter((c) => !uploadedIds.has(c.id));
    const keptTrashed = get().projects.filter((p) => p.trashed);

    const next = [...cloudMapped, ...keptCloud, ...keptTrashed];
    set({ projects: next });
    persistProjectsAsync(next);
    return migratedCount;
  },

  ensureProjectOnCloud: async (projectId) => {
    if (!getApiAccessToken()) return false;
    const target = get().projects.find((p) => p.id === projectId && !p.trashed);
    if (!target) return false;
    try {
      await apiClient.createProject({
        id: target.id,
        schema: target.schema,
        starred: target.starred,
        snapshots: target.snapshots,
      });
    } catch (err: unknown) {
      // Ignore 409 Conflict if the project already exists on Cloud
      const msg = err instanceof Error ? err.message : String(err);
      if (!/already exists|409/i.test(msg)) {
        throw err;
      }
    }
    const next = get().projects.map((p) =>
      p.id === projectId ? { ...p, storageMode: 'cloud' as const, role: p.role ?? ('owner' as const) } : p,
    );
    set({ projects: next });
    persistProjectsAsync(next);
    return true;
  },

  openSharedProject: (cp) => {
    const mapped: StoredProject = {
      id: cp.id,
      schema: cp.schema,
      snapshots: cp.snapshots,
      starred: cp.starred,
      trashed: cp.trashed,
      storageMode: 'cloud',
      role: cp.role,
      createdAt: cp.createdAt,
      updatedAt: cp.updatedAt,
    };
    const withoutSame = get().projects.filter((p) => p.id !== mapped.id);
    const next = [mapped, ...withoutSame];
    set({ projects: next, activeProjectId: mapped.id, activeView: 'studio' });
    return mapped;
  },

  clearCloudProjectsOnLogout: () => {
    const localOnly = get().projects.filter((p) => p.storageMode === 'local');
    const hasPublicShareParam =
      typeof window !== 'undefined' &&
      Boolean(new URLSearchParams(window.location.search).get('share'));
    const currentView = get().activeView;
    const currentProjectId = get().activeProjectId;
    const activeWasCloud =
      currentView === 'studio' &&
      Boolean(currentProjectId) &&
      !localOnly.some((p) => p.id === currentProjectId);
    const nextView = activeWasCloud ? 'dashboard' : currentView;
    const nextId = activeWasCloud ? null : currentProjectId;
    set({
      projects: localOnly,
      activeProjectId: nextId,
      activeView: nextView,
      syncing: false,
    });
    if (activeWasCloud) {
      saveNavState(nextView, nextId, { preserveShare: hasPublicShareParam, replace: true });
    }
    persistProjectsAsync(localOnly);
  },
}));
