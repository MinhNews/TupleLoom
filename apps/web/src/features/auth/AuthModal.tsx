import { AlertCircle, Github, Loader2, Mail, UserPlus, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { getOAuthUrl } from '@/services/apiClient';
import { useAuthStore } from '@/stores/useAuthStore';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';

export function AuthModal() {
  const { t } = useTranslation();
  const activeModal = useUiStore((s) => s.activeModal);
  const closeModal = useUiStore((s) => s.closeModal);
  const pushToast = useUiStore((s) => s.pushToast);

  const providers = useAuthStore((s) => s.providers);
  const backendOnline = useAuthStore((s) => s.backendOnline);
  const loading = useAuthStore((s) => s.loading);
  const refreshProviders = useAuthStore((s) => s.refreshProviders);
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (activeModal === 'auth') {
      void refreshProviders();
    } else {
      setErrorMsg(null);
      setPassword('');
      setMode('login');
    }
  }, [activeModal, refreshProviders]);

  const handleOAuthClick = (provider: 'google' | 'github') => {
    if (loading) return;
    if (!backendOnline) {
      pushToast(t('auth.backendOfflineHint'), 'warning');
      return;
    }
    if (!providers[provider]) {
      pushToast(
        t('auth.oauthNotConfigured', { provider: provider === 'google' ? 'Google' : 'GitHub' }),
        'warning',
      );
      return;
    }
    window.location.href = getOAuthUrl(provider);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg(null);
    if (!backendOnline) {
      setErrorMsg(t('auth.backendOfflineHint'));
      return;
    }

    try {
      const user =
        mode === 'login'
          ? await login(email, password)
          : await register(email, displayName, password);
      closeModal();
      setPassword('');
      pushToast(t('auth.welcomeToast', { name: user.displayName }), 'success');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Modal
      open={activeModal === 'auth'}
      onClose={closeModal}
      title={mode === 'login' ? t('auth.title') : t('auth.registerTitle')}
      subtitle={t('auth.subtitle')}
      maxWidthClass="max-w-md"
    >
      <div className="p-5 space-y-4">
        {/* Login / Register Mode Switch */}
        <div className="grid grid-cols-2 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-0.5">
          {(['login', 'register'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setMode(tab);
                setErrorMsg(null);
              }}
              className={cn(
                'tl-pressable rounded-[6px] py-1.5 text-xs font-medium cursor-pointer',
                mode === tab
                  ? 'bg-[var(--tl-accent)] text-white'
                  : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
              )}
            >
              {tab === 'login' ? t('auth.submit') : t('auth.registerBtn')}
            </button>
          ))}
        </div>

        {/* Backend Offline Advisory */}
        {!backendOnline && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-300 leading-relaxed">
            <WifiOff className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{t('auth.backendOfflineHint')}</span>
          </div>
        )}

        {/* OAuth2 Providers: Google & GitHub */}
        <div className="grid grid-cols-1 gap-2">
          <Button
            variant="outline"
            size="md"
            className="w-full justify-center"
            onClick={() => handleOAuthClick('google')}
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.94-2.91l-3.88-3c-1.07.72-2.45 1.16-4.06 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.57.38-2.29V6.62H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.99-3.09Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.09c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{t('auth.continueGoogle')}</span>
            {backendOnline && !providers.google && (
              <span className="ml-auto rounded bg-[var(--tl-bg-panel)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--tl-text-subtle)]">
                .env
              </span>
            )}
          </Button>

          <Button
            variant="outline"
            size="md"
            className="w-full justify-center"
            onClick={() => handleOAuthClick('github')}
          >
            <Github className="h-4 w-4 shrink-0" />
            <span>{t('auth.continueGithub')}</span>
            {backendOnline && !providers.github && (
              <span className="ml-auto rounded bg-[var(--tl-bg-panel)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--tl-text-subtle)]">
                .env
              </span>
            )}
          </Button>
        </div>

        <div className="relative flex items-center justify-center">
          <div className="w-full border-t border-[var(--tl-border)]" />
          <span className="bg-[var(--tl-bg-elevated)] px-3 text-[11px] text-[var(--tl-text-subtle)] whitespace-nowrap">
            {t('auth.orEmail')}
          </span>
          <div className="w-full border-t border-[var(--tl-border)]" />
        </div>

        {/* Email / Password Form */}
        <form className="space-y-3" onSubmit={(e) => void handleSubmit(e)}>
          {mode === 'register' && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--tl-text-muted)]">
                {t('auth.displayName')}
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t('auth.displayNamePlaceholder', 'Enter your display name')}
                className="w-full rounded-lg border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-3 py-2 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--tl-text-muted)]">
              {t('auth.email')}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-lg border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-3 py-2 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--tl-text-muted)]">
              {t('auth.password')}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="•••••••• (min 8 chars)"
              className="w-full rounded-lg border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-3 py-2 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-[11px] text-rose-300">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={loading}
            className="w-full justify-center"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : mode === 'login' ? (
              <Mail className="h-4 w-4" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            <span>{mode === 'login' ? t('auth.submit') : t('auth.registerBtn')}</span>
          </Button>
        </form>
      </div>
    </Modal>
  );
}
