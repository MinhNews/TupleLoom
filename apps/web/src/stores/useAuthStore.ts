import type { UserProfile } from '@tupleloom/shared';
import { create } from 'zustand';
import {
  apiClient,
  setApiAccessToken,
  type AuthProvidersInfo,
} from '@/services/apiClient';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';

interface AuthState {
  user: UserProfile | null;
  providers: AuthProvidersInfo;
  backendOnline: boolean;
  initialized: boolean;
  loading: boolean;
  oauthError: string | null;

  initAuth: () => Promise<void>;
  refreshProviders: () => Promise<void>;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (email: string, displayName: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  updateProfile: (patch: { displayName?: string; avatarUrl?: string }) => Promise<UserProfile>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  clearOAuthError: () => void;
}

let initAuthInFlight: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  providers: { local: true, google: false, github: false },
  backendOnline: false,
  initialized: false,
  loading: false,
  oauthError: null,

  refreshProviders: async () => {
    try {
      const providers = await apiClient.getProviders();
      set({ providers, backendOnline: true });
    } catch {
      set({ backendOnline: false });
    }
  },

  initAuth: async () => {
    if (get().initialized) return;
    if (initAuthInFlight) return initAuthInFlight;

    initAuthInFlight = (async () => {
      // Handle OAuth2 redirect callback (?auth_token=... or ?auth_error=...)
      let oauthToken: string | null = null;
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        oauthToken = params.get('auth_token');
        const authError = params.get('auth_error');
        if (oauthToken || authError) {
          params.delete('auth_token');
          params.delete('auth_error');
          const nextUrl =
            window.location.pathname + (params.toString() ? `?${params.toString()}` : '');
          window.history.replaceState({}, '', nextUrl);
          if (authError) {
            set({ oauthError: authError });
          }
        }
      }

      try {
        const providers = await apiClient.getProviders();
        set({ providers, backendOnline: true });

        if (oauthToken) {
          setApiAccessToken(oauthToken);
          const { user } = await apiClient.me();
          set({ user, initialized: true });
          return;
        }

        // Silent session restore via HttpOnly refresh cookie
        try {
          const session = await apiClient.refresh();
          setApiAccessToken(session.accessToken);
          set({ user: session.user, initialized: true });
        } catch {
          setApiAccessToken(null);
          set({ user: null, initialized: true });
          useWorkspaceStore.getState().clearCloudProjectsOnLogout();
        }
      } catch {
        // Backend offline -> gracefully remain in 100% functional Local-First Guest Mode!
        set({ backendOnline: false, initialized: true });
      } finally {
        initAuthInFlight = null;
      }
    })();

    return initAuthInFlight;
  },

  login: async (email, password) => {
    set({ loading: true });
    try {
      const session = await apiClient.login({ email, password });
      setApiAccessToken(session.accessToken);
      set({ user: session.user, backendOnline: true, loading: false });
      return session.user;
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  register: async (email, displayName, password) => {
    set({ loading: true });
    try {
      const session = await apiClient.register({ email, displayName, password });
      setApiAccessToken(session.accessToken);
      set({ user: session.user, backendOnline: true, loading: false });
      return session.user;
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  logout: async () => {
    try {
      await apiClient.logout();
    } catch {
      // Clear local session even if backend is offline
    }
    setApiAccessToken(null);
    set({ user: null });
    useWorkspaceStore.getState().clearCloudProjectsOnLogout();
  },

  updateProfile: async (patch) => {
    const { user } = await apiClient.updateProfile(patch);
    set({ user });
    return user;
  },

  changePassword: async (currentPassword, newPassword) => {
    await apiClient.changePassword({ currentPassword, newPassword });
  },

  clearOAuthError: () => set({ oauthError: null }),
}));
