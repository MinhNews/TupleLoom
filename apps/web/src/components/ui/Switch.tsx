import { cn } from '@/utils/cn';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, ariaLabel, disabled = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      className={cn(
        'tl-pressable relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border disabled:opacity-50 disabled:cursor-not-allowed',
        checked
          ? 'bg-[var(--tl-accent)] border-transparent'
          : 'bg-[var(--tl-bg-active)] border-[var(--tl-border-strong)]',
      )}
    >
      <span
        className={cn(
          'tl-switch-thumb pointer-events-none block h-3.5 w-3.5 rounded-full bg-white shadow-sm',
          checked ? 'translate-x-4' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}
