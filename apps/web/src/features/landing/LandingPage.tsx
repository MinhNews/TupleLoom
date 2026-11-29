import type { SchemaModel } from '@tupleloom/shared';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Code2,
  Cpu,
  Database,
  GitBranch,
  HelpCircle,
  Layers,
  MessageSquare,
  Sparkles,
  Users,
  Workflow,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { Button } from '@/components/ui/Button';
import { SCHEMA_TEMPLATES } from '@/core/templates/templates';
import { MiniDiagramPreview } from '@/features/dashboard/MiniDiagramPreview';
import { MiniErdPreview } from '@/features/dashboard/MiniErdPreview';
import { DIAGRAM_TEMPLATES, type DiagramTemplateSpec } from '@/features/diagram/diagramTemplates';
import { useAuthStore } from '@/stores/useAuthStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useWorkspaceStore } from '@/stores/useWorkspaceStore';
import { HeroAnimatedBackdrop } from './HeroAnimatedBackdrop';
import { HeroShowcaseDemo, type ShowcaseTab } from './HeroShowcaseDemo';
import {
  AiDarkShowcaseDemo,
  BentoBridgeDemo,
  BentoSqlDemo,
  BentoUmlDemo,
  CollabMultiplayerDemo,
} from './LandingBentoDemos';
import { LANDING_COPY, type LandingLang } from './landingCopy';
import { LandingNavbar } from './LandingNavbar';

const CAPABILITY_BADGES = [
  'PostgreSQL',
  'SQLite',
  'DuckDB',
  'UML 2.5',
  'Mermaid.js',
  'PlantUML',
  'Gemini & OpenAI',
  'Real-time Sync',
];

function buildDiagramPreviewSchema(tpl: DiagramTemplateSpec, lang: LandingLang): SchemaModel {
  const pages = tpl.buildPages();
  return {
    id: tpl.id,
    name: lang === 'vi' ? tpl.nameVi : tpl.nameEn,
    projectType: 'diagram',
    engine: 'postgresql',
    tables: [],
    relations: [],
    groups: [],
    notes: [],
    diagram: {
      activePageId: pages[0]?.id ?? 'page_1',
      pages,
    },
    updatedAt: new Date().toISOString(),
  };
}

