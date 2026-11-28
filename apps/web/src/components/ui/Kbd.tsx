import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'inline-flex items-center justify-center rounded border border-[var(--tl-border-strong)]',
        'bg-[var(--tl-bg-panel)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--tl-text-muted)]',
        className,
      )}
    >
      {children}
    </kbd>
  );
}
