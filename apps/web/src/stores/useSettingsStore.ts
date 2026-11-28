import { DEFAULT_SETTINGS, type AppSettings } from '@tupleloom/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SettingsState {
  settings: AppSettings;
  updateGeneral: (patch: Partial<AppSettings['general']>) => void;
  updateEditor: (patch: Partial<AppSettings['editor']>) => void;
  updateCanvas: (patch: Partial<AppSettings['canvas']>) => void;
  updateEngine: (patch: Partial<AppSettings['engine']>) => void;
  updateAi: (patch: Partial<AppSettings['ai']>) => void;
  resetSettings: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      updateGeneral: (patch) =>
        set((state) => ({
          settings: {
            ...state.settings,
            general: { ...state.settings.general, ...patch },
          },
        })),
      updateEditor: (patch) =>
        set((state) => ({
          settings: {
            ...state.settings,
            editor: { ...state.settings.editor, ...patch },
          },
        })),
      updateCanvas: (patch) =>
        set((state) => ({
          settings: {
            ...state.settings,
            canvas: { ...state.settings.canvas, ...patch },
          },
        })),
      updateEngine: (patch) =>
        set((state) => ({
          settings: {
            ...state.settings,
            engine: { ...state.settings.engine, ...patch },
          },
        })),
      updateAi: (patch) =>
        set((state) => ({
          settings: {
            ...state.settings,
            ai: { ...state.settings.ai, ...patch },
          },
        })),
      resetSettings: () => set({ settings: DEFAULT_SETTINGS }),
    }),
    {
      name: 'tupleloom-settings',
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<SettingsState> | undefined;
        if (!persisted?.settings) {
          return currentState;
        }
        return {
          ...currentState,
          settings: {
            general: { ...DEFAULT_SETTINGS.general, ...persisted.settings.general },
            editor: { ...DEFAULT_SETTINGS.editor, ...persisted.settings.editor },
            canvas: { ...DEFAULT_SETTINGS.canvas, ...persisted.settings.canvas },
            engine: { ...DEFAULT_SETTINGS.engine, ...persisted.settings.engine },
            ai: { ...DEFAULT_SETTINGS.ai, ...persisted.settings.ai },
          },
        };
      },
    },
  ),
);
