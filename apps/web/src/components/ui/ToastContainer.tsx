import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';

export function ToastContainer() {
  const toasts = useUiStore((s) => s.toasts);
  const dismissToast = useUiStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-9 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'warning'
              ? AlertTriangle
              : Info;

        return (
          <div
            key={toast.id}
            className={cn(
              'tl-toast-item pointer-events-auto flex items-center gap-2.5 rounded-[10px] border px-3.5 py-2.5 text-xs shadow-[var(--tl-shadow)]',
              'bg-[var(--tl-bg-elevated)] border-[var(--tl-border-strong)] text-[var(--tl-text)]',
            )}
          >
            <Icon
              className={cn(
                'h-4 w-4 shrink-0',
                toast.tone === 'success' && 'text-emerald-400',
                toast.tone === 'warning' && 'text-amber-400',
                toast.tone === 'info' && 'text-[var(--tl-accent-text)]',
              )}
            />
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="tl-pressable shrink-0 rounded p-0.5 text-[var(--tl-text-subtle)] hover:text-[var(--tl-text)] cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
