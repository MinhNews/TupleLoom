import { ArrowRight, CheckCircle2, MessageSquare, Sparkles } from 'lucide-react';
import { DemoMediaFrame } from './DemoMediaFrame';
import type { LandingLang } from './landingCopy';

/** Bento Card 1: UML 2.5 Classes & True SVG Connectors */
export function BentoUmlDemo() {
  return (
    <div className="rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-canvas)] tl-landing-grid p-3">
      <svg viewBox="0 0 320 150" className="w-full h-auto select-none">
        <defs>
          <marker id="bento-inherit" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="8" markerHeight="8" orient="auto">
            <path d="M 1 1 L 11 6 L 1 11 Z" fill="var(--tl-bg-elevated)" stroke="#6366f1" strokeWidth="1.5" />
          </marker>
        </defs>
        {/* Abstract Base */}
        <rect x="90" y="6" width="140" height="46" rx="8" fill="#f5f3ff" stroke="#8b5cf6" strokeWidth="1.5" />
        <text x="160" y="22" textAnchor="middle" fill="#7c3aed" fontSize="8.5" fontStyle="italic">&laquo;abstract&raquo;</text>
        <text x="160" y="38" textAnchor="middle" fill="#4c1d95" fontSize="11" fontWeight="700" fontStyle="italic">BaseRepository</text>

        {/* Subclass Left */}
        <rect x="12" y="92" width="132" height="50" rx="8" fill="var(--tl-bg-elevated)" stroke="#3b82f6" strokeWidth="1.5" />
        <text x="78" y="110" textAnchor="middle" fill="var(--tl-text)" fontSize="10.5" fontWeight="700">OrderRepo</text>
        <line x1="12" y1="118" x2="144" y2="118" stroke="var(--tl-border)" />
        <text x="20" y="132" fill="var(--tl-text-subtle)" fontSize="8.5" fontFamily="monospace">+ findByUser()</text>

        {/* Subclass Right */}
        <rect x="176" y="92" width="132" height="50" rx="8" fill="var(--tl-bg-elevated)" stroke="#10b981" strokeWidth="1.5" />
        <text x="242" y="110" textAnchor="middle" fill="var(--tl-text)" fontSize="10.5" fontWeight="700">PaymentRepo</text>
        <line x1="176" y1="118" x2="308" y2="118" stroke="var(--tl-border)" />
        <text x="184" y="132" fill="var(--tl-text-subtle)" fontSize="8.5" fontFamily="monospace">+ chargeCard()</text>

        {/* Inheritance Arrows */}
        <path d="M 78 92 L 78 72 L 145 72 L 145 56" fill="none" stroke="#6366f1" strokeWidth="1.5" markerEnd="url(#bento-inherit)" />
        <path d="M 242 92 L 242 72 L 175 72 L 175 56" fill="none" stroke="#6366f1" strokeWidth="1.5" markerEnd="url(#bento-inherit)" />
      </svg>
    </div>
  );
}

