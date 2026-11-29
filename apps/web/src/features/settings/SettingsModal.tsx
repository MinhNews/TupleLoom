import type {
  AccentColor,
  AiProvider,
  CanvasGridStyle,
  EdgeStyle,
  EngineType,
  GridSize,
  Language,
  LayoutDirection,
  MouseWheelBehavior,
  ThemeMode,
} from '@tupleloom/shared';
import {
  Bot,
  Camera,
  Check,
  Cloud,
  Code2,
  Cpu,
  Download,
  Github,
  LayoutGrid,
  Loader2,
  LogOut,
  Palette,
  RotateCcw,
  ShieldCheck,
  Upload,
  UserCircle2,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AVATAR_PRESETS, resizeImageToAvatarDataUrl } from '@/components/ui/avatarPresets';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Switch } from '@/components/ui/Switch';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { useAuthStore } from '@/stores/useAuthStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore, type SettingsTab } from '@/stores/useUiStore';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';
import { cn } from '@/utils/cn';

const ACCENT_SWATCHES: { id: AccentColor; label: string; hex: string }[] = [
  { id: 'indigo', label: 'Indigo', hex: '#6366f1' },
  { id: 'emerald', label: 'Emerald', hex: '#10b981' },
  { id: 'cyan', label: 'Cyan', hex: '#06b6d4' },
  { id: 'violet', label: 'Violet', hex: '#8b5cf6' },
  { id: 'amber', label: 'Amber', hex: '#f59e0b' },
  { id: 'rose', label: 'Rose', hex: '#f43f5e' },
];

