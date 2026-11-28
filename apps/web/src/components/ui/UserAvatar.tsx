import { useEffect, useState } from 'react';
import { cn } from '@/utils/cn';
import { getPresetAvatarDataUrl } from './avatarPresets';

interface UserAvatarProps {
  displayName: string;
  avatarUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'h-4 w-4 text-[9px]',
  sm: 'h-5 w-5 text-[10px]',
  md: 'h-7 w-7 text-xs',
  lg: 'h-10 w-10 text-sm',
  xl: 'h-14 w-14 text-lg',
};

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function resolveAvatarSrc(avatarUrl?: string): string | null {
  if (!avatarUrl?.trim()) return null;
  if (avatarUrl.startsWith('preset:')) {
    return getPresetAvatarDataUrl(avatarUrl);
  }
  if (avatarUrl.startsWith('data:image/')) {
    return avatarUrl;
  }
  if (avatarUrl.startsWith('/')) {
    return avatarUrl;
  }
  // Route external Google/GitHub avatars through our same-origin proxy so COEP (require-corp) never blocks them
  return `${API_BASE}/api/auth/avatar?url=${encodeURIComponent(avatarUrl)}`;
}

export function UserAvatar({
  displayName,
  avatarUrl,
  size = 'sm',
  className,
}: UserAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [avatarUrl]);

  const src = resolveAvatarSrc(avatarUrl);
  const initial = (displayName.trim().slice(0, 1) || '?').toUpperCase();

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={displayName}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={cn(
          'shrink-0 rounded-full object-cover ring-1 ring-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)]',
          SIZE_CLASSES[size],
          className,
        )}
      />
    );
  }

  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-[var(--tl-accent)] font-bold text-white uppercase',
        SIZE_CLASSES[size],
        className,
      )}
    >
      {initial}
    </span>
  );
}
