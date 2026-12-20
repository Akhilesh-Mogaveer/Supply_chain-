import { useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import type { ConsoleTab, HealthData, NetworkSummaryData } from "../../types/sccs";
import { BrandLogo } from "../common/BrandLogo";
import {
  CursorEffectsOverlay,
  MagneticButton,
} from "../landing/CursorEffects";
import { useMotionCapabilities } from "../landing/useMotionCapabilities";
import { useScrollReveal } from "../landing/useScrollReveal";
import { LandingGlobeStage } from "../landing/LandingGlobeStage";
import { MethodologySection } from "../landing/MethodologySection";

interface LandingPageProps {
  health: HealthData | null;
  summary: NetworkSummaryData | null;
  loading?: boolean;
  error?: boolean;
  onRetryStats?: () => void;
  onEnterConsole: (tab?: ConsoleTab) => void;
}

const NAV_LINKS = [
  { id: "hero-landing", label: "Home" },
  { id: "insights", label: "Features" },
  { id: "scope-boundary", label: "Insights" },
  { id: "methodology", label: "Methodology" },
  { id: "about", label: "About" },
] as const;

const MODULE_SURFACE_CLASSES = [
  "",
  "nb-surface-alt",
  "nb-surface-accent-soft",
] as const;

const MODULE_STAGGER_CLASSES = [
  "nb-stagger-1",
  "nb-stagger-2",
  "nb-stagger-3",
  "nb-stagger-4",
  "nb-stagger-5",
  "nb-stagger-6",
  "nb-stagger-7",
] as const;

const MODULE_DIRECTORY: Array<{
  tab: ConsoleTab;
  name: string;
  description: string;
}> = [
  {
    tab: "executive",
    name: "Executive Intelligence Dashboard",
    description:
      "Master graph baseline KPIs, top critical suppliers, risk scatter landscape, and compound disruption overview.",
  },
  {
    tab: "network",
    name: "Supply Chain Network Explorer",
    description:
      "Interactive HTML5 Canvas directed graph with pan/zoom, sector filtering, search highlight, and adjacency index.",
  },
  {
    tab: "simulator",
    name: "Disruption Simulation Workbench",
    description:
      "Run live single-supplier BFS or simultaneous multi-supplier disruption scenarios with cascade overlay.",
  },
  {
    tab: "risk",
    name: "Risk Intelligence Center",
    description:
      "Explore Phase 5 criticality rankings, weighted component contributions, and structural vulnerability scores.",
  },
  {
    tab: "scenarios",
    name: "Scenario Intelligence",
    description:
      "Compare Phase 5 curated scenarios side-by-side: unique exposure vs. individual sum, overlap, and resilience.",
  },
  {
    tab: "resilience",
    name: "Structural Resilience Analysis",
    description:
      "Evaluate Phase 3 tier-by-tier supplier redundancy across Amazon, Microsoft, Nvidia, Intel, or any firm.",
  },
  {
    tab: "company",
    name: "Company Intelligence Inspector",
    description:
      "Inspect any company's upstream suppliers, downstream customers, betweenness centrality, and risk profile.",
  },
];

export function LandingPage({ onEnterConsole }: LandingPageProps) {
  const { reducedMotion, isTouchDevice } = useMotionCapabilities();
  const [activeSection, setActiveSection] = useState<string>("hero-landing");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pointerOffset, setPointerOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const modulesHeaderReveal = useScrollReveal<HTMLDivElement>(0.15);
  const modulesGridReveal = useScrollReveal<HTMLDivElement>(0.1);
  const scopeReveal = useScrollReveal<HTMLElement>(0.15);

  const scrollToSection = (sectionId: string) => {
    setActiveSection(sectionId);
    setMobileMenuOpen(false);
    if (typeof document === "undefined") return;
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    }
  };

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reducedMotion || isTouchDevice || e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setPointerOffset({
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    });
  };

  const handleHeroPointerLeave = () => {
    setPointerOffset({ x: 0, y: 0 });
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[var(--paper)] text-[var(--ink)]">
      <CursorEffectsOverlay />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b-2 border-[var(--ink)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <a
            href="#hero-landing"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("hero-landing");
            }}
            className="flex items-center gap-3"
          >
            <BrandLogo variant="full" size="md" subtitle="Supply Chain Intelligence" />
          </a>

          {/* Primary Smooth Scroll Links */}
          <nav
            aria-label="Landing Navigation"
            className="hidden items-center gap-7 text-xs font-bold lg:flex"
          >
            {NAV_LINKS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(item.id);
                  }}
                  className={`relative py-1 transition-colors duration-150 ${
                    isActive
                      ? "text-[var(--ink)]"
                      : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
                  }`}
                >
                  {item.label}
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-1 h-[3px] bg-[var(--accent)]"
                    />
                  ) : null}
                </a>
              );
            })}
          </nav>

          {/* Mobile Drawer Toggle (<lg) */}
          <div className="flex items-center lg:hidden">
            <button
              type="button"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="nb-button nb-button-secondary inline-flex h-9 w-9 items-center justify-center"
            >
              {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen ? (
          <div className="border-t-2 border-[var(--ink)] bg-[var(--paper)] px-5 py-3 lg:hidden">
            <nav aria-label="Mobile Navigation" className="flex flex-col gap-2 text-xs font-bold">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(item.id);
                  }}
                  className="rounded-[6px] border-2 border-transparent px-2.5 py-2 text-[var(--ink)] hover:border-[var(--ink)] hover:bg-[var(--accent)]"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </div>
        ) : null}
      </header>

      {/* Hero Section (Paper + 32px ink/8% grid + Neo-Brutalist 3D Earth frame) */}
      <section
        id="hero-landing"
        onPointerMove={handleHeroPointerMove}
        onPointerLeave={handleHeroPointerLeave}
        className="nb-hero-grid relative flex items-center lg:min-h-[calc(100vh-66px)]"
      >
        <div className="relative z-10 mx-auto w-full max-w-7xl px-5 py-14 sm:px-8 lg:py-12">
          <div className="grid items-center gap-10 lg:grid-cols-[0.94fr_1.06fr] lg:gap-10">
            {/* Left Side: Left-Aligned Dominant Hero Copy & Translate+Fade Entrance */}
            <div className="max-w-2xl text-left">
              <h1 className="nb-hero-headline text-[var(--ink)]">
                <span className="hero-clip-word nb-stagger-1">Supply</span>
                <span className="hero-clip-word nb-stagger-2 inline-block border-b-[3px] border-[var(--ink)] bg-[var(--accent)] px-2 pb-1 text-[var(--ink)]">
                  Sight
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-base font-medium leading-[1.7] text-[var(--ink-soft)] sm:text-lg">
                <span className="hero-line-rise nb-stagger-3">
                  Analyze supply-chain dependencies,{" "}
                </span>
                <span className="hero-line-rise nb-stagger-4">
                  identify critical network vulnerabilities, and{" "}
                </span>
                <span className="hero-line-rise nb-stagger-5">
                  simulate how disruptions propagate across connected companies.
                </span>
              </p>

              <div className="hero-cta-rise nb-stagger-6 mt-9 flex flex-wrap items-center gap-4">
                <MagneticButton
                  type="button"
                  data-action="enter-console"
                  onClick={() => onEnterConsole("executive")}
                  className="nb-button group inline-flex h-12 items-center gap-2.5 px-6 text-base"
                >
                  <span>Explore the Platform</span>
                  <ArrowRight
                    size={17}
                    strokeWidth={2.4}
                    aria-hidden="true"
                    className="transition-transform duration-150 ease-out group-hover:translate-x-1"
                  />
                </MagneticButton>

                <button
                  type="button"
                  onClick={() => scrollToSection("methodology")}
                  className="nb-button nb-button-secondary inline-flex h-12 items-center gap-2 px-5 text-sm"
                >
                  <span>How It Works</span>
                </button>
              </div>
            </div>

            {/* Right Side: Interactive Three.js Rotating 3D Earth in Neo-Brutalist Frame */}
            <LandingGlobeStage pointerOffset={pointerOffset} />
          </div>
        </div>
      </section>

      {/* Section A — How SupplySight Models Disruption Propagation (#methodology) */}
      <MethodologySection onEnterConsole={onEnterConsole} />

      {/* Section B — Integrated Intelligence Modules (#insights) */}
      <section
        id="insights"
        className="border-t-2 border-[var(--ink)] bg-[var(--paper)] py-16 text-[var(--ink)] sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div
            ref={modulesHeaderReveal.ref}
            className={`scroll-reveal flex flex-wrap items-end justify-between gap-6 ${
              modulesHeaderReveal.isVisible ? "is-visible" : ""
            }`}
          >
            <div>
              <span className="inline-block rounded-[4px] border-2 border-[var(--ink)] bg-[var(--accent)] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink)] shadow-[var(--shadow-sm)]">
                SUPPLYSIGHT PLATFORM
              </span>
              <h2 className="font-display mt-3.5 text-3xl font-bold leading-tight tracking-tight text-[var(--ink)] sm:text-4xl">
                Integrated{" "}
                <span className="inline-block border-b-[3px] border-[var(--ink)] bg-[var(--accent)] px-2 py-0.5 text-[var(--ink)]">
                  Intelligence Modules
                </span>
              </h2>
              <p className="mt-3 text-sm font-medium text-[var(--ink-soft)]">
                Direct connection to FastAPI{" "}
                <code className="mx-1 inline-block rounded-[4px] border-2 border-[var(--ink)] bg-[var(--surface)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--ink)] shadow-[var(--shadow-sm)]">
                  /api/v1
                </code>{" "}
                endpoints
              </p>
            </div>

            <button
              type="button"
              onClick={() => onEnterConsole("executive")}
              className="nb-button group inline-flex items-center gap-2 px-5 py-2.5 text-sm"
            >
              <span>Launch Full Console</span>
              <ArrowRight
                size={16}
                strokeWidth={2.4}
                aria-hidden="true"
                className="transition-transform duration-150 ease-out group-hover:translate-x-1"
              />
            </button>
          </div>

          <div
            ref={modulesGridReveal.ref}
            className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            {MODULE_DIRECTORY.map((mod, idx) => {
              const surfaceClass =
                MODULE_SURFACE_CLASSES[idx % MODULE_SURFACE_CLASSES.length];
              const staggerClass = MODULE_STAGGER_CLASSES[idx] ?? "";
              return (
                <div
                  key={mod.tab}
                  className={`module-card-reveal h-full ${
                    modulesGridReveal.isVisible ? `is-visible ${staggerClass}` : ""
                  }`}
                >
                  <article
                    className={`nb-panel ${surfaceClass} group/card flex h-full flex-col justify-between p-5 transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lg)]`}
                  >
                    <div>
                      <span className="inline-block rounded-[4px] border-2 border-[var(--ink)] bg-[var(--accent)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--ink)]">
                        0{idx + 1}
                      </span>
                      <h3 className="font-display mt-3 text-base font-bold leading-snug text-[var(--ink)]">
                        {mod.name}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-[var(--ink-soft)]">
                        {mod.description}
                      </p>
                    </div>
                    <div className="mt-5">
                      <button
                        type="button"
                        onClick={() => onEnterConsole(mod.tab)}
                        aria-label={`Open workspace: ${mod.name}`}
                        className="nb-button nb-button-secondary group/btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs hover:bg-[var(--accent)]"
                      >
                        <span>Open workspace</span>
                        <ArrowRight
                          size={13}
                          strokeWidth={2.4}
                          aria-hidden="true"
                          className="transition-transform duration-150 ease-out group-hover/card:translate-x-0.5 group-hover/btn:translate-x-1"
                        />
                      </button>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>

          {/* Structural Scope Boundary Full-Width Neo-Brutalist Strip */}
          <aside
            ref={scopeReveal.ref}
            id="scope-boundary"
            aria-label="Structural scope boundary"
            className={`scroll-reveal nb-panel-alt mt-9 border-l-[6px] border-l-[var(--risk-high)] px-5 py-4 text-xs leading-relaxed text-[var(--ink-soft)] sm:text-sm ${
              scopeReveal.isVisible ? "is-visible" : ""
            }`}
          >
            <strong className="font-bold text-[var(--ink)]">Structural scope boundary:</strong>{" "}
            SupplySight models real-world binary recorded supplier-to-customer links only (no transaction
            volumes, capacities, inventory buffers, or failure probabilities). Metrics reflect
            topological exposure and structural interdependency — not financial or operational
            outcomes.
          </aside>
        </div>
      </section>

      {/* Clean SupplySight Footer (#about) */}
      <footer
        id="about"
        className="border-t-2 border-[var(--ink)] bg-[var(--surface)] py-8 text-xs text-[var(--ink-soft)]"
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex flex-wrap items-center gap-4">
            <BrandLogo variant="full" size="sm" />
            <span>
              Supply-chain dependency, structural criticality &amp; cascade propagation analysis.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onEnterConsole("executive")}
            className="nb-button nb-button-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs hover:bg-[var(--accent)]"
          >
            <span>Open Console</span>
            <ArrowRight size={14} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>
  );
}
