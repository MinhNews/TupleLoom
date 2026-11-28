export function BrandLogo({ size = 24 }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="tl-brand-grad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--tl-accent)" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="var(--tl-bg-panel)" />
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="13"
        stroke="url(#tl-brand-grad)"
        strokeWidth="3"
        strokeOpacity="0.85"
      />
      <rect
        x="14"
        y="15"
        width="16"
        height="14"
        rx="3.5"
        fill="url(#tl-brand-grad)"
        fillOpacity="0.22"
        stroke="url(#tl-brand-grad)"
        strokeWidth="2.5"
      />
      <rect
        x="34"
        y="35"
        width="16"
        height="14"
        rx="3.5"
        fill="url(#tl-brand-grad)"
        fillOpacity="0.22"
        stroke="url(#tl-brand-grad)"
        strokeWidth="2.5"
      />
      <path
        d="M30 22 H40 C42.2 22 44 23.8 44 26 V35"
        stroke="url(#tl-brand-grad)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M22 29 V38 C22 40.2 23.8 42 26 42 H34"
        stroke="var(--tl-accent-text)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="3 3"
      />
      <circle cx="22" cy="22" r="2.2" fill="var(--tl-accent-text)" />
      <circle cx="42" cy="42" r="2.2" fill="#22d3ee" />
    </svg>
  );
}
