import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger';
type ButtonSize = 'xs' | 'sm' | 'md' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--tl-accent)] text-white hover:bg-[var(--tl-accent-hover)] border border-transparent',
  secondary:
    'bg-[var(--tl-bg-hover)] text-[var(--tl-text)] hover:bg-[var(--tl-bg-active)] border border-[var(--tl-border)]',
  outline:
    'bg-transparent text-[var(--tl-text)] hover:bg-[var(--tl-bg-hover)] border border-[var(--tl-border-strong)]',
  ghost:
    'bg-transparent text-[var(--tl-text-muted)] hover:text-[var(--tl-text)] hover:bg-[var(--tl-bg-hover)] border border-transparent',
  danger:
    'bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 border border-rose-500/30',
};

const sizeClasses: Record<ButtonSize, string> = {
  xs: 'h-7 px-2 text-xs gap-1.5 rounded-[6px]',
  sm: 'h-8 px-2.5 text-xs gap-1.5 rounded-md',
  md: 'h-9 px-3.5 text-sm gap-2 rounded-lg',
  icon: 'h-8 w-8 p-0 rounded-md justify-center',
};

export function Button({
  variant = 'ghost',
  size = 'sm',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'tl-pressable inline-flex items-center whitespace-nowrap shrink-0 font-medium cursor-pointer',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tl-accent-ring)]',
        'disabled:opacity-40 disabled:pointer-events-none select-none',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  );
}
