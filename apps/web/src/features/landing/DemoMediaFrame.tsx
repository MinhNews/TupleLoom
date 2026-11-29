import { Pause, Play } from 'lucide-react';
import { useRef, useState } from 'react';
import { cn } from '@/utils/cn';

interface DemoMediaFrameProps {
  /**
   * Optional path to a recorded loop clip in `apps/web/public/demos/*.mp4` or `.webm`.
   * When omitted or if the video fails to load, the interactive 60fps React/SVG demo (`children`) renders instead.
   */
  videoSrc?: string;
  title?: string;
  subtitle?: string;
  badge?: string;
  darkSurface?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function DemoMediaFrame({
  videoSrc,
  title,
  subtitle,
  badge,
  darkSurface = false,
  className,
  children,
}: DemoMediaFrameProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const [paused, setPaused] = useState(false);

  const showVideo = Boolean(videoSrc) && !videoFailed;

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
      setPaused(false);
    } else {
      el.pause();
      setPaused(true);
    }
  };

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border shadow-2xl',
        darkSurface
          ? 'border-white/15 bg-slate-950/90 text-slate-100 shadow-black/40'
          : 'border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] text-[var(--tl-text)] shadow-black/10',
        className,
      )}
    >
      {/* Subtle window chrome header */}
      {(title || badge) && (
        <div
          className={cn(
            'flex items-center justify-between gap-3 border-b px-4 py-2.5 text-xs',
            darkSurface
              ? 'border-white/10 bg-slate-900/90'
              : 'border-[var(--tl-border)] bg-[var(--tl-bg-panel)]',
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
            </div>
            {title && (
              <span className="truncate font-semibold tracking-tight">{title}</span>
            )}
            {subtitle && (
              <span
                className={cn(
                  'hidden sm:inline truncate text-[11px]',
                  darkSurface ? 'text-slate-400' : 'text-[var(--tl-text-subtle)]',
                )}
              >
                {subtitle}
              </span>
            )}
          </div>
          {badge && (
            <span
              className={cn(
                'shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                darkSurface
                  ? 'bg-violet-500/20 text-violet-300 border border-violet-400/30'
                  : 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]',
              )}
            >
              {badge}
            </span>
          )}
        </div>
      )}

      {/* Video loop (if provided & loaded) OR crisp interactive SVG/React demo */}
      {showVideo ? (
        <div className="relative bg-black">
          <video
            ref={videoRef}
            src={videoSrc}
            autoPlay
            loop
            muted
            playsInline
            onError={() => setVideoFailed(true)}
            className="block w-full h-auto"
          />
          <button
            type="button"
            onClick={togglePlay}
            aria-label={paused ? 'Play demo video' : 'Pause demo video'}
            className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur hover:bg-black/85 transition-colors cursor-pointer"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
        </div>
      ) : (
        children
      )}
    </div>
  );
}