/** Bento Card 2: Multi-Engine Browser SQL Preview */
export function BentoSqlDemo() {
  return (
    <div className="rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-3 space-y-2.5">
      <div className="flex items-center gap-1.5">
        <span className="rounded-md bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">PostgreSQL</span>
        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">SQLite</span>
        <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">DuckDB</span>
      </div>
      <div className="rounded-lg bg-slate-950 px-2.5 py-2 font-mono text-[10px] text-slate-200">
        <span className="text-violet-400">SELECT</span> status, <span className="text-cyan-400">COUNT</span>(*) <span className="text-violet-400">FROM</span> orders <span className="text-violet-400">GROUP BY</span> 1;
      </div>
      <div className="space-y-1.5">
        {[
          { label: 'COMPLETED', pct: '82%', color: 'bg-emerald-500' },
          { label: 'PROCESSING', pct: '44%', color: 'bg-blue-500' },
          { label: 'PENDING', pct: '19%', color: 'bg-amber-500' },
        ].map((row) => (
          <div key={row.label} className="flex items-center gap-2 text-[10px]">
            <span className="w-20 font-mono text-[var(--tl-text-muted)]">{row.label}</span>
            <div className="h-2 flex-1 rounded-full bg-[var(--tl-bg-elevated)] overflow-hidden">
              <div className={`h-full rounded-full ${row.color}`} style={{ width: row.pct }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Bento Card 3: ERD -> UML Bridge & Multi-Page */
export function BentoBridgeDemo() {
  return (
    <div className="rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-canvas)] tl-landing-grid p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex-1 rounded-lg border border-blue-500/40 bg-[var(--tl-bg-elevated)] p-2 text-[10px]">
          <div className="font-bold text-blue-600 dark:text-blue-400">ERD: users</div>
          <div className="mt-1 font-mono text-[9px] text-[var(--tl-text-muted)]">PK id · email · role</div>
        </div>
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--tl-accent)] text-white shadow">
          <ArrowRight className="h-3.5 w-3.5" />
        </div>
        <div className="flex-1 rounded-lg border border-violet-500/40 bg-[var(--tl-bg-elevated)] p-2 text-[10px]">
          <div className="font-bold text-violet-600 dark:text-violet-400">UML: User</div>
          <div className="mt-1 font-mono text-[9px] text-[var(--tl-text-muted)]">- id: UUID · + save()</div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 pt-1 text-[10px]">
        <span className="rounded-md bg-[var(--tl-accent-soft)] px-2 py-0.5 font-semibold text-[var(--tl-accent-text)]">Page 1 · ERD</span>
        <span className="rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-2 py-0.5 text-[var(--tl-text-muted)]">Page 2 · Class</span>
        <span className="rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-2 py-0.5 text-[var(--tl-text-muted)]">Page 3 · Flow</span>
      </div>
    </div>
  );
}

/** Section 5: Theme-Adaptive AI Showcase (Lucidchart-inspired) */
export function AiDarkShowcaseDemo({ lang }: { lang: LandingLang }) {
  return (
    <DemoMediaFrame
      title="TupleLoom AI · Prompt-to-Diagram"
      badge="Gemini & OpenAI"
    >
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-4 bg-[var(--tl-bg-canvas)] tl-landing-grid">
        <div className="sm:col-span-5 flex flex-col justify-between rounded-xl border border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] p-3 text-xs shadow-sm">
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[var(--tl-accent-text)] font-semibold">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Assistant</span>
            </div>
            <div className="rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-2.5 text-[11px] leading-relaxed text-[var(--tl-text)]">
              {lang === 'vi'
                ? '“Vẽ sơ đồ xác thực OAuth2 với Google, API Server, Redis Session và PostgreSQL.”'
                : '“Create an OAuth2 login architecture with Google, API Server, Redis Session & PostgreSQL.”'}
            </div>
            <div className="space-y-1 text-[10.5px] text-emerald-600">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                <span>{lang === 'vi' ? '4 khối chuẩn + 4 mũi tên đồng bộ' : '4 typed nodes + 4 labeled edges'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                <span>{lang === 'vi' ? 'Tự động sắp xếp bố cục gọn gàng' : 'Auto-arranged clean layout'}</span>
              </div>
            </div>
          </div>
          <div className="mt-3 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-base)] px-2.5 py-1.5 text-[10px] text-[var(--tl-text-subtle)]">
            {lang === 'vi' ? '+ Thêm nhánh Refresh Token...' : '+ Add Refresh Token rotation...'}
          </div>
        </div>

        <div className="sm:col-span-7 flex items-center justify-center rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)]/90 p-3 shadow-sm">
          <svg viewBox="0 0 360 220" className="w-full h-auto select-none">
            <defs>
              <marker id="dark-ai-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed" />
              </marker>
            </defs>
            <rect x="16" y="84" width="90" height="48" rx="9" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.6" />
            <text x="61" y="106" textAnchor="middle" fill="#1e3a8a" fontSize="10.5" fontWeight="700">Browser</text>
            <text x="61" y="120" textAnchor="middle" fill="#2563eb" fontSize="8.5">PKCE Flow</text>

            <rect x="136" y="84" width="96" height="48" rx="9" fill="#f5f3ff" stroke="#7c3aed" strokeWidth="1.6" />
            <text x="184" y="106" textAnchor="middle" fill="#4c1d95" fontSize="10.5" fontWeight="700">Auth API</text>
            <text x="184" y="120" textAnchor="middle" fill="#7c3aed" fontSize="8.5">Fastify JWT</text>

            <rect x="260" y="24" width="88" height="46" rx="9" fill="#fffbeb" stroke="#f59e0b" strokeWidth="1.5" />
            <text x="304" y="45" textAnchor="middle" fill="#78350f" fontSize="10" fontWeight="700">Google OAuth</text>
            <text x="304" y="59" textAnchor="middle" fill="#d97706" fontSize="8.5">OIDC Provider</text>

            <rect x="260" y="148" width="88" height="46" rx="9" fill="#ecfdf5" stroke="#10b981" strokeWidth="1.5" />
            <text x="304" y="169" textAnchor="middle" fill="#065f46" fontSize="10" fontWeight="700">PostgreSQL</text>
            <text x="304" y="183" textAnchor="middle" fill="#059669" fontSize="8.5">Users &amp; Roles</text>

            <path d="M 106 108 L 132 108" fill="none" stroke="#7c3aed" strokeWidth="1.7" className="tl-flow-dash" markerEnd="url(#dark-ai-arr)" />
            <path d="M 232 98 L 256 54" fill="none" stroke="#7c3aed" strokeWidth="1.6" className="tl-flow-dash" markerEnd="url(#dark-ai-arr)" />
            <path d="M 232 118 L 256 164" fill="none" stroke="#7c3aed" strokeWidth="1.6" className="tl-flow-dash" markerEnd="url(#dark-ai-arr)" />
          </svg>
        </div>
      </div>
    </DemoMediaFrame>
  );
}

/** Section 6: Real-time Multiplayer Cursors & Comment Pin (Lucidchart-inspired) */
export function CollabMultiplayerDemo({ lang }: { lang: LandingLang }) {
  return (
    <DemoMediaFrame
      title="Checkout Architecture · 3 online"
      badge="v2.4 · Auto-saved"
    >
      <div className="relative h-[290px] w-full bg-[var(--tl-bg-canvas)] tl-landing-grid p-4 overflow-hidden">
        <svg viewBox="0 0 460 250" className="w-full h-full select-none">
          <defs>
            <marker id="collab-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
            </marker>
          </defs>
          {/* Left Swimlane */}
          <rect x="18" y="20" width="180" height="210" rx="12" fill="var(--tl-bg-elevated)" fillOpacity="0.65" stroke="var(--tl-border-strong)" strokeWidth="1.2" />
          <rect x="52" y="42" width="112" height="42" rx="10" fill="#ffedd5" stroke="#f97316" strokeWidth="1.6" />
          <text x="108" y="67" textAnchor="middle" fill="#9a3412" fontSize="11" fontWeight="700">Cart Review</text>

          <rect x="52" y="138" width="112" height="42" rx="10" fill="#dcfce7" stroke="#10b981" strokeWidth="1.6" />
          <text x="108" y="163" textAnchor="middle" fill="#065f46" fontSize="11" fontWeight="700">Order Confirmed</text>
          <path d="M 108 84 L 108 134" fill="none" stroke="#64748b" strokeWidth="1.5" markerEnd="url(#collab-arr)" />

          {/* Right Swimlane */}
          <rect x="234" y="20" width="208" height="210" rx="12" fill="var(--tl-bg-elevated)" fillOpacity="0.65" stroke="var(--tl-border-strong)" strokeWidth="1.2" />
          <rect x="268" y="54" width="140" height="44" rx="10" fill="#ede9fe" stroke="#8b5cf6" strokeWidth="1.6" />
          <text x="338" y="80" textAnchor="middle" fill="#5b21b6" fontSize="11" fontWeight="700">Payment Webhook</text>

          <rect x="268" y="148" width="140" height="44" rx="10" fill="#dbeafe" stroke="#3b82f6" strokeWidth="1.6" />
          <text x="338" y="174" textAnchor="middle" fill="#1e3a8a" fontSize="11" fontWeight="700">Email &amp; Invoice</text>

          <path d="M 164 63 L 264 76" fill="none" stroke="#64748b" strokeWidth="1.5" markerEnd="url(#collab-arr)" />
          <path d="M 338 98 L 338 144" fill="none" stroke="#64748b" strokeWidth="1.5" markerEnd="url(#collab-arr)" />
        </svg>

        {/* Animated Multiplayer Cursors */}
        <div className="pointer-events-none absolute left-[24%] top-[24%] tl-cursor-a">
          <div className="inline-flex items-center gap-1 rounded-full bg-orange-500 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-md">
            <span>Architect</span>
          </div>
        </div>
        <div className="pointer-events-none absolute left-[62%] top-[32%] tl-cursor-b">
          <div className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-md">
            <span>Backend</span>
          </div>
        </div>
        <div className="pointer-events-none absolute left-[56%] top-[68%] tl-cursor-c">
          <div className="inline-flex items-center gap-1 rounded-full bg-sky-500 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-md">
            <span>Designer</span>
          </div>
        </div>

        {/* Floating Comment Pill */}
        <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-xl border border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)]/95 px-3 py-1.5 text-[11px] shadow-lg backdrop-blur">
          <MessageSquare className="h-3.5 w-3.5 text-violet-500 shrink-0" />
          <span className="font-medium">
            {lang === 'vi' ? 'Backend: Thêm bước retry cho webhook nhé!' : 'Backend: Let’s add retry logic on webhook!'}
          </span>
        </div>
      </div>
    </DemoMediaFrame>
  );
}
