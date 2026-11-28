import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { Button } from './Button';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: ReactNode;
  hideHeader?: boolean;
  /**
   * Set true for high-frequency keyboard-initiated modals (e.g. Command Palette, Shortcuts)
   * so opening feels instant with zero perceived lag.
   */
  instant?: boolean;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  children,
  hideHeader = false,
  instant = false,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-[2px]',
        !instant && 'tl-modal-backdrop',
      )}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cn(
          'flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-xl border border-[var(--tl-border-strong)]',
          'bg-[var(--tl-bg-elevated)] text-[var(--tl-text)] shadow-[var(--tl-shadow)]',
          !instant && 'tl-modal-surface',
          maxWidthClass,
        )}
      >
        {!hideHeader && (
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--tl-border)] px-4 py-3 sm:px-5 sm:py-4">
            <div className="min-w-0">
              {title && (
                <h2 className="text-sm font-semibold tracking-[-0.02em]">{title}</h2>
              )}
              {subtitle && (
                <p className="mt-0.5 max-w-[65ch] text-xs text-[var(--tl-text-muted)]">
                  {subtitle}
                </p>
              )}
            </div>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close modal">
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
