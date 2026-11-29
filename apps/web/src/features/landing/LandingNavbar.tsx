import { ArrowRight, Globe, Menu, Moon, Sun, X } from 'lucide-react';
import { useState } from 'react';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores/useAuthStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';
import { LANDING_COPY, type LandingLang } from './landingCopy';

interface LandingNavbarProps {
  lang: LandingLang;
}

export function LandingNavbar({ lang }: LandingNavbarProps) {
  const copy = LANDING_COPY[lang].nav;
  const user = useAuthStore((s) => s.user);
  const theme = useSettingsStore((s) => s.settings.general.theme);
  const updateGeneral = useSettingsStore((s) => s.updateGeneral);
  const openModal = useUiStore((s) => s.openModal);
  const goToDashboard = useWorkspaceStore((s) => s.goToDashboard);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isLight =
    theme === 'light' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-color-scheme: dark)').matches);

  const toggleTheme = () => {
    updateGeneral({ theme: isLight ? 'dark' : 'light' });
  };

  const toggleLanguage = () => {
    updateGeneral({ language: lang === 'en' ? 'vi' : 'en' });
  };

  const navLinks = [
    { href: '#features', label: copy.features },
    { href: '#ai-studio', label: copy.ai },
    { href: '#collaboration', label: copy.collab },
    { href: '#templates', label: copy.templates },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--tl-border)] bg-[var(--tl-bg-base)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <a
          href="#top"
          className="flex items-center gap-2 sm:gap-2.5 text-sm sm:text-base font-bold tracking-[-0.025em] text-[var(--tl-text)] shrink-0"
        >
          <BrandLogo size={26} />
          <span>TupleLoom</span>
        </a>

        {/* Center Anchor Links (Desktop) */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--tl-text-muted)]">
          {navLinks.map((item) => (
            <a key={item.href} href={item.href} className="hover:text-[var(--tl-text)] transition-colors">
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right Controls & CTAs */}
        <div className="flex items-center gap-1 sm:gap-2">
          <Button
            variant="ghost"
            size="xs"
            onClick={toggleLanguage}
            title={lang === 'vi' ? 'Switch to English' : 'Chuyển sang Tiếng Việt'}
            className="text-xs font-medium px-1.5 sm:px-2"
          >
            <Globe className="h-3.5 w-3.5" />
            <span className="uppercase">{lang}</span>
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          >
            {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </Button>

          {!user && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openModal('auth')}
              className="hidden sm:inline-flex"
            >
              {copy.signIn}
            </Button>
          )}

          <Button
            variant="primary"
            size="sm"
            onClick={goToDashboard}
            className="rounded-lg px-2.5 sm:px-3.5 text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap"
          >
            <span>{user ? copy.openApp : copy.startFree}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileMenuOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            className="md:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-4 py-3 shadow-xl space-y-1">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-[var(--tl-text)] hover:bg-[var(--tl-bg-hover)]"
            >
              {item.label}
            </a>
          ))}
          {!user && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openModal('auth');
              }}
              className="mt-1 block w-full rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-3 py-2 text-left text-sm font-semibold text-[var(--tl-text)]"
            >
              {copy.signIn}
            </button>
          )}
        </div>
      )}
    </header>
  );
}
