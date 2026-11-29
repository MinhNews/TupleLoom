import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { AuthModal } from '@/features/auth/AuthModal';
import { HomeDashboard } from '@/features/dashboard/HomeDashboard';
import { DiagramLayout } from '@/features/diagram/DiagramLayout';
import { LandingPage } from '@/features/landing/LandingPage';
import { SettingsModal } from '@/features/settings/SettingsModal';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/useAuthStore';
import { isApplyingRemoteCollabSync, useCollabStore } from '@/stores/useCollabStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';
import { AppLayout } from './AppLayout';

export function App() {
  const { i18n, t } = useTranslation();
  const general = useSettingsStore((s) => s.settings.general);
  const openModal = useUiStore((s) => s.openModal);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const toggleBottomPanel = useUiStore((s) => s.toggleBottomPanel);
  const pushToast = useUiStore((s) => s.pushToast);

  const activeView = useWorkspaceStore((s) => s.activeView);
  const activeProjectId = useWorkspaceStore((s) => s.activeProjectId);
  const projects = useWorkspaceStore((s) => s.projects);
  const hydrated = useWorkspaceStore((s) => s.hydrated);
  const activeProject = useWorkspaceStore((s) =>
    s.projects.find((p) => p.id === s.activeProjectId && !p.trashed),
  );
  const hydrateProjects = useWorkspaceStore((s) => s.hydrateProjects);
  const goToDashboard = useWorkspaceStore((s) => s.goToDashboard);
  const syncFromUrl = useWorkspaceStore((s) => s.syncFromUrl);
  const saveActiveSchema = useWorkspaceStore((s) => s.saveActiveSchema);
  const autoCheckpointIfChanged = useWorkspaceStore((s) => s.autoCheckpointIfChanged);
  const syncWithCloud = useWorkspaceStore((s) => s.syncWithCloud);
  const openSharedProject = useWorkspaceStore((s) => s.openSharedProject);
  const schema = useSchemaStore((s) => s.schema);
  const loadSchema = useSchemaStore((s) => s.loadSchema);

  const user = useAuthStore((s) => s.user);
  const authInitialized = useAuthStore((s) => s.initialized);
  const initAuth = useAuthStore((s) => s.initAuth);
  const oauthError = useAuthStore((s) => s.oauthError);
  const clearOAuthError = useAuthStore((s) => s.clearOAuthError);

  const connectToProject = useCollabStore((s) => s.connectToProject);
  const disconnectCollab = useCollabStore((s) => s.disconnect);
  const emitSchemaChange = useCollabStore((s) => s.emitSchemaChange);
  const myCollabRole = useCollabStore((s) => s.myRole);
  const activeShareToken = useCollabStore((s) => s.shareToken);
  const shareHandledRef = useRef(false);
  const initialShareTokenRef = useRef<string | null>(
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('share')
      : null,
  );
  const requestedUrlProjectRef = useRef<string | null>(
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('project')
      : null,
  );
  const lastSavedSchemaRef = useRef<typeof schema | null>(null);
  const [syncedUserId, setSyncedUserId] = useState<string | null>(null);
  const prevUserIdRef = useRef<string | null>(null);
  const wasAuthInitializedRef = useRef(false);

  // Sync browser Back/Forward navigation between '/', '/app', and '/app?project=...'
  useEffect(() => {
    const onPopState = () => syncFromUrl();
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [syncFromUrl]);

  // Redirect into Workspace (/app) right after actively signing in from the Landing Page
  useEffect(() => {
    const prevId = prevUserIdRef.current;
    const wasInit = wasAuthInitializedRef.current;
    prevUserIdRef.current = user?.id ?? null;
    if (authInitialized) {
      wasAuthInitializedRef.current = true;
    }
    if (wasInit && !prevId && user && activeView === 'landing') {
      goToDashboard();
    }
  }, [activeView, authInitialized, goToDashboard, user]);

  // Hydrate multi-project IndexedDB workspace, optional Auth session, and ?share=<token> links in safe order
  useEffect(() => {
    void Promise.all([hydrateProjects(), initAuth()]).then(async () => {
      if (shareHandledRef.current || typeof window === 'undefined') return;
      const token =
        initialShareTokenRef.current ?? new URLSearchParams(window.location.search).get('share');
      if (!token) return;
      shareHandledRef.current = true;
      try {
        const { project, shareToken } = await apiClient.getSharedProject(token);
        openSharedProject(project);
        lastSavedSchemaRef.current = project.schema;
        loadSchema(project.schema);
        useSchemaStore.temporal.getState().clear();
        connectToProject(project.id, { shareToken, initialRole: project.role });
        pushToast(t('share.joinedSharedToast', { name: project.name }), 'success');
      } catch (err: unknown) {
        pushToast(err instanceof Error ? err.message : String(err), 'warning');
      }
    });
  }, [connectToProject, hydrateProjects, initAuth, loadSchema, openSharedProject, pushToast, t]);

  // Pull Cloud projects automatically when signed in
  useEffect(() => {
    if (!user) {
      setSyncedUserId(null);
      return;
    }
    let cancelled = false;
    void syncWithCloud().finally(() => {
      if (!cancelled) setSyncedUserId(user.id);
    });
    return () => {
      cancelled = true;
    };
  }, [syncWithCloud, user]);

  const workspaceReady = hydrated && authInitialized && (!user || syncedUserId === user.id);

  // Guard against direct ?project=<id> links for projects the user does not have access to
  useEffect(() => {
    if (!workspaceReady || activeShareToken) return;

    if (activeView === 'studio' && !activeProject) {
      goToDashboard();
    }

    const requestedId = requestedUrlProjectRef.current;
    if (requestedId) {
      requestedUrlProjectRef.current = null;
      const hasAccess = projects.some((p) => p.id === requestedId && !p.trashed);
      if (!hasAccess) {
        pushToast(t('share.accessDeniedToast'), 'warning');
      }
    }
  }, [
    activeProject,
    activeShareToken,
    activeView,
    goToDashboard,
    projects,
    pushToast,
    t,
    workspaceReady,
  ]);

  // Connect / disconnect Socket.io multiplayer room when entering/leaving Studio
  useEffect(() => {
    if (activeView !== 'studio' || !activeProjectId) {
      disconnectCollab();
      return;
    }
    if (activeProject?.storageMode === 'cloud' || activeShareToken) {
      connectToProject(activeProjectId, {
        shareToken: activeShareToken ?? undefined,
        initialRole: activeProject?.role ?? 'owner',
      });
    } else {
      disconnectCollab();
    }
  }, [
    activeProject?.role,
    activeProject?.storageMode,
    activeProjectId,
    activeShareToken,
    activeView,
    connectToProject,
    disconnectCollab,
    user,
  ]);

  // Surface any OAuth redirect error via toast
  useEffect(() => {
    if (oauthError) {
      pushToast(`OAuth Error: ${oauthError}`, 'warning');
      clearOAuthError();
    }
  }, [clearOAuthError, oauthError, pushToast]);

  // Track baseline schema when switching into Studio so entering never clobbers newer remote edits
  useEffect(() => {
    if (activeView === 'studio') {
      lastSavedSchemaRef.current = useSchemaStore.getState().schema;
    }
  }, [activeProjectId, activeView]);

  // Debounced auto-save active schema + Real-time Socket.io broadcast (only on real local edits)
  useEffect(() => {
    if (activeView !== 'studio') return;
    if (myCollabRole === 'viewer') return;
    if (isApplyingRemoteCollabSync(schema)) {
      lastSavedSchemaRef.current = schema;
      return;
    }
    if (lastSavedSchemaRef.current === schema) return;

    const timer = window.setTimeout(() => {
      lastSavedSchemaRef.current = schema;
      saveActiveSchema(schema);
      emitSchemaChange(schema);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [activeView, emitSchemaChange, myCollabRole, saveActiveSchema, schema]);

  // Automatic version history checkpoints after 12s of structural ERD edits (like Figma)
  useEffect(() => {
    if (activeView !== 'studio' || !activeProjectId) return;
    if (myCollabRole === 'viewer' || isApplyingRemoteCollabSync(schema)) return;

    const checkpointTimer = window.setTimeout(() => {
      autoCheckpointIfChanged(activeProjectId, schema);
    }, 12000);
    return () => window.clearTimeout(checkpointTimer);
  }, [activeProjectId, activeView, autoCheckpointIfChanged, myCollabRole, schema]);

  // Sync Theme (Dark / Light / System) & Accent Color to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.accent = general.accentColor;

    const applyTheme = (mode: 'dark' | 'light') => {
      root.classList.remove('dark', 'light');
      root.classList.add(mode);

      const favicon =
        document.querySelector<HTMLLinkElement>('#tl-favicon') ??
        document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (favicon) {
        favicon.href = mode === 'dark' ? '/favicon-dark.svg' : '/favicon-light.svg';
      }
      const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.content = mode === 'dark' ? '#0f1117' : '#ffffff';
      }
    };

    if (general.theme === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      applyTheme(media.matches ? 'dark' : 'light');
      const listener = (e: MediaQueryListEvent) => applyTheme(e.matches ? 'dark' : 'light');
      media.addEventListener('change', listener);
      return () => media.removeEventListener('change', listener);
    }

    applyTheme(general.theme);
  }, [general.theme, general.accentColor]);

  // Sync Language with i18next & <html lang="...">
  useEffect(() => {
    document.documentElement.lang = general.language;
    if (i18n.language !== general.language) {
      void i18n.changeLanguage(general.language);
    }
  }, [general.language, i18n]);

  // Global Figma / VS Code Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Do not fire global workspace shortcuts behind an open modal
      if (useUiStore.getState().activeModal !== null) return;

      const target = event.target as HTMLElement | null;
      const isCodeMirror = Boolean(target?.closest?.('.cm-editor'));
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      const mod = event.ctrlKey || event.metaKey;

      if (mod && event.key.toLowerCase() === 'k' && activeView === 'studio') {
        event.preventDefault();
        openModal('command');
        return;
      }

      if (mod && event.key === ',') {
        event.preventDefault();
        openModal('settings');
        return;
      }

      if (activeView !== 'studio') return;

      // Always intercept Ctrl+B / Ctrl+J (even inside CodeMirror) so browser Downloads/Bookmarks never steal them
      if (mod && event.key.toLowerCase() === 'b' && (!isTyping || isCodeMirror)) {
        event.preventDefault();
        toggleSidebar();
        return;
      }

      if (mod && event.key.toLowerCase() === 'j' && (!isTyping || isCodeMirror)) {
        event.preventDefault();
        toggleBottomPanel();
        return;
      }

      if (mod && event.key.toLowerCase() === 'z' && !isTyping) {
        if (useCollabStore.getState().myRole === 'viewer') return;
        event.preventDefault();
        if (event.shiftKey) {
          if (useSchemaStore.temporal.getState().futureStates.length > 0) {
            useSchemaStore.temporal.getState().redo();
            pushToast(t('toast.redone'), 'info');
          }
        } else {
          if (useSchemaStore.temporal.getState().pastStates.length > 0) {
            useSchemaStore.temporal.getState().undo();
            pushToast(t('toast.undone'), 'info');
          }
        }
        return;
      }

      if (event.key === '?' && !mod && !isTyping) {
        event.preventDefault();
        openModal('shortcuts');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeView, openModal, pushToast, t, toggleBottomPanel, toggleSidebar]);

  if (activeView === 'studio' && !activeProject) {
    if (!workspaceReady) {
      return (
        <div className="h-screen w-screen bg-bg-canvas flex items-center justify-center">
          <div className="w-6 h-6 rounded-full border-2 border-accent border-t-transparent animate-spin" />
          <ToastContainer />
        </div>
      );
    }
    return (
      <>
        <HomeDashboard />
        <SettingsModal />
        <AuthModal />
        <ToastContainer />
      </>
    );
  }

  if (activeView === 'landing') {
    return (
      <>
        <LandingPage />
        <SettingsModal />
        <AuthModal />
        <ToastContainer />
      </>
    );
  }

  if (activeView === 'dashboard') {
    return (
      <>
        <HomeDashboard />
        <SettingsModal />
        <AuthModal />
        <ToastContainer />
      </>
    );
  }

  return schema.projectType === 'diagram' ? <DiagramLayout /> : <AppLayout />;
}