export function LandingPage() {
  const rawLang = useSettingsStore((s) => s.settings.general.language);
  const lang: LandingLang = rawLang === 'vi' ? 'vi' : 'en';
  const copy = LANDING_COPY[lang];
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const initialPath =
    typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') || '/' : '/';
  const initialTab: ShowcaseTab | undefined =
    initialPath === '/erd-sql'
      ? 'sql'
      : initialPath === '/mermaid-plantuml'
        ? 'code'
        : initialPath === '/uml-diagram'
          ? 'architecture'
          : undefined;

  useEffect(() => {
    if (initialPath === '/templates') {
      window.setTimeout(() => {
        document.getElementById('templates')?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    }
  }, [initialPath]);

  const user = useAuthStore((s) => s.user);
  const goToDashboard = useWorkspaceStore((s) => s.goToDashboard);
  const createDiagramProject = useWorkspaceStore((s) => s.createDiagramProject);
  const createFromTemplate = useWorkspaceStore((s) => s.createFromTemplate);
  const loadSchema = useSchemaStore((s) => s.loadSchema);

  // Build 4 Diagram Templates + 2 ERD Templates for the live gallery
  const diagramCards = useMemo(
    () =>
      DIAGRAM_TEMPLATES.slice(0, 4).map((tpl) => ({
        tpl,
        preview: buildDiagramPreviewSchema(tpl, lang),
      })),
    [lang],
  );

  const erdCards = useMemo(
    () =>
      SCHEMA_TEMPLATES.slice(0, 2).map((tpl) => ({
        tpl,
        preview: tpl.build('postgresql'),
      })),
    [],
  );

  const handleLaunchDiagramTemplate = (tpl: DiagramTemplateSpec) => {
    const project = createDiagramProject(
      lang === 'vi' ? tpl.nameVi : tpl.nameEn,
      tpl.buildPages(),
    );
    loadSchema(project.schema);
    useSchemaStore.temporal.getState().clear();
  };

  const handleLaunchErdTemplate = (templateId: string) => {
    const project = createFromTemplate(templateId, 'postgresql');
    loadSchema(project.schema);
    useSchemaStore.temporal.getState().clear();
  };

  const handleTrySample = () => {
    const sample = DIAGRAM_TEMPLATES[0];
    if (sample) {
      handleLaunchDiagramTemplate(sample);
    } else {
      goToDashboard();
    }
  };

  return (
    <div
      id="top"
      className="h-[100dvh] w-full overflow-y-auto overflow-x-hidden scroll-smooth bg-[var(--tl-bg-base)] text-[var(--tl-text)]"
    >
      <LandingNavbar lang={lang} />

      {/* =====================================================================
          SECTION 2: HERO + INTERACTIVE MULTI-TAB SHOWCASE (Eraser-inspired)
         ===================================================================== */}
      <section className="relative overflow-hidden border-b border-[var(--tl-border)] tl-hero-grid-animated pt-10 pb-14 sm:pt-20 sm:pb-24">
        <HeroAnimatedBackdrop />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          {/* Bold Editorial Headline */}
          <h1 className="mx-auto max-w-4xl text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-[-0.035em] leading-[1.12] sm:leading-[1.08] text-[var(--tl-text)]">
            <span className="block text-[var(--tl-text-muted)]">{copy.hero.titleLine1}</span>
            <span className="block mt-1">{copy.hero.titleLine2}</span>
          </h1>

          {/* Inline Colored Pill Badges (Eraser.io signature look) */}
          <p className="mx-auto mt-5 sm:mt-6 max-w-3xl text-sm sm:text-lg leading-relaxed text-[var(--tl-text-muted)]">
            <span className="tl-pill-blue inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs sm:text-sm font-semibold align-middle mx-0.5 my-0.5">
              <Workflow className="h-3.5 w-3.5" />
              {copy.hero.pill1}
            </span>
            {', '}
            <span className="tl-pill-emerald inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs sm:text-sm font-semibold align-middle mx-0.5 my-0.5">
              <Database className="h-3.5 w-3.5" />
              {copy.hero.pill2}
            </span>
            {', '}
            <span className="tl-pill-violet inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs sm:text-sm font-semibold align-middle mx-0.5 my-0.5">
              <Sparkles className="h-3.5 w-3.5" />
              {copy.hero.pill3}
            </span>
            {' & '}
            <span className="tl-pill-amber inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs sm:text-sm font-semibold align-middle mx-0.5 my-0.5">
              <Users className="h-3.5 w-3.5" />
              {copy.hero.pill4}
            </span>{' '}
            {copy.hero.subtitleSuffix}
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              variant="primary"
              size="md"
              onClick={goToDashboard}
              className="h-11 w-full sm:w-auto justify-center rounded-xl px-6 text-sm font-semibold shadow-md"
            >
              <span>{user ? copy.hero.ctaWorkspace : copy.hero.ctaPrimary}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>

            <Button
              variant="secondary"
              size="md"
              onClick={handleTrySample}
              className="h-11 w-full sm:w-auto justify-center rounded-xl px-5 text-sm font-semibold"
            >
              <Layers className="h-4 w-4 text-[var(--tl-accent-text)]" />
              <span>{copy.hero.ctaSecondary}</span>
            </Button>
          </div>

          {/* Interactive 4-Tab Hero Product Showcase */}
          <HeroShowcaseDemo lang={lang} initialTab={initialTab} />
        </div>
      </section>

      {/* =====================================================================
          SECTION 3: CAPABILITIES & STANDARDS STRIP
         ===================================================================== */}
      <section className="border-b border-[var(--tl-border)] bg-[var(--tl-bg-panel)]/70 py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-center text-xs font-semibold uppercase tracking-wider text-[var(--tl-text-subtle)] mb-5">
            {copy.capabilities.label}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            {CAPABILITY_BADGES.map((label) => (
              <span
                key={label}
                className="rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--tl-text-muted)] shadow-xs"
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 4: 3-COLUMN BENTO GRID (Eraser-inspired)
         ===================================================================== */}
      <section id="features" className="py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-3 py-1 text-xs font-semibold text-[var(--tl-accent-text)]">
              <Cpu className="h-3.5 w-3.5" />
              {copy.bento.eyebrow}
            </span>
            <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-[-0.03em]">
              {copy.bento.title}
            </h2>
            <p className="mt-3 text-base text-[var(--tl-text-muted)]">
              {copy.bento.subtitle}
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Card 1 */}
            <div className="flex flex-col justify-between rounded-2xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] p-6 shadow-sm hover:border-[var(--tl-border-strong)] transition-colors">
              <div className="mb-5">
                <h3 className="text-lg font-bold tracking-tight">{copy.bento.card1Title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--tl-text-muted)]">
                  {copy.bento.card1Desc}
                </p>
              </div>
              <BentoUmlDemo />
            </div>

            {/* Card 2 */}
            <div className="flex flex-col justify-between rounded-2xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] p-6 shadow-sm hover:border-[var(--tl-border-strong)] transition-colors">
              <div className="mb-5">
                <h3 className="text-lg font-bold tracking-tight">{copy.bento.card2Title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--tl-text-muted)]">
                  {copy.bento.card2Desc}
                </p>
              </div>
              <BentoSqlDemo />
            </div>

            {/* Card 3 */}
            <div className="flex flex-col justify-between rounded-2xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] p-6 shadow-sm hover:border-[var(--tl-border-strong)] transition-colors">
              <div className="mb-5">
                <h3 className="text-lg font-bold tracking-tight">{copy.bento.card3Title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--tl-text-muted)]">
                  {copy.bento.card3Desc}
                </p>
              </div>
              <BentoBridgeDemo />
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 5: THEME-HARMONIOUS AI SHOWCASE (Smooth transition in Light & Dark)
         ===================================================================== */}
      <section id="ai-studio" className="tl-ai-band py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-5">
              <span className="tl-pill-violet inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold">
                <Sparkles className="h-3.5 w-3.5" />
                {copy.aiSection.eyebrow}
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-tight text-[var(--tl-text)]">
                {copy.aiSection.title}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-[var(--tl-text-muted)]">
                {copy.aiSection.desc}
              </p>

              <ul className="space-y-3 pt-1 text-sm text-[var(--tl-text)]">
                {[copy.aiSection.bullet1, copy.aiSection.bullet2, copy.aiSection.bullet3].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => {
                    const project = createDiagramProject(lang === 'vi' ? 'Sơ đồ AI mới' : 'New AI Diagram');
                    loadSchema(project.schema);
                    useSchemaStore.temporal.getState().clear();
                  }}
                  className="h-11 rounded-xl px-5 font-semibold"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{copy.aiSection.cta}</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <AiDarkShowcaseDemo lang={lang} />
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 6: REAL-TIME COLLABORATION & VERSIONING (Lucidchart-inspired)
         ===================================================================== */}
      <section id="collaboration" className="py-20 sm:py-24 border-b border-[var(--tl-border)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 order-2 lg:order-1">
              <CollabMultiplayerDemo lang={lang} />
            </div>

            <div className="lg:col-span-5 order-1 lg:order-2 space-y-5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-3 py-1 text-xs font-semibold text-[var(--tl-accent-text)]">
                <Users className="h-3.5 w-3.5" />
                {copy.collabSection.eyebrow}
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-tight">
                {copy.collabSection.title}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-[var(--tl-text-muted)]">
                {copy.collabSection.desc}
              </p>

              <div className="space-y-4 pt-2">
                {[
                  {
                    icon: Users,
                    color: 'text-orange-500 bg-orange-500/10',
                    title: copy.collabSection.bullet1Title,
                    desc: copy.collabSection.bullet1Desc,
                  },
                  {
                    icon: MessageSquare,
                    color: 'text-violet-500 bg-violet-500/10',
                    title: copy.collabSection.bullet2Title,
                    desc: copy.collabSection.bullet2Desc,
                  },
                  {
                    icon: GitBranch,
                    color: 'text-emerald-500 bg-emerald-500/10',
                    title: copy.collabSection.bullet3Title,
                    desc: copy.collabSection.bullet3Desc,
                  },
                ].map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <div key={feat.title} className="flex items-start gap-3">
                      <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${feat.color}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold">{feat.title}</h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-[var(--tl-text-muted)]">
                          {feat.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 7: LIVE INTERACTIVE TEMPLATE GALLERY
         ===================================================================== */}
      <section id="templates" className="py-20 sm:py-24 bg-[var(--tl-bg-panel)]/45 border-b border-[var(--tl-border)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] px-3 py-1 text-xs font-semibold text-[var(--tl-accent-text)]">
                <Code2 className="h-3.5 w-3.5" />
                {copy.templates.eyebrow}
              </span>
              <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-[-0.03em]">
                {copy.templates.title}
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[var(--tl-text-muted)]">
                {copy.templates.subtitle}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={goToDashboard} className="self-start sm:self-auto">
              <span>{copy.templates.viewAll}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {diagramCards.map(({ tpl, preview }) => (
              <div
                key={tpl.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] shadow-sm hover:border-[var(--tl-accent)]/60 hover:shadow-md transition-all"
              >
                <div className="h-44 w-full border-b border-[var(--tl-border)] bg-[var(--tl-bg-canvas)] tl-canvas-dots p-2 overflow-hidden">
                  <MiniDiagramPreview schema={preview} />
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-violet-500/12 px-2 py-0.5 text-[10px] font-semibold text-violet-600 dark:text-violet-300">
                        {tpl.badge}
                      </span>
                      <span className="text-[11px] text-[var(--tl-text-subtle)]">Diagram Studio</span>
                    </div>
                    <h3 className="mt-2 text-sm font-bold">
                      {lang === 'vi' ? tpl.nameVi : tpl.nameEn}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--tl-text-muted)] line-clamp-2">
                      {lang === 'vi' ? tpl.descVi : tpl.descEn}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={() => handleLaunchDiagramTemplate(tpl)}
                    className="mt-4 w-full justify-center font-semibold"
                  >
                    <span>{copy.templates.useBtn}</span>
                    <ArrowRight className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}

            {erdCards.map(({ tpl, preview }) => (
              <div
                key={tpl.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] shadow-sm hover:border-[var(--tl-accent)]/60 hover:shadow-md transition-all"
              >
                <div className="h-44 w-full border-b border-[var(--tl-border)] bg-[var(--tl-bg-canvas)] tl-canvas-dots p-2 overflow-hidden">
                  <MiniErdPreview schema={preview} />
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">
                        PostgreSQL ERD
                      </span>
                      <span className="text-[11px] text-[var(--tl-text-subtle)]">
                        {preview.tables.length} tables
                      </span>
                    </div>
                    <h3 className="mt-2 text-sm font-bold">
                      {lang === 'vi' ? tpl.nameVi : tpl.nameEn}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--tl-text-muted)] line-clamp-2">
                      {lang === 'vi' ? tpl.descVi : tpl.descEn}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={() => handleLaunchErdTemplate(tpl.id)}
                    className="mt-4 w-full justify-center font-semibold"
                  >
                    <span>{copy.templates.useBtn}</span>
                    <ArrowRight className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 8: FAQ ACCORDION (Matches FAQPage JSON-LD for Google Rich Snippets)
         ===================================================================== */}
      <section id="faq" className="py-16 sm:py-20 border-b border-[var(--tl-border)]">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] px-3 py-1 text-xs font-semibold text-[var(--tl-accent-text)]">
              <HelpCircle className="h-3.5 w-3.5" />
              {copy.faq.eyebrow}
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-[-0.03em]">
              {copy.faq.title}
            </h2>
          </div>

          <div className="space-y-2.5">
            {copy.faq.items.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] overflow-hidden transition-colors hover:border-[var(--tl-border-strong)]"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[var(--tl-text)] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[var(--tl-text-muted)] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm leading-relaxed text-[var(--tl-text-muted)]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 9: FINAL CTA BANNER & CLEAN FOOTER
         ===================================================================== */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="tl-cta-banner relative overflow-hidden rounded-3xl px-6 py-14 sm:px-12 text-center shadow-xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-64 w-96 rounded-full bg-violet-500/20 blur-3xl"
            />
            <h2 className="relative text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[var(--tl-text)]">
              {copy.finalCta.title}
            </h2>
            <p className="relative mx-auto mt-3 max-w-xl text-sm sm:text-base text-[var(--tl-text-muted)]">
              {copy.finalCta.subtitle}
            </p>
            <div className="relative mt-8 flex items-center justify-center">
              <Button
                variant="primary"
                size="md"
                onClick={goToDashboard}
                className="h-11 rounded-xl px-7 text-sm font-semibold shadow-lg"
              >
                <span>{copy.finalCta.primary}</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--tl-border)] bg-[var(--tl-bg-panel)]/60 py-8 sm:py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--tl-text-muted)] text-center sm:text-left">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={22} />
            <span className="font-bold text-[var(--tl-text)]">TupleLoom</span>
            <span className="hidden md:inline text-[var(--tl-text-subtle)]">· {copy.footer.tagline}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <a href="/uml-diagram" className="hover:text-[var(--tl-text)] transition-colors">
              UML 2.5
            </a>
            <a href="/erd-sql" className="hover:text-[var(--tl-text)] transition-colors">
              ERD &amp; SQL
            </a>
            <a href="/mermaid-plantuml" className="hover:text-[var(--tl-text)] transition-colors">
              Mermaid / PlantUML
            </a>
            <a href="/templates" className="hover:text-[var(--tl-text)] transition-colors">
              {copy.nav.templates}
            </a>
            <a
              href="/app"
              onClick={(e) => {
                e.preventDefault();
                goToDashboard();
              }}
              className="hover:text-[var(--tl-text)] transition-colors font-medium text-[var(--tl-accent-text)]"
            >
              /app
            </a>
            <span className="text-[var(--tl-text-subtle)]">{copy.footer.rights}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