export function SettingsModal() {
  const { t, i18n } = useTranslation();
  const activeModal = useUiStore((s) => s.activeModal);
  const closeModal = useUiStore((s) => s.closeModal);
  const settingsTab = useUiStore((s) => s.settingsTab);
  const setSettingsTab = useUiStore((s) => s.setSettingsTab);
  const openModal = useUiStore((s) => s.openModal);
  const pushToast = useUiStore((s) => s.pushToast);

  const settings = useSettingsStore((s) => s.settings);
  const updateGeneral = useSettingsStore((s) => s.updateGeneral);
  const updateEditor = useSettingsStore((s) => s.updateEditor);
  const updateCanvas = useSettingsStore((s) => s.updateCanvas);
  const updateEngine = useSettingsStore((s) => s.updateEngine);
  const updateAi = useSettingsStore((s) => s.updateAi);
  const resetSettings = useSettingsStore((s) => s.resetSettings);

  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const changePassword = useAuthStore((s) => s.changePassword);
  const syncing = useWorkspaceStore((s) => s.syncing);

  const [profileName, setProfileName] = useState(user?.displayName ?? '');
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (user) {
      setProfileName(user.displayName);
    }
  }, [user]);

  const handleSelectPresetAvatar = async (presetId: string) => {
    if (!user || savingAvatar) return;
    setSavingAvatar(true);
    try {
      await updateProfile({ avatarUrl: presetId });
      pushToast(t('auth.avatarUpdated'), 'success');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : String(err), 'warning');
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleUploadAvatarFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setSavingAvatar(true);
    try {
      const dataUrl = await resizeImageToAvatarDataUrl(file);
      await updateProfile({ avatarUrl: dataUrl });
      pushToast(t('auth.avatarUpdated'), 'success');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : String(err), 'warning');
    } finally {
      setSavingAvatar(false);
    }
  };

  const tabs: { id: SettingsTab; label: string; icon: ReactNode }[] = [
    { id: 'general', label: t('settings.tabs.general'), icon: <Palette className="h-4 w-4" /> },
    { id: 'editor', label: t('settings.tabs.editor'), icon: <Code2 className="h-4 w-4" /> },
    { id: 'canvas', label: t('settings.tabs.canvas'), icon: <LayoutGrid className="h-4 w-4" /> },
    { id: 'engine', label: t('settings.tabs.engine'), icon: <Cpu className="h-4 w-4" /> },
    { id: 'ai', label: t('settings.tabs.ai'), icon: <Bot className="h-4 w-4" /> },
    { id: 'account', label: t('settings.tabs.account'), icon: <UserCircle2 className="h-4 w-4" /> },
  ];

  const handleLanguageChange = (language: Language) => {
    updateGeneral({ language });
    void i18n.changeLanguage(language);
  };

  const handleReset = () => {
    resetSettings();
    void i18n.changeLanguage('en');
    pushToast(t('toast.settingsReset'), 'info');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tupleloom-settings.json';
    link.click();
    URL.revokeObjectURL(url);
    pushToast(t('toast.settingsExported'), 'success');
  };

  return (
    <Modal
      open={activeModal === 'settings'}
      onClose={closeModal}
      title={t('settings.title')}
      subtitle={t('settings.subtitle')}
      maxWidthClass="max-w-3xl"
    >
      <div className="flex h-[520px] max-h-[75vh] flex-col sm:flex-row">
        {/* Left Tab Rail */}
        <nav className="flex sm:w-52 shrink-0 sm:flex-col gap-1 overflow-x-auto border-b sm:border-b-0 sm:border-r border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-2.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSettingsTab(tab.id)}
              className={cn(
                'flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer text-left',
                settingsTab === tab.id
                  ? 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                  : 'text-[var(--tl-text-muted)] hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)]',
              )}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        {/* Right Tab Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {settingsTab === 'general' && (
            <>
              <SettingRow
                title={t('settings.general.language')}
                description={t('settings.general.languageDesc')}
              >
                <div className="flex rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-0.5">
                  {(['vi', 'en'] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => handleLanguageChange(lang)}
                      className={cn(
                        'tl-pressable rounded-[6px] px-3 py-1 text-xs font-medium cursor-pointer',
                        settings.general.language === lang
                          ? 'bg-[var(--tl-accent)] text-white'
                          : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
                      )}
                    >
                      {lang === 'vi' ? 'Tiếng Việt' : 'English'}
                    </button>
                  ))}
                </div>
              </SettingRow>

              <SettingRow
                title={t('settings.general.theme')}
                description={t('settings.general.themeDesc')}
              >
                <div className="flex rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-0.5">
                  {(['dark', 'light', 'system'] as ThemeMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateGeneral({ theme: mode })}
                      className={cn(
                        'tl-pressable rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer',
                        settings.general.theme === mode
                          ? 'bg-[var(--tl-accent)] text-white'
                          : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
                      )}
                    >
                      {t(`settings.general.themes.${mode}`)}
                    </button>
                  ))}
                </div>
              </SettingRow>

              <SettingRow
                title={t('settings.general.accent')}
                description={t('settings.general.accentDesc')}
              >
                <div className="flex items-center gap-2">
                  {ACCENT_SWATCHES.map((swatch) => {
                    const active = settings.general.accentColor === swatch.id;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        title={swatch.label}
                        onClick={() => updateGeneral({ accentColor: swatch.id })}
                        className={cn(
                          'h-6 w-6 rounded-full cursor-pointer transition-transform hover:scale-110',
                          active && 'ring-2 ring-offset-2 ring-offset-[var(--tl-bg-elevated)] ring-[var(--tl-text)]',
                        )}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    );
                  })}
                </div>
              </SettingRow>

              <SettingRow
                title={t('settings.general.welcomeTips')}
                description={t('settings.general.welcomeTipsDesc')}
              >
                <Switch
                  checked={settings.general.showWelcomeTips}
                  onChange={(checked) => updateGeneral({ showWelcomeTips: checked })}
                  ariaLabel={t('settings.general.welcomeTips')}
                />
              </SettingRow>
            </>
          )}

          {settingsTab === 'editor' && (
            <>
              <SettingRow
                title={t('settings.editor.fontFamily')}
                description={t('settings.editor.fontFamilyDesc')}
              >
                <select
                  value={settings.editor.fontFamily}
                  onChange={(e) =>
                    updateEditor({
                      fontFamily: e.target.value as typeof settings.editor.fontFamily,
                    })
                  }
                  className="rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-2.5 py-1.5 text-xs"
                >
                  <option value="JetBrains Mono">JetBrains Mono</option>
                  <option value="Fira Code">Fira Code</option>
                  <option value="Cascadia Code">Cascadia Code</option>
                  <option value="monospace">System Monospace</option>
                </select>
              </SettingRow>

              <SettingRow
                title={t('settings.editor.fontSize')}
                description={t('settings.editor.fontSizeDesc')}
              >
                <input
                  type="number"
                  min={11}
                  max={22}
                  value={settings.editor.fontSize}
                  onChange={(e) =>
                    updateEditor({
                      fontSize: Math.min(22, Math.max(11, Number(e.target.value) || 13)),
                    })
                  }
                  className="w-20 rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-2.5 py-1.5 text-xs font-mono"
                />
              </SettingRow>

              <SettingRow
                title={t('settings.editor.tabSize')}
                description={t('settings.editor.tabSizeDesc')}
              >
                <div className="flex rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-0.5">
                  {([2, 4] as const).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => updateEditor({ tabSize: size })}
                      className={cn(
                        'rounded-md px-3 py-1 text-xs font-mono cursor-pointer',
                        settings.editor.tabSize === size
                          ? 'bg-[var(--tl-accent)] text-white'
                          : 'text-[var(--tl-text-muted)]',
                      )}
                    >
                      {size} spaces
                    </button>
                  ))}
                </div>
              </SettingRow>

              <SettingRow
                title={t('settings.editor.wordWrap')}
                description={t('settings.editor.wordWrapDesc')}
              >
                <Switch
                  checked={settings.editor.wordWrap}
                  onChange={(checked) => updateEditor({ wordWrap: checked })}
                />
              </SettingRow>

              <SettingRow
                title={t('settings.editor.lineNumbers')}
                description={t('settings.editor.lineNumbersDesc')}
              >
                <Switch
                  checked={settings.editor.lineNumbers}
                  onChange={(checked) => updateEditor({ lineNumbers: checked })}
                />
              </SettingRow>

              <SettingRow
                title={t('settings.editor.autoFormat')}
                description={t('settings.editor.autoFormatDesc')}
              >
                <Switch
                  checked={settings.editor.autoFormatOnSave}
                  onChange={(checked) => updateEditor({ autoFormatOnSave: checked })}
                />
              </SettingRow>
            </>
          )}

          {settingsTab === 'canvas' && (
            <>
              <SettingRow
                title={t('settings.canvas.gridStyle')}
                description={t('settings.canvas.gridStyleDesc')}
              >
                <select
                  value={settings.canvas.gridStyle}
                  onChange={(e) => updateCanvas({ gridStyle: e.target.value as CanvasGridStyle })}
                  className="rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-2.5 py-1.5 text-xs"
                >
                  <option value="dots">{t('settings.canvas.grids.dots')}</option>
                  <option value="lines">{t('settings.canvas.grids.lines')}</option>
                  <option value="none">{t('settings.canvas.grids.none')}</option>
                </select>
              </SettingRow>

              <SettingRow
                title={t('settings.canvas.edgeStyle')}
                description={t('settings.canvas.edgeStyleDesc')}
              >
                <select
                  value={settings.canvas.edgeStyle}
                  onChange={(e) => updateCanvas({ edgeStyle: e.target.value as EdgeStyle })}
                  className="rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-2.5 py-1.5 text-xs"
                >
                  <option value="smoothstep">{t('settings.canvas.edges.smoothstep')}</option>
                  <option value="bezier">{t('settings.canvas.edges.bezier')}</option>
                  <option value="straight">{t('settings.canvas.edges.straight')}</option>
                </select>
              </SettingRow>

              <SettingRow
                title={t('settings.canvas.layoutDirection')}
                description={t('settings.canvas.layoutDirectionDesc')}
              >
                <select
                  value={settings.canvas.autoLayoutDirection}
                  onChange={(e) =>
                    updateCanvas({ autoLayoutDirection: e.target.value as LayoutDirection })
                  }
                  className="rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-2.5 py-1.5 text-xs"
                >
                  <option value="LR">{t('settings.canvas.directions.LR')}</option>
                  <option value="TB">{t('settings.canvas.directions.TB')}</option>
                </select>
              </SettingRow>

              <SettingRow
                title={t('settings.canvas.snapToGrid')}
                description={t('settings.canvas.snapToGridDesc')}
              >
                <Switch
                  checked={settings.canvas.snapToGrid}
                  onChange={(checked) => updateCanvas({ snapToGrid: checked })}
                />
              </SettingRow>

              <SettingRow
                title={t('settings.canvas.gridSize', { defaultValue: 'Kích thước ô lưới' })}
                description={t('settings.canvas.gridSizeDesc', {
                  defaultValue: 'Khoảng cách bước nhảy khi kéo thả bám lưới trên cả ERD & Diagram.',
                })}
              >
                <div className="flex rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-0.5">
                  {([8, 16, 24] as GridSize[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => updateCanvas({ gridSize: sz })}
                      className={cn(
                        'tl-pressable rounded-[6px] px-2.5 py-1 font-mono text-xs font-medium cursor-pointer',
                        settings.canvas.gridSize === sz
                          ? 'bg-[var(--tl-accent)] text-white'
                          : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
                      )}
                    >
                      {sz}px
                    </button>
                  ))}
                </div>
              </SettingRow>

              <SettingRow
                title={t('settings.canvas.mouseWheel', { defaultValue: 'Hành vi con lăn chuột' })}
                description={t('settings.canvas.mouseWheelDesc', {
                  defaultValue: 'Chọn lăn chuột để phóng to/thu nhỏ (chuột rời) hoặc cuộn bảng vẽ (trackpad).',
                })}
              >
                <div className="flex rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-0.5">
                  {(['zoom', 'pan'] as MouseWheelBehavior[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateCanvas({ mouseWheelBehavior: mode })}
                      className={cn(
                        'tl-pressable rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer',
                        settings.canvas.mouseWheelBehavior === mode
                          ? 'bg-[var(--tl-accent)] text-white'
                          : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
                      )}
                    >
                      {mode === 'zoom'
                        ? t('settings.canvas.wheelZoom', { defaultValue: 'Zoom' })
                        : t('settings.canvas.wheelPan', { defaultValue: 'Cuộn trang' })}
                    </button>
                  ))}
                </div>
              </SettingRow>

              <SettingRow
                title={t('settings.canvas.showColumnTypes')}
                description={t('settings.canvas.showColumnTypesDesc')}
              >
                <Switch
                  checked={settings.canvas.showColumnTypes}
                  onChange={(checked) => updateCanvas({ showColumnTypes: checked })}
                />
              </SettingRow>

              <SettingRow
                title={t('settings.canvas.showMinimap')}
                description={t('settings.canvas.showMinimapDesc')}
              >
                <Switch
                  checked={settings.canvas.showMinimap}
                  onChange={(checked) => updateCanvas({ showMinimap: checked })}
                />
              </SettingRow>
            </>
          )}

          {settingsTab === 'engine' && (
            <>
              <SettingRow
                title={t('settings.engine.defaultEngine')}
                description={t('settings.engine.defaultEngineDesc')}
              >
                <select
                  value={settings.engine.defaultEngine}
                  onChange={(e) => updateEngine({ defaultEngine: e.target.value as EngineType })}
                  className="rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-2.5 py-1.5 text-xs"
                >
                  <option value="postgresql">PostgreSQL (PGlite WASM)</option>
                  <option value="sqlite">SQLite (sql.js WASM)</option>
                  <option value="duckdb">DuckDB (OLAP WASM)</option>
                </select>
              </SettingRow>

              <SettingRow
                title={t('settings.engine.defaultSeedRows')}
                description={t('settings.engine.defaultSeedRowsDesc')}
              >
                <input
                  type="number"
                  min={1}
                  max={50000}
                  value={settings.engine.defaultSeedRows}
                  onChange={(e) =>
                    updateEngine({
                      defaultSeedRows: Math.min(50000, Math.max(1, Number(e.target.value) || 100)),
                    })
                  }
                  className="w-28 rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-2.5 py-1.5 text-xs font-mono"
                />
              </SettingRow>

              <SettingRow
                title={t('settings.engine.fakerLocale')}
                description={t('settings.engine.fakerLocaleDesc')}
              >
                <select
                  value={settings.engine.fakerLocale}
                  onChange={(e) => updateEngine({ fakerLocale: e.target.value as Language })}
                  className="rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-2.5 py-1.5 text-xs"
                >
                  <option value="vi">Tiếng Việt (vi)</option>
                  <option value="en">English (en)</option>
                </select>
              </SettingRow>

              <SettingRow
                title={t('settings.engine.queryTimeout')}
                description={t('settings.engine.queryTimeoutDesc')}
              >
                <input
                  type="number"
                  min={1000}
                  max={60000}
                  step={1000}
                  value={settings.engine.queryTimeoutMs}
                  onChange={(e) =>
                    updateEngine({
                      queryTimeoutMs: Math.min(
                        60000,
                        Math.max(1000, Number(e.target.value) || 15000),
                      ),
                    })
                  }
                  className="w-28 rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-2.5 py-1.5 text-xs font-mono"
                />
              </SettingRow>
            </>
          )}

          {settingsTab === 'ai' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-3.5 text-xs text-[var(--tl-text-muted)] leading-relaxed">
                {t('settings.ai.providerDesc')}
              </div>

              <SettingRow title={t('settings.ai.provider')}>
                <select
                  value={settings.ai.provider}
                  onChange={(e) => {
                    const nextProvider = e.target.value as AiProvider;
                    const curModel = settings.ai.model.trim();
                    const isDefaultModel =
                      !curModel || curModel === 'gemini-2.0-flash' || curModel === 'gpt-4o-mini';
                    const nextModel =
                      nextProvider === 'openai'
                        ? isDefaultModel
                          ? 'gpt-4o-mini'
                          : curModel
                        : nextProvider === 'gemini'
                          ? isDefaultModel
                            ? 'gemini-2.0-flash'
                            : curModel
                          : curModel;
                    updateAi({ provider: nextProvider, model: nextModel });
                  }}
                  className="rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-2.5 py-1.5 text-xs"
                >
                  <option value="none">Offline (Free)</option>
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI</option>
                </select>
              </SettingRow>

              {settings.ai.provider !== 'none' && (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">{t('settings.ai.apiKey')}</label>
                    <input
                      type="password"
                      value={settings.ai.apiKey}
                      onChange={(e) => updateAi({ apiKey: e.target.value })}
                      placeholder={t('settings.ai.apiKeyPlaceholder')}
                      className="w-full rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-3 py-2 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">{t('settings.ai.model')}</label>
                    <input
                      type="text"
                      value={settings.ai.model}
                      onChange={(e) => updateAi({ model: e.target.value })}
                      className="w-full rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-3 py-2 text-xs font-mono"
                    />
                  </div>
                </>
              )}

              <div className="space-y-1.5 border-t border-[var(--tl-border)] pt-4">
                <label className="block text-xs font-medium">
                  {t('settings.ai.plantUmlServer', { defaultValue: 'Máy chủ PlantUML (tùy chọn)' })}
                </label>
                <p className="text-[11px] text-[var(--tl-text-muted)]">
                  {t('settings.ai.plantUmlServerDesc', {
                    defaultValue: 'Dùng khi vẽ sơ đồ bằng mã PlantUML. Mặc định dùng máy chủ công khai plantuml.com.',
                  })}
                </p>
                <input
                  type="url"
                  value={settings.ai.plantUmlServerUrl}
                  onChange={(e) => updateAi({ plantUmlServerUrl: e.target.value })}
                  placeholder="https://www.plantuml.com/plantuml"
                  className="w-full rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
          )}

          {settingsTab === 'account' && (
            <div className="space-y-4">
              {user ? (
                <>
                  {/* Profile Header Card */}
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => avatarInputRef.current?.click()}
                          disabled={savingAvatar}
                          title={t('auth.uploadAvatar')}
                          className="group relative shrink-0 rounded-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tl-accent)]"
                        >
                          <UserAvatar
                            displayName={user.displayName}
                            avatarUrl={user.avatarUrl}
                            size="xl"
                            className="ring-2 ring-emerald-500/40"
                          />
                          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity text-white">
                            {savingAvatar ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Camera className="h-4 w-4" />
                            )}
                          </span>
                        </button>
                        <input
                          ref={avatarInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={(e) => void handleUploadAvatarFile(e)}
                          className="hidden"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{user.displayName}</div>
                          <div className="text-[11px] text-[var(--tl-text-muted)] truncate">
                            {user.email}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {user.providers.map((prov) => (
                              <span
                                key={prov}
                                className="rounded bg-[var(--tl-bg-panel)] border border-[var(--tl-border)] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[var(--tl-text-muted)]"
                              >
                                {prov}
                              </span>
                            ))}
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
                              <Cloud className={cn('h-2.5 w-2.5', syncing && 'animate-pulse')} />
                              {syncing ? t('auth.syncingCloud') : t('auth.cloudActiveTitle')}
                            </span>
                          </div>
                        </div>
                      </div>
                      <Button
                        variant="danger"
                        size="xs"
                        onClick={async () => {
                          await logout();
                          pushToast(t('auth.loggedOutToast'), 'info');
                        }}
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>{t('auth.signOut')}</span>
                      </Button>
                    </div>
                  </div>

                  {/* Avatar Picker (Upload + Curated Built-in Presets) */}
                  <div className="rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold">{t('auth.avatarSectionTitle')}</div>
                      <Button
                        variant="secondary"
                        size="xs"
                        disabled={savingAvatar}
                        onClick={() => avatarInputRef.current?.click()}
                      >
                        {savingAvatar ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>{t('auth.uploadAvatar')}</span>
                      </Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                      {user.providerAvatars?.google && (
                        <button
                          type="button"
                          disabled={savingAvatar}
                          title={t('auth.providerAvatarTooltip', { provider: 'Google' })}
                          onClick={() =>
                            void handleSelectPresetAvatar(user.providerAvatars!.google!)
                          }
                          className={cn(
                            'tl-pressable relative flex items-center justify-center rounded-full p-0.5 cursor-pointer transition-transform hover:scale-105',
                            user.avatarUrl === user.providerAvatars.google
                              ? 'ring-2 ring-[var(--tl-accent)] ring-offset-2 ring-offset-[var(--tl-bg-panel)]'
                              : 'opacity-90 hover:opacity-100',
                          )}
                        >
                          <UserAvatar
                            displayName={user.displayName}
                            avatarUrl={user.providerAvatars.google}
                            size="lg"
                          />
                          <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[9px] font-bold text-[#4285F4] shadow ring-1 ring-black/10">
                            {user.avatarUrl === user.providerAvatars.google ? (
                              <Check className="h-2.5 w-2.5 text-[var(--tl-accent)]" />
                            ) : (
                              'G'
                            )}
                          </span>
                        </button>
                      )}

                      {user.providerAvatars?.github && (
                        <button
                          type="button"
                          disabled={savingAvatar}
                          title={t('auth.providerAvatarTooltip', { provider: 'GitHub' })}
                          onClick={() =>
                            void handleSelectPresetAvatar(user.providerAvatars!.github!)
                          }
                          className={cn(
                            'tl-pressable relative flex items-center justify-center rounded-full p-0.5 cursor-pointer transition-transform hover:scale-105',
                            user.avatarUrl === user.providerAvatars.github
                              ? 'ring-2 ring-[var(--tl-accent)] ring-offset-2 ring-offset-[var(--tl-bg-panel)]'
                              : 'opacity-90 hover:opacity-100',
                          )}
                        >
                          <UserAvatar
                            displayName={user.displayName}
                            avatarUrl={user.providerAvatars.github}
                            size="lg"
                          />
                          <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-zinc-900 text-white shadow ring-1 ring-white/20">
                            {user.avatarUrl === user.providerAvatars.github ? (
                              <Check className="h-2.5 w-2.5 text-emerald-400" />
                            ) : (
                              <Github className="h-2.5 w-2.5" />
                            )}
                          </span>
                        </button>
                      )}

                      {AVATAR_PRESETS.map((preset) => {
                        const isSelected = user.avatarUrl === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            disabled={savingAvatar}
                            title={preset.label}
                            onClick={() => void handleSelectPresetAvatar(preset.id)}
                            className={cn(
                              'tl-pressable relative flex items-center justify-center rounded-full p-0.5 cursor-pointer transition-transform hover:scale-105',
                              isSelected
                                ? 'ring-2 ring-[var(--tl-accent)] ring-offset-2 ring-offset-[var(--tl-bg-panel)]'
                                : 'opacity-85 hover:opacity-100',
                            )}
                          >
                            <img
                              src={preset.dataUrl}
                              alt={preset.label}
                              className="h-10 w-10 rounded-full object-cover"
                            />
                            {isSelected && (
                              <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--tl-accent)] text-white shadow">
                                <Check className="h-2.5 w-2.5" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Update Profile Name */}
                  <form
                    className="rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-4 space-y-2.5"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!profileName.trim()) return;
                      try {
                        await updateProfile({ displayName: profileName.trim() });
                        pushToast(t('auth.profileUpdated'), 'success');
                      } catch (err: unknown) {
                        pushToast(err instanceof Error ? err.message : String(err), 'warning');
                      }
                    }}
                  >
                    <div className="text-xs font-semibold">{t('auth.displayName')}</div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="flex-1 rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1.5 text-xs"
                      />
                      <Button type="submit" variant="secondary" size="sm">
                        {t('sqlPlayground.saveConfirm')}
                      </Button>
                    </div>
                  </form>

                  {/* Change Password — shown ONLY for Email/Password ('local') accounts */}
                  {user.providers.includes('local') ? (
                    <form
                      className="rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-4 space-y-2.5"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          await changePassword(curPw, newPw);
                          setCurPw('');
                          setNewPw('');
                          pushToast(t('auth.passwordChanged'), 'success');
                        } catch (err: unknown) {
                          pushToast(err instanceof Error ? err.message : String(err), 'warning');
                        }
                      }}
                    >
                      <div className="text-xs font-semibold">{t('auth.changePasswordTitle')}</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="password"
                          value={curPw}
                          onChange={(e) => setCurPw(e.target.value)}
                          placeholder={t('auth.currentPasswordPlaceholder')}
                          className="rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="password"
                          minLength={8}
                          required
                          value={newPw}
                          onChange={(e) => setNewPw(e.target.value)}
                          placeholder={t('auth.newPasswordPlaceholder')}
                          className="rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <Button type="submit" variant="secondary" size="xs">
                        {t('auth.changePasswordBtn')}
                      </Button>
                    </form>
                  ) : (
                    <div className="flex items-start gap-2.5 rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-3.5 text-xs text-[var(--tl-text-muted)] leading-relaxed">
                      <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
                      <span>
                        {t('auth.oauthPasswordManaged', {
                          providers: user.providers.map((p) => p.toUpperCase()).join(' / '),
                        })}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <ShieldCheck className="h-4 w-4 text-amber-400" />
                        <span>{t('settings.account.guestStatus')}</span>
                      </div>
                      <p className="text-xs text-[var(--tl-text-muted)] leading-relaxed">
                        {t('settings.account.guestDesc')}
                      </p>
                    </div>
                    <Button variant="primary" size="sm" onClick={() => openModal('auth')}>
                      {t('header.signIn')}
                    </Button>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-4 space-y-3">
                <h3 className="text-xs font-semibold">{t('settings.account.storageTitle')}</h3>
                <p className="text-xs text-[var(--tl-text-muted)]">
                  {t('settings.account.resetSettingsDesc')}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={handleExportJson}>
                    <Download className="h-3.5 w-3.5" />
                    {t('settings.exportJson')}
                  </Button>
                  <Button variant="danger" size="sm" onClick={handleReset}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t('settings.resetDefaults')}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-5 py-2.5 text-[11px] text-[var(--tl-text-muted)]">
        <span className="inline-flex items-center gap-1.5 text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          {t('settings.savedBadge')}
        </span>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="xs" onClick={handleExportJson}>
            <Download className="h-3 w-3" />
            {t('settings.exportJson')}
          </Button>
          <Button variant="ghost" size="xs" onClick={handleReset}>
            <RotateCcw className="h-3 w-3" />
            {t('settings.resetDefaults')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function SettingRow({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 border-b border-[var(--tl-border)] pb-4 last:border-b-0 last:pb-0">
      <div className="min-w-0">
        <div className="text-xs font-medium text-[var(--tl-text)]">{title}</div>
        {description && (
          <div className="mt-0.5 text-[11px] text-[var(--tl-text-muted)] leading-relaxed">
            {description}
          </div>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
