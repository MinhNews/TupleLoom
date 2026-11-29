import { Code2, Database, Layers, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/utils/cn';
import { DemoMediaFrame } from './DemoMediaFrame';
import type { LandingLang } from './landingCopy';

export type ShowcaseTab = 'architecture' | 'ai' | 'sql' | 'code';

const TABS: {
  id: ShowcaseTab;
  labelEn: string;
  labelVi: string;
  icon: typeof Layers;
  accent: string;
}[] = [
  { id: 'architecture', labelEn: 'System Architecture', labelVi: 'Kiến trúc Hệ thống', icon: Layers, accent: 'text-blue-500' },
  { id: 'ai', labelEn: 'AI Diagramming', labelVi: 'Vẽ bằng AI', icon: Sparkles, accent: 'text-violet-500' },
  { id: 'sql', labelEn: 'ERD & Live SQL', labelVi: 'ERD & Chạy SQL', icon: Database, accent: 'text-emerald-500' },
  { id: 'code', labelEn: 'Mermaid & PlantUML', labelVi: 'Mermaid / PlantUML', icon: Code2, accent: 'text-cyan-500' },
];

const AI_PROMPTS = {
  en: 'Design an e-commerce checkout flow with API Gateway, Payment Service, PostgreSQL & Kafka.',
  vi: 'Thiết kế luồng thanh toán thương mại điện tử gồm API Gateway, Payment Service, PostgreSQL & Kafka.',
};

interface HeroShowcaseDemoProps {
  lang: LandingLang;
  initialTab?: ShowcaseTab;
}

export function HeroShowcaseDemo({ lang, initialTab }: HeroShowcaseDemoProps) {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>(initialTab ?? 'architecture');
  const [autoCycle, setAutoCycle] = useState(!initialTab);
  const [aiTick, setAiTick] = useState(0);

  // Auto-cycle tabs every 7.5s until the user manually selects one
  useEffect(() => {
    if (!autoCycle) return;
    const timer = window.setInterval(() => {
      setActiveTab((prev) => {
        const idx = TABS.findIndex((t) => t.id === prev);
        return TABS[(idx + 1) % TABS.length]!.id;
      });
    }, 7500);
    return () => window.clearInterval(timer);
  }, [autoCycle]);

  // Smooth loop animation for AI typing + progressive node reveal
  useEffect(() => {
    if (activeTab !== 'ai') return;
    setAiTick(0);
    const timer = window.setInterval(() => {
      setAiTick((t) => (t + 1) % 70);
    }, 80);
    return () => window.clearInterval(timer);
  }, [activeTab]);

  const promptText = AI_PROMPTS[lang];
  const typedCount = Math.min(promptText.length, aiTick * 3);
  const showStep1 = aiTick >= 18;
  const showStep2 = aiTick >= 28;
  const showStep3 = aiTick >= 38;

  return (
    <div className="mx-auto mt-10 max-w-5xl">
      {/* Interactive Tab Switcher */}
      <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setAutoCycle(false);
                setActiveTab(tab.id);
              }}
              className={cn(
                'tl-pressable flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer',
                isActive
                  ? 'border-[var(--tl-accent)] bg-[var(--tl-bg-elevated)] text-[var(--tl-text)] shadow-sm ring-2 ring-[var(--tl-accent-soft)]'
                  : 'border-[var(--tl-border)] bg-[var(--tl-bg-panel)]/80 text-[var(--tl-text-muted)] hover:border-[var(--tl-border-strong)] hover:text-[var(--tl-text)]',
              )}
            >
              <Icon className={cn('h-3.5 w-3.5', tab.accent)} />
              <span>{lang === 'vi' ? tab.labelVi : tab.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Main Showcase Frame (Drop-in video ready via videoSrc prop) */}
      <DemoMediaFrame
        title={
          activeTab === 'architecture'
            ? 'System Context / Microservices Architecture'
            : activeTab === 'ai'
              ? 'TupleLoom AI Studio · Gemini & OpenAI'
              : activeTab === 'sql'
                ? 'SaaS Billing ERD · PostgreSQL 16'
                : 'Diagram-as-Code · Mermaid & PlantUML'
        }
        subtitle={
          activeTab === 'architecture'
            ? 'Page 1 · 100%'
            : activeTab === 'sql'
              ? '3 tables · Live SQL Console'
              : undefined
        }
        badge={lang === 'vi' ? 'Demo tương tác' : 'Interactive Preview'}
      >
        <div className="relative min-h-[290px] sm:min-h-[410px] w-full bg-[var(--tl-bg-canvas)] tl-landing-grid p-3 sm:p-6 overflow-hidden">
          {/* TAB 1: SYSTEM ARCHITECTURE (Eraser-inspired clean SVG diagram) */}
          {activeTab === 'architecture' && (
            <div className="relative h-full w-full overflow-x-auto flex items-center justify-start sm:justify-center">
              <svg
                viewBox="0 0 900 370"
                className="min-w-[580px] sm:min-w-0 w-full max-w-[880px] h-auto select-none"
                role="img"
                aria-label="System Architecture Diagram Preview"
              >
                <defs>
                  <marker id="lp-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
                  </marker>
                  <marker id="lp-arrow-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#94a3b8" />
                  </marker>
                </defs>

                {/* Cloud VPC Boundary */}
                <rect
                  x="195"
                  y="78"
                  width="510"
                  height="274"
                  rx="14"
                  fill="var(--tl-bg-elevated)"
                  fillOpacity="0.55"
                  stroke="#818cf8"
                  strokeWidth="1.5"
                  strokeDasharray="6 5"
                />
                <text x="214" y="100" fill="#6366f1" fontSize="11" fontWeight="700" fontFamily="Inter, sans-serif">
                  CLOUD PRODUCTION VPC · AWS / RENDER
                </text>

                {/* Top Clients */}
                {[
                  { x: 245, label: 'Web Client', sub: 'React + Vite', color: '#3b82f6' },
                  { x: 475, label: 'Mobile App', sub: 'iOS / Android', color: '#8b5cf6' },
                ].map((c) => (
                  <g key={c.label}>
                    <rect x={c.x} y="12" width="160" height="48" rx="10" fill="var(--tl-bg-elevated)" stroke={c.color} strokeWidth="1.5" />
                    <text x={c.x + 80} y="34" textAnchor="middle" fill="var(--tl-text)" fontSize="12.5" fontWeight="700" fontFamily="Inter, sans-serif">
                      {c.label}
                    </text>
                    <text x={c.x + 80} y="49" textAnchor="middle" fill="var(--tl-text-subtle)" fontSize="10" fontFamily="Inter, sans-serif">
                      {c.sub}
                    </text>
                  </g>
                ))}

                {/* API Gateway */}
                <rect x="225" y="118" width="450" height="44" rx="10" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.6" />
                <text x="450" y="139" textAnchor="middle" fill="#1e3a8a" fontSize="12.5" fontWeight="700" fontFamily="Inter, sans-serif">
                  API Gateway &amp; Edge WAF
                </text>
                <text x="450" y="153" textAnchor="middle" fill="#3b82f6" fontSize="10" fontFamily="Inter, sans-serif">
                  Rate Limiting · OAuth2 JWT · WebSocket Upgrade
                </text>

                {/* Microservices Row */}
                {[
                  { x: 225, label: 'Order Service', sub: 'Node.js / Fastify', fill: '#f5f3ff', stroke: '#8b5cf6', text: '#4c1d95' },
                  { x: 382, label: 'Payment Service', sub: 'Go · Idempotent', fill: '#ecfdf5', stroke: '#10b981', text: '#065f46' },
                  { x: 539, label: 'Realtime Sync', sub: 'Socket.io Rooms', fill: '#fffbeb', stroke: '#f59e0b', text: '#78350f' },
                ].map((s) => (
                  <g key={s.label}>
                    <rect x={s.x} y="196" width="136" height="54" rx="10" fill={s.fill} stroke={s.stroke} strokeWidth="1.5" />
                    <text x={s.x + 68} y="220" textAnchor="middle" fill={s.text} fontSize="12" fontWeight="700" fontFamily="Inter, sans-serif">
                      {s.label}
                    </text>
                    <text x={s.x + 68} y="236" textAnchor="middle" fill={s.stroke} fontSize="9.8" fontFamily="Inter, sans-serif">
                      {s.sub}
                    </text>
                  </g>
                ))}

                {/* Data Layer Row */}
                {[
                  { x: 225, label: 'PostgreSQL 16', sub: 'Primary DB', stroke: '#2563eb' },
                  { x: 382, label: 'Redis Cache', sub: 'Pub/Sub · Locks', stroke: '#ef4444' },
                  { x: 539, label: 'Kafka Event Bus', sub: 'OrderPlaced', stroke: '#0ea5e9' },
                ].map((d) => (
                  <g key={d.label}>
                    <rect x={d.x} y="284" width="136" height="50" rx="10" fill="var(--tl-bg-elevated)" stroke={d.stroke} strokeWidth="1.5" />
                    <text x={d.x + 68} y="306" textAnchor="middle" fill="var(--tl-text)" fontSize="11.5" fontWeight="700" fontFamily="Inter, sans-serif">
                      {d.label}
                    </text>
                    <text x={d.x + 68} y="321" textAnchor="middle" fill="var(--tl-text-subtle)" fontSize="9.8" fontFamily="Inter, sans-serif">
                      {d.sub}
                    </text>
                  </g>
                ))}

                {/* External Side Systems */}
                <g>
                  <rect x="20" y="196" width="142" height="54" rx="10" fill="var(--tl-bg-elevated)" stroke="#94a3b8" strokeWidth="1.3" strokeDasharray="4 3" />
                  <text x="91" y="219" textAnchor="middle" fill="var(--tl-text)" fontSize="11.5" fontWeight="600" fontFamily="Inter, sans-serif">
                    Cloudflare CDN
                  </text>
                  <text x="91" y="234" textAnchor="middle" fill="var(--tl-text-subtle)" fontSize="9.5" fontFamily="Inter, sans-serif">
                    Static Edge Cache
                  </text>
                </g>

                <g>
                  <rect x="738" y="196" width="142" height="54" rx="10" fill="var(--tl-bg-elevated)" stroke="#94a3b8" strokeWidth="1.3" strokeDasharray="4 3" />
                  <text x="809" y="219" textAnchor="middle" fill="var(--tl-text)" fontSize="11.5" fontWeight="600" fontFamily="Inter, sans-serif">
                    Stripe / VNPay
                  </text>
                  <text x="809" y="234" textAnchor="middle" fill="var(--tl-text-subtle)" fontSize="9.5" fontFamily="Inter, sans-serif">
                    External Gateway
                  </text>
                </g>

                {/* Animated Data Flow Connectors */}
                <path d="M 325 60 L 325 114" fill="none" stroke="#6366f1" strokeWidth="1.8" className="tl-flow-dash" markerEnd="url(#lp-arrow)" />
                <path d="M 555 60 L 555 114" fill="none" stroke="#6366f1" strokeWidth="1.8" className="tl-flow-dash" markerEnd="url(#lp-arrow)" />
                <path d="M 293 162 L 293 192" fill="none" stroke="#6366f1" strokeWidth="1.6" className="tl-flow-dash" markerEnd="url(#lp-arrow)" />
                <path d="M 450 162 L 450 192" fill="none" stroke="#6366f1" strokeWidth="1.6" className="tl-flow-dash" markerEnd="url(#lp-arrow)" />
                <path d="M 607 162 L 607 192" fill="none" stroke="#6366f1" strokeWidth="1.6" className="tl-flow-dash" markerEnd="url(#lp-arrow)" />
                <path d="M 293 250 L 293 280" fill="none" stroke="#6366f1" strokeWidth="1.5" markerEnd="url(#lp-arrow)" />
                <path d="M 450 250 L 450 280" fill="none" stroke="#6366f1" strokeWidth="1.5" markerEnd="url(#lp-arrow)" />
                <path d="M 607 250 L 607 280" fill="none" stroke="#6366f1" strokeWidth="1.5" markerEnd="url(#lp-arrow)" />
                <path d="M 162 223 L 221 223" fill="none" stroke="#94a3b8" strokeWidth="1.4" markerEnd="url(#lp-arrow-muted)" />
                <path d="M 675 223 L 734 223" fill="none" stroke="#94a3b8" strokeWidth="1.4" markerEnd="url(#lp-arrow-muted)" />
              </svg>

              {/* Subtle Animated Live Cursor */}
              <div className="pointer-events-none absolute left-[38%] top-[44%] tl-cursor-a">
                <div className="flex items-center gap-1 rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow-md">
                  <span>Architect</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: AI DIAGRAMMING (Lucidchart-style live prompt -> shapes) */}
          {activeTab === 'ai' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch h-full">
              {/* Left: AI Chat Panel */}
              <div className="md:col-span-5 flex flex-col justify-between rounded-xl border border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] p-3.5 shadow-lg">
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-[var(--tl-border)] pb-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Sparkles className="h-3.5 w-3.5 text-violet-500" />
                      <span>TupleLoom AI</span>
                    </div>
                    <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium text-violet-500">
                      Gemini / OpenAI
                    </span>
                  </div>

                  {/* User Prompt Bubble */}
                  <div className="rounded-xl bg-[var(--tl-bg-panel)] border border-[var(--tl-border)] p-3 text-xs leading-relaxed text-[var(--tl-text)] min-h-[74px]">
                    {promptText.slice(0, typedCount)}
                    <span className="tl-caret ml-0.5 inline-block h-3.5 w-0.5 bg-violet-500 align-middle" />
                  </div>

                  {/* AI Reply */}
                  {showStep1 && (
                    <div className="rounded-xl bg-violet-500/10 border border-violet-500/20 p-3 text-xs text-[var(--tl-text)] space-y-1.5">
                      <p className="font-medium text-violet-600 dark:text-violet-300">
                        {lang === 'vi'
                          ? '✨ Đã tạo 4 khối kiến trúc + luồng sự kiện!'
                          : '✨ Generated 4 architecture nodes & event flows!'}
                      </p>
                      <p className="text-[11px] text-[var(--tl-text-muted)]">
                        {lang === 'vi'
                          ? 'Bạn có muốn thêm Redis Cache hoặc Dead-letter Queue không?'
                          : 'Want to add a Redis Cache or Dead-letter Queue?'}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-base)] px-3 py-2 text-[11px] text-[var(--tl-text-subtle)]">
                  <span>{lang === 'vi' ? 'Gõ yêu cầu chỉnh sửa tiếp...' : 'Follow up prompt...'}</span>
                  <span className="rounded bg-violet-600 px-2 py-0.5 text-[10px] font-semibold text-white">↵</span>
                </div>
              </div>

              {/* Right: Progressive AI Canvas */}
              <div className="md:col-span-7 flex items-center justify-center rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)]/70 p-4">
                <svg viewBox="0 0 480 280" className="w-full h-auto select-none">
                  <defs>
                    <marker id="ai-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#8b5cf6" />
                    </marker>
                  </defs>

                  <g className={cn('transition-opacity duration-500', showStep1 ? 'opacity-100' : 'opacity-20')}>
                    <rect x="20" y="105" width="115" height="54" rx="10" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.6" />
                    <text x="77" y="130" textAnchor="middle" fill="#1e3a8a" fontSize="11.5" fontWeight="700">API Gateway</text>
                    <text x="77" y="145" textAnchor="middle" fill="#3b82f6" fontSize="9.5">JWT + Rate Limit</text>
                  </g>

                  <g className={cn('transition-opacity duration-500', showStep2 ? 'opacity-100' : 'opacity-15')}>
                    <path d="M 135 132 L 178 132" fill="none" stroke="#8b5cf6" strokeWidth="1.8" className="tl-flow-dash" markerEnd="url(#ai-arrow)" />
                    <rect x="184" y="105" width="124" height="54" rx="10" fill="#f5f3ff" stroke="#8b5cf6" strokeWidth="1.6" />
                    <text x="246" y="130" textAnchor="middle" fill="#4c1d95" fontSize="11.5" fontWeight="700">Payment Service</text>
                    <text x="246" y="145" textAnchor="middle" fill="#7c3aed" fontSize="9.5">Idempotent Ledger</text>
                  </g>

                  <g className={cn('transition-opacity duration-500', showStep3 ? 'opacity-100' : 'opacity-10')}>
                    <path d="M 308 122 L 348 74" fill="none" stroke="#8b5cf6" strokeWidth="1.6" className="tl-flow-dash" markerEnd="url(#ai-arrow)" />
                    <path d="M 308 142 L 348 192" fill="none" stroke="#8b5cf6" strokeWidth="1.6" className="tl-flow-dash" markerEnd="url(#ai-arrow)" />
                    <rect x="352" y="42" width="112" height="54" rx="10" fill="#ecfdf5" stroke="#10b981" strokeWidth="1.6" />
                    <text x="408" y="67" textAnchor="middle" fill="#065f46" fontSize="11.5" fontWeight="700">PostgreSQL</text>
                    <text x="408" y="82" textAnchor="middle" fill="#059669" fontSize="9.5">ACID Transactions</text>

                    <rect x="352" y="168" width="112" height="54" rx="10" fill="#fffbeb" stroke="#f59e0b" strokeWidth="1.6" />
                    <text x="408" y="193" textAnchor="middle" fill="#78350f" fontSize="11.5" fontWeight="700">Kafka Queue</text>
                    <text x="408" y="208" textAnchor="middle" fill="#d97706" fontSize="9.5">Receipt Events</text>
                  </g>
                </svg>
              </div>
            </div>
          )}

          {/* TAB 3: ERD & LIVE SQL SANDBOX */}
          {activeTab === 'sql' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
              {/* ERD Tables */}
              <div className="md:col-span-6 flex items-center justify-center rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)]/85 p-3">
                <svg viewBox="0 0 420 265" className="w-full h-auto select-none">
                  {/* users table */}
                  <rect x="12" y="26" width="168" height="128" rx="10" fill="var(--tl-bg-elevated)" stroke="#3b82f6" strokeWidth="1.6" />
                  <path d="M 12 36 Q 12 26 22 26 L 170 26 Q 180 26 180 36 L 180 56 L 12 56 Z" fill="#3b82f6" />
                  <text x="24" y="45" fill="#ffffff" fontSize="11.5" fontWeight="700">users</text>
                  <text x="24" y="76" fill="var(--tl-text)" fontSize="10.5" fontFamily="monospace">🔑 id          UUID PK</text>
                  <text x="24" y="96" fill="var(--tl-text)" fontSize="10.5" fontFamily="monospace">   email       TEXT</text>
                  <text x="24" y="116" fill="var(--tl-text)" fontSize="10.5" fontFamily="monospace">   plan        TEXT</text>
                  <text x="24" y="136" fill="var(--tl-text-subtle)" fontSize="10.5" fontFamily="monospace">   created_at  TIMESTAMPTZ</text>

                  {/* orders table */}
                  <rect x="234" y="88" width="174" height="148" rx="10" fill="var(--tl-bg-elevated)" stroke="#10b981" strokeWidth="1.6" />
                  <path d="M 234 98 Q 234 88 244 88 L 398 88 Q 408 88 408 98 L 408 118 L 234 118 Z" fill="#10b981" />
                  <text x="246" y="107" fill="#ffffff" fontSize="11.5" fontWeight="700">orders</text>
                  <text x="246" y="138" fill="var(--tl-text)" fontSize="10.5" fontFamily="monospace">🔑 id          UUID PK</text>
                  <text x="246" y="158" fill="#6366f1" fontSize="10.5" fontFamily="monospace">🔗 user_id     UUID FK</text>
                  <text x="246" y="178" fill="var(--tl-text)" fontSize="10.5" fontFamily="monospace">   total_usd   NUMERIC</text>
                  <text x="246" y="198" fill="var(--tl-text)" fontSize="10.5" fontFamily="monospace">   status      TEXT</text>
                  <text x="246" y="218" fill="var(--tl-text-subtle)" fontSize="10.5" fontFamily="monospace">   paid_at     TIMESTAMPTZ</text>

                  {/* 1:N Relation */}
                  <path d="M 180 76 C 210 76, 204 156, 234 156" fill="none" stroke="#6366f1" strokeWidth="2" className="tl-flow-dash" />
                  <circle cx="184" cy="76" r="3" fill="#6366f1" />
                  <text x="193" y="108" fill="#6366f1" fontSize="10" fontWeight="700">1 : N</text>
                </svg>
              </div>

              {/* Live SQL Console + Results */}
              <div className="md:col-span-6 flex flex-col gap-3">
                <div className="rounded-xl border border-slate-700/60 bg-slate-950 p-3.5 text-left font-mono text-[11px] leading-relaxed text-slate-200 shadow-lg">
                  <div className="mb-2 flex items-center justify-between text-[10px] text-slate-400">
                    <span>PostgreSQL 16 · SQL Console</span>
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300 font-semibold">
                      ▶ Executed · 2.4ms
                    </span>
                  </div>
                  <div>
                    <span className="text-violet-400">SELECT</span> u.email, <span className="text-cyan-400">COUNT</span>(o.id) <span className="text-violet-400">AS</span> orders,
                  </div>
                  <div className="pl-4">
                    <span className="text-cyan-400">SUM</span>(o.total_usd) <span className="text-violet-400">AS</span> revenue
                  </div>
                  <div>
                    <span className="text-violet-400">FROM</span> users u <span className="text-violet-400">JOIN</span> orders o <span className="text-violet-400">ON</span> o.user_id = u.id
                  </div>
                  <div>
                    <span className="text-violet-400">GROUP BY</span> u.email <span className="text-violet-400">ORDER BY</span> revenue <span className="text-violet-400">DESC</span>;
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] overflow-hidden text-xs">
                  <div className="grid grid-cols-3 border-b border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-3 py-1.5 font-semibold text-[11px] text-[var(--tl-text-muted)]">
                    <span>email</span>
                    <span className="text-right">orders</span>
                    <span className="text-right">revenue</span>
                  </div>
                  {[
                    ['alice@acme.io', '14', '$2,480.00'],
                    ['backend@cloud.io', '9', '$1,620.00'],
                    ['ops@studio.dev', '6', '$940.00'],
                  ].map(([email, orders, rev]) => (
                    <div key={email} className="grid grid-cols-3 border-b last:border-b-0 border-[var(--tl-border)] px-3 py-1.5 font-mono text-[11px]">
                      <span className="truncate">{email}</span>
                      <span className="text-right text-[var(--tl-text-muted)]">{orders}</span>
                      <span className="text-right font-semibold text-emerald-600 dark:text-emerald-400">{rev}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: MERMAID & PLANTUML DIAGRAM-AS-CODE */}
          {activeTab === 'code' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
              <div className="md:col-span-5 rounded-xl border border-slate-700/60 bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-slate-200 shadow-lg">
                <div className="mb-2.5 flex items-center justify-between text-[10px] text-slate-400">
                  <span>sequence.mmd · Mermaid.js</span>
                  <span className="text-cyan-400">Auto-Sync</span>
                </div>
                <pre className="whitespace-pre-wrap text-[11px] leading-5">
                  <span className="text-cyan-400">sequenceDiagram</span>{'\n'}
                  {'  '}<span className="text-violet-400">actor</span> User{'\n'}
                  {'  '}<span className="text-violet-400">participant</span> API{'\n'}
                  {'  '}<span className="text-violet-400">participant</span> DB{'\n'}
                  {'  '}User-&gt;&gt;API: POST /auth/login{'\n'}
                  {'  '}API-&gt;&gt;DB: SELECT user BY email{'\n'}
                  {'  '}DB--&gt;&gt;API: UserRecord{'\n'}
                  {'  '}API--&gt;&gt;User: 200 OK (JWT)
                </pre>
              </div>

              <div className="md:col-span-7 flex items-center justify-center rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)]/90 p-4">
                <svg viewBox="0 0 460 250" className="w-full h-auto select-none">
                  <defs>
                    <marker id="seq-solid" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#3b82f6" />
                    </marker>
                    <marker id="seq-ret" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                      <path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="#10b981" strokeWidth="1.6" />
                    </marker>
                  </defs>

                  {[
                    { x: 75, label: 'User', color: '#8b5cf6' },
                    { x: 230, label: 'API Server', color: '#3b82f6' },
                    { x: 385, label: 'PostgreSQL', color: '#10b981' },
                  ].map((p) => (
                    <g key={p.label}>
                      <rect x={p.x - 48} y="14" width="96" height="34" rx="8" fill="var(--tl-bg-elevated)" stroke={p.color} strokeWidth="1.6" />
                      <text x={p.x} y="35" textAnchor="middle" fill="var(--tl-text)" fontSize="11.5" fontWeight="700">{p.label}</text>
                      <line x1={p.x} y1="48" x2={p.x} y2="236" stroke="var(--tl-border-strong)" strokeWidth="1.5" strokeDasharray="5 4" />
                    </g>
                  ))}

                  {/* Activation bars */}
                  <rect x="224" y="76" width="12" height="128" rx="3" fill="#dbeafe" stroke="#3b82f6" strokeWidth="1.2" />
                  <rect x="379" y="114" width="12" height="48" rx="3" fill="#d1fae5" stroke="#10b981" strokeWidth="1.2" />

                  {/* Messages */}
                  <line x1="75" y1="84" x2="220" y2="84" stroke="#3b82f6" strokeWidth="1.6" markerEnd="url(#seq-solid)" />
                  <text x="148" y="77" textAnchor="middle" fill="var(--tl-text)" fontSize="10" fontWeight="600">POST /auth/login</text>

                  <line x1="236" y1="120" x2="375" y2="120" stroke="#3b82f6" strokeWidth="1.6" markerEnd="url(#seq-solid)" />
                  <text x="306" y="113" textAnchor="middle" fill="var(--tl-text)" fontSize="10" fontWeight="600">SELECT user</text>

                  <line x1="379" y1="156" x2="240" y2="156" stroke="#10b981" strokeWidth="1.5" strokeDasharray="5 3" markerEnd="url(#seq-ret)" />
                  <text x="306" y="149" textAnchor="middle" fill="#059669" fontSize="10">UserRecord</text>

                  <line x1="224" y1="196" x2="79" y2="196" stroke="#10b981" strokeWidth="1.5" strokeDasharray="5 3" markerEnd="url(#seq-ret)" />
                  <text x="148" y="189" textAnchor="middle" fill="#059669" fontSize="10">200 OK (JWT)</text>
                </svg>
              </div>
            </div>
          )}
        </div>
      </DemoMediaFrame>
    </div>
  );
}
