import { Database, GitBranch, Sparkles, Workflow } from 'lucide-react';

/**
 * Crisp, lively architectural background for the Hero section:
 * - Soft floating aurora orbs
 * - Glowing light beams traveling along the architectural grid lines
 * - Gently floating translucent diagram/ERD micro-cards on the left & right margins (desktop)
 */
export function HeroAnimatedBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      {/* Drifting Aurora Orbs */}
      <div className="absolute left-[14%] -top-16 h-[340px] w-[420px] rounded-full bg-violet-500/18 blur-3xl tl-hero-orb-a" />
      <div className="absolute right-[12%] top-8 h-[320px] w-[420px] rounded-full bg-sky-500/16 blur-3xl tl-hero-orb-b" />
      <div className="absolute left-1/2 top-40 -translate-x-1/2 h-[240px] w-[520px] rounded-full bg-emerald-500/10 blur-3xl" />

      {/* Horizontal Light Pulse Beams along grid lines */}
      <div
        className="absolute left-0 top-[72px] h-[2px] w-40 rounded-full tl-beam-x-1"
        style={{ background: 'linear-gradient(90deg, transparent, #8b5cf6, #38bdf8, transparent)' }}
      />
      <div
        className="absolute left-0 top-[252px] h-[2px] w-48 rounded-full tl-beam-x-2"
        style={{ background: 'linear-gradient(90deg, transparent, #10b981, #6366f1, transparent)' }}
      />

      {/* Vertical Light Pulse Beams along grid lines */}
      <div
        className="absolute left-[18%] top-0 w-[2px] h-28 rounded-full tl-beam-y-1"
        style={{ background: 'linear-gradient(180deg, transparent, #6366f1, #38bdf8, transparent)' }}
      />
      <div
        className="absolute right-[18%] top-0 w-[2px] h-28 rounded-full tl-beam-y-2"
        style={{ background: 'linear-gradient(180deg, transparent, #8b5cf6, #10b981, transparent)' }}
      />

      {/* Floating Micro-Diagram Cards on Left Margin (lg+) */}
      <div className="hidden lg:block absolute left-[4%] xl:left-[7%] top-[68px] tl-float-a">
        <div className="w-40 rounded-xl border border-blue-500/25 bg-[var(--tl-bg-elevated)]/80 p-2.5 shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600 dark:text-blue-400">
            <Database className="h-3 w-3" />
            <span>orders</span>
          </div>
          <div className="mt-1.5 space-y-0.5 font-mono text-[9px] text-[var(--tl-text-muted)]">
            <div className="flex justify-between">
              <span>id</span>
              <span className="text-amber-500 font-semibold">PK</span>
            </div>
            <div className="flex justify-between">
              <span>user_id</span>
              <span className="text-indigo-500 font-semibold">FK</span>
            </div>
          </div>
        </div>
      </div>

      <div className="hidden xl:block absolute left-[6%] top-[248px] tl-float-b">
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-[var(--tl-bg-elevated)]/80 px-3 py-2 shadow-md backdrop-blur-md">
          <Workflow className="h-3.5 w-3.5 text-emerald-500" />
          <span className="text-[10.5px] font-semibold text-[var(--tl-text)]">Valid? → Yes</span>
        </div>
      </div>

      {/* Floating Micro-Diagram Cards on Right Margin (lg+) */}
      <div className="hidden lg:block absolute right-[4%] xl:right-[7%] top-[76px] tl-float-b">
        <div className="w-44 rounded-xl border border-violet-500/25 bg-[var(--tl-bg-elevated)]/80 p-2.5 shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-violet-600 dark:text-violet-400">
            <Sparkles className="h-3 w-3" />
            <span>&laquo;class&raquo; AuthService</span>
          </div>
          <div className="mt-1.5 border-t border-[var(--tl-border)] pt-1 font-mono text-[9px] text-[var(--tl-text-muted)]">
            + verifyToken(jwt)
          </div>
        </div>
      </div>

      <div className="hidden xl:block absolute right-[7%] top-[242px] tl-float-c">
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/25 bg-[var(--tl-bg-elevated)]/80 px-3 py-2 shadow-md backdrop-blur-md">
          <GitBranch className="h-3.5 w-3.5 text-amber-500" />
          <span className="text-[10.5px] font-semibold text-[var(--tl-text)]">v2.4 · Synced</span>
        </div>
      </div>
    </div>
  );
}
