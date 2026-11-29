import { create } from 'zustand';

export type MainTab = 'erd' | 'sql' | 'data' | 'linter';
export type BottomTab = 'results' | 'console' | 'explain';
export type ActiveModal =
  | 'settings'
  | 'command'
  | 'shortcuts'
  | 'auth'
  | 'share'
  | 'import'
  | 'seeder'
  | 'export'
  | 'versions'
  | 'codeDiagram'
  | null;
export type SettingsTab = 'general' | 'editor' | 'canvas' | 'engine' | 'ai' | 'account';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning';
}

interface UiState {
  activeMainTab: MainTab;
  activeBottomTab: BottomTab;
  isSidebarOpen: boolean;
  isBottomPanelOpen: boolean;
  activeModal: ActiveModal;
  settingsTab: SettingsTab;
  toasts: ToastItem[];
  setMainTab: (tab: MainTab) => void;
  setBottomTab: (tab: BottomTab) => void;
  toggleSidebar: () => void;
  toggleBottomPanel: () => void;
  openModal: (modal: ActiveModal) => void;
  closeModal: () => void;
  setSettingsTab: (tab: SettingsTab) => void;
  pushToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
}

const UI_LAYOUT_KEY = 'tupleloom-ui-layout-v1';

interface PersistedUiLayout {
  activeMainTab: MainTab;
  activeBottomTab: BottomTab;
  isSidebarOpen: boolean;
  isBottomPanelOpen: boolean;
}

function readInitialUiLayout(): PersistedUiLayout {
  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;
  const defaults: PersistedUiLayout = {
    activeMainTab: 'erd',
    activeBottomTab: 'console',
    isSidebarOpen: !isMobileViewport,
    isBottomPanelOpen: !isMobileViewport,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(UI_LAYOUT_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedUiLayout>;
    return {
      activeMainTab:
        parsed.activeMainTab === 'erd' ||
        parsed.activeMainTab === 'sql' ||
        parsed.activeMainTab === 'data' ||
        parsed.activeMainTab === 'linter'
          ? parsed.activeMainTab
          : defaults.activeMainTab,
      activeBottomTab:
        parsed.activeBottomTab === 'results' ||
        parsed.activeBottomTab === 'console' ||
        parsed.activeBottomTab === 'explain'
          ? parsed.activeBottomTab
          : defaults.activeBottomTab,
      // On mobile screens, always start with sidebar collapsed so the canvas isn't covered on load
      isSidebarOpen: isMobileViewport
        ? false
        : typeof parsed.isSidebarOpen === 'boolean'
          ? parsed.isSidebarOpen
          : defaults.isSidebarOpen,
      isBottomPanelOpen:
        typeof parsed.isBottomPanelOpen === 'boolean'
          ? parsed.isBottomPanelOpen
          : defaults.isBottomPanelOpen,
    };
  } catch {
    return defaults;
  }
}

function saveUiLayout(layout: PersistedUiLayout): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UI_LAYOUT_KEY, JSON.stringify(layout));
  } catch {
    // Ignore storage quota/private mode errors
  }
}

const initialLayout = readInitialUiLayout();

export const useUiStore = create<UiState>((set, get) => ({
  activeMainTab: initialLayout.activeMainTab,
  activeBottomTab: initialLayout.activeBottomTab,
  isSidebarOpen: initialLayout.isSidebarOpen,
  isBottomPanelOpen: initialLayout.isBottomPanelOpen,
  activeModal: null,
  settingsTab: 'general',
  toasts: [],
  setMainTab: (tab) => {
    set({ activeMainTab: tab });
    const s = get();
    saveUiLayout({
      activeMainTab: tab,
      activeBottomTab: s.activeBottomTab,
      isSidebarOpen: s.isSidebarOpen,
      isBottomPanelOpen: s.isBottomPanelOpen,
    });
  },
  setBottomTab: (tab) => {
    set({ activeBottomTab: tab, isBottomPanelOpen: true });
    const s = get();
    saveUiLayout({
      activeMainTab: s.activeMainTab,
      activeBottomTab: tab,
      isSidebarOpen: s.isSidebarOpen,
      isBottomPanelOpen: true,
    });
  },
  toggleSidebar: () => {
    const next = !get().isSidebarOpen;
    set({ isSidebarOpen: next });
    const s = get();
    saveUiLayout({
      activeMainTab: s.activeMainTab,
      activeBottomTab: s.activeBottomTab,
      isSidebarOpen: next,
      isBottomPanelOpen: s.isBottomPanelOpen,
    });
  },
  toggleBottomPanel: () => {
    const next = !get().isBottomPanelOpen;
    set({ isBottomPanelOpen: next });
    const s = get();
    saveUiLayout({
      activeMainTab: s.activeMainTab,
      activeBottomTab: s.activeBottomTab,
      isSidebarOpen: s.isSidebarOpen,
      isBottomPanelOpen: next,
    });
  },
  openModal: (modal) => set({ activeModal: modal }),
  closeModal: () => set({ activeModal: null }),
  setSettingsTab: (tab) => set({ settingsTab: tab }),
  pushToast: (message, tone = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { id, message, tone }],
    }));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        }));
      }, 3200);
    }
  },
  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));
