export interface AvatarPreset {
  id: string;
  label: string;
  dataUrl: string;
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'preset:cat',
    label: 'Midnight Cat',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6366f1"/><stop offset="100%" stop-color="#312e81"/></linearGradient></defs>
        <rect width="64" height="64" rx="32" fill="url(#g)"/>
        <path d="M16 26 L20 12 L30 20 Z" fill="#e0e7ff"/>
        <path d="M48 26 L44 12 L34 20 Z" fill="#e0e7ff"/>
        <path d="M19 24 L21 15 L27 20 Z" fill="#f472b6"/>
        <path d="M45 24 L43 15 L37 20 Z" fill="#f472b6"/>
        <ellipse cx="32" cy="37" rx="18" ry="16" fill="#eef2ff"/>
        <circle cx="25" cy="35" r="3" fill="#1e1b4b"/>
        <circle cx="39" cy="35" r="3" fill="#1e1b4b"/>
        <circle cx="26" cy="34" r="1" fill="#fff"/>
        <circle cx="40" cy="34" r="1" fill="#fff"/>
        <polygon points="32,39 29,42 35,42" fill="#f472b6"/>
        <path d="M27 44 Q32 48 37 44" stroke="#1e1b4b" stroke-width="2" fill="none" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'preset:fox',
    label: 'Amber Fox',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f97316"/><stop offset="100%" stop-color="#9a3412"/></linearGradient></defs>
        <rect width="64" height="64" rx="32" fill="url(#g)"/>
        <polygon points="15,28 19,11 31,21" fill="#fb923c"/>
        <polygon points="49,28 45,11 33,21" fill="#fb923c"/>
        <polygon points="18,25 21,15 28,21" fill="#431407"/>
        <polygon points="46,25 43,15 36,21" fill="#431407"/>
        <ellipse cx="32" cy="38" rx="18" ry="15" fill="#fdba74"/>
        <path d="M16 40 Q32 54 48 40 Q42 52 32 52 Q22 52 16 40 Z" fill="#fff7ed"/>
        <circle cx="25" cy="35" r="2.8" fill="#1c1917"/>
        <circle cx="39" cy="35" r="2.8" fill="#1c1917"/>
        <polygon points="32,40 29,43 35,43" fill="#1c1917"/>
      </svg>
    `),
  },
  {
    id: 'preset:shiba',
    label: 'Shiba Dev',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs>
        <rect width="64" height="64" rx="32" fill="url(#g)"/>
        <polygon points="16,28 20,13 29,22" fill="#fde68a"/>
        <polygon points="48,28 44,13 35,22" fill="#fde68a"/>
        <circle cx="32" cy="37" r="17" fill="#fcd34d"/>
        <ellipse cx="32" cy="43" rx="13" ry="10" fill="#fffbeb"/>
        <circle cx="25" cy="34" r="2.6" fill="#292524"/>
        <circle cx="39" cy="34" r="2.6" fill="#292524"/>
        <ellipse cx="25" cy="29" rx="2.5" ry="1.3" fill="#fffbeb"/>
        <ellipse cx="39" cy="29" rx="2.5" ry="1.3" fill="#fffbeb"/>
        <ellipse cx="32" cy="40" rx="3" ry="2" fill="#292524"/>
        <path d="M28 45 Q32 48 36 45" stroke="#292524" stroke-width="2" fill="none" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'preset:panda',
    label: 'Cyber Panda',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#10b981"/><stop offset="100%" stop-color="#065f46"/></linearGradient></defs>
        <rect width="64" height="64" rx="32" fill="url(#g)"/>
        <circle cx="19" cy="20" r="7" fill="#18181b"/>
        <circle cx="45" cy="20" r="7" fill="#18181b"/>
        <circle cx="32" cy="36" r="17" fill="#f8fafc"/>
        <ellipse cx="24" cy="35" rx="5.5" ry="6.5" transform="rotate(-14 24 35)" fill="#18181b"/>
        <ellipse cx="40" cy="35" rx="5.5" ry="6.5" transform="rotate(14 40 35)" fill="#18181b"/>
        <circle cx="25" cy="34" r="2" fill="#34d399"/>
        <circle cx="39" cy="34" r="2" fill="#34d399"/>
        <ellipse cx="32" cy="42" rx="3" ry="2" fill="#18181b"/>
        <path d="M28 46 Q32 49 36 46" stroke="#18181b" stroke-width="2" fill="none" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'preset:owl',
    label: 'Night Owl',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#06b6d4"/><stop offset="100%" stop-color="#1e3a8a"/></linearGradient></defs>
        <rect width="64" height="64" rx="32" fill="url(#g)"/>
        <ellipse cx="32" cy="38" rx="18" ry="18" fill="#1e293b"/>
        <circle cx="24" cy="34" r="7.5" fill="#e0f2fe"/>
        <circle cx="40" cy="34" r="7.5" fill="#e0f2fe"/>
        <circle cx="24" cy="34" r="3.5" fill="#0f172a"/>
        <circle cx="40" cy="34" r="3.5" fill="#0f172a"/>
        <circle cx="25.5" cy="32.5" r="1.2" fill="#fff"/>
        <circle cx="41.5" cy="32.5" r="1.2" fill="#fff"/>
        <polygon points="32,38 28,43 36,43" fill="#fbbf24"/>
      </svg>
    `),
  },
  {
    id: 'preset:bot',
    label: 'SQL Bot',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3b82f6"/><stop offset="100%" stop-color="#4f46e5"/></linearGradient></defs>
        <rect width="64" height="64" rx="32" fill="url(#g)"/>
        <line x1="32" y1="12" x2="32" y2="20" stroke="#c7d2fe" stroke-width="3" stroke-linecap="round"/>
        <circle cx="32" cy="11" r="3" fill="#38bdf8"/>
        <rect x="15" y="20" width="34" height="28" rx="10" fill="#e2e8f0"/>
        <rect x="20" y="26" width="24" height="12" rx="6" fill="#0f172a"/>
        <circle cx="27" cy="32" r="3" fill="#38bdf8"/>
        <circle cx="37" cy="32" r="3" fill="#38bdf8"/>
        <rect x="26" y="42" width="12" height="2.5" rx="1.2" fill="#64748b"/>
      </svg>
    `),
  },
  {
    id: 'preset:astro',
    label: 'Astro Dev',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#be185d"/></linearGradient></defs>
        <rect width="64" height="64" rx="32" fill="url(#g)"/>
        <circle cx="14" cy="18" r="1.5" fill="#fde047"/>
        <circle cx="51" cy="16" r="1.8" fill="#fff"/>
        <circle cx="32" cy="36" r="18" fill="#f8fafc"/>
        <rect x="19" y="26" width="26" height="17" rx="8.5" fill="#1e1b4b"/>
        <path d="M23 31 Q27 28 31 30" stroke="#a78bfa" stroke-width="2.5" fill="none" stroke-linecap="round"/>
        <circle cx="38" cy="36" r="2" fill="#38bdf8"/>
      </svg>
    `),
  },
  {
    id: 'preset:bear',
    label: 'Cocoa Bear',
    dataUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f43f5e"/><stop offset="100%" stop-color="#881337"/></linearGradient></defs>
        <rect width="64" height="64" rx="32" fill="url(#g)"/>
        <circle cx="19" cy="21" r="7" fill="#92400e"/>
        <circle cx="45" cy="21" r="7" fill="#92400e"/>
        <circle cx="19" cy="21" r="3.5" fill="#fde68a"/>
        <circle cx="45" cy="21" r="3.5" fill="#fde68a"/>
        <circle cx="32" cy="37" r="17" fill="#b45309"/>
        <ellipse cx="32" cy="42" rx="9" ry="7" fill="#fef3c7"/>
        <circle cx="25" cy="33" r="2.6" fill="#1c1917"/>
        <circle cx="39" cy="33" r="2.6" fill="#1c1917"/>
        <ellipse cx="32" cy="39" rx="3.2" ry="2.2" fill="#451a03"/>
        <path d="M29 44 Q32 47 35 44" stroke="#451a03" stroke-width="2" fill="none" stroke-linecap="round"/>
      </svg>
    `),
  },
];

export function getPresetAvatarDataUrl(presetId: string): string | null {
  return AVATAR_PRESETS.find((p) => p.id === presetId)?.dataUrl ?? null;
}

/**
 * Center-crops and resizes a user-selected image file to a crisp 160x160 JPEG Data URL
 * so it uploads fast and stores cleanly in PostgreSQL without an external S3 bucket.
 */
export async function resizeImageToAvatarDataUrl(file: File, size = 160): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, WebP, or GIF).');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Image is too large (max 8 MB).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the selected image.'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }

    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
