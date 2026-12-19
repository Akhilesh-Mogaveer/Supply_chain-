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
    <div className="relative min-h-screen overflow-x-clip bg-abyss text-slate-100">
      {/* Subtle Desktop Cursor Effects (disabled on touch & reduced motion) */}
      <CursorEffectsOverlay />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-seam bg-abyss/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <a
            href="#hero-landing"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("hero-landing");
            }}
            className="flex items-center gap-3 focus-visible:outline-cyan-400"
          >
            <BrandLogo variant="full" size="md" subtitle="Supply Chain Intelligence" />
          </a>

          {/* Primary Smooth Scroll Links */}
          <nav
            aria-label="Landing Navigation"
            className="hidden items-center gap-7 text-xs font-medium lg:flex"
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
                    isActive ? "text-white" : "text-slate-400 hover:text-cyan-300"
                  }`}
                >
                  {item.label}
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-1 h-0.5 rounded bg-cyan-400"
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-seam-strong bg-basalt text-slate-200"
            >
              {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen ? (
          <div className="border-t border-cyan-400/15 bg-[#050E1E] px-5 py-3 lg:hidden">
            <nav aria-label="Mobile Navigation" className="flex flex-col gap-2 text-xs font-medium">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(item.id);
                  }}
                  className="rounded-md px-2.5 py-2 text-slate-200 hover:bg-cyan-400/10"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </div>
        ) : null}
      </header>

      {/* Hero Section (~100vh on desktop with Harbour Backdrop + Large Rotating 3D Earth) */}
      <section
        id="hero-landing"
        onPointerMove={handleHeroPointerMove}
        onPointerLeave={handleHeroPointerLeave}
        className="relative isolate flex items-center overflow-hidden lg:min-h-[calc(100vh-66px)]"
      >
        {/* Harbour Background Image */}
        <img
          src="/images/background_landing.png"
          alt="Container ship, harbour cranes, and night port terminal reflections"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_72%] opacity-90"
        />

        {/* Dark Navy Readability Overlays */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(92deg, rgba(4,11,22,0.92) 0%, rgba(4,11,22,0.72) 44%, rgba(4,11,22,0.34) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(4,11,22,0.48) 0%, rgba(4,11,22,0.08) 52%, rgba(4,11,22,0.95) 100%)",
          }}
        />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-5 py-14 sm:px-8 lg:py-12">
          <div className="grid items-center gap-10 lg:grid-cols-[0.94fr_1.06fr] lg:gap-10">
            {/* Left Side: Left-Aligned Dominant Hero Copy & Cinematic Staggered Reveal */}
            <div className="max-w-2xl text-left">
              <h1 className="text-5xl font-bold leading-[1.06] tracking-tight text-white sm:text-6xl lg:text-7xl xl:text-[5rem]">
                <span
                  className="hero-clip-word"
                  style={{ animationDelay: "40ms" }}
                >
                  Supply
                </span>
                <span
                  className="hero-clip-word text-cyan-400"
                  style={{ animationDelay: "360ms" }}
                >
                  Sight
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-[1.7] text-slate-300 sm:text-lg">
                <span className="block overflow-hidden">
                  <span
                    className="hero-line-rise block"
                    style={{ animationDelay: "720ms" }}
                  >
                    Analyze supply-chain dependencies,{" "}
                  </span>
                </span>
                <span className="block overflow-hidden">
                  <span
                    className="hero-line-rise block"
                    style={{ animationDelay: "920ms" }}
                  >
                    identify critical network vulnerabilities, and{" "}
                  </span>
                </span>
                <span className="block overflow-hidden">
                  <span
                    className="hero-line-rise block"
                    style={{ animationDelay: "1120ms" }}
                  >
                    simulate how disruptions propagate across connected companies.
                  </span>
                </span>
              </p>

              <div
                className="hero-cta-rise mt-9 flex items-center"
                style={{ animationDelay: "1340ms" }}
              >
                <MagneticButton
                  type="button"
                  data-action="enter-console"
                  onClick={() => onEnterConsole("executive")}
                  className="group inline-flex h-12 items-center gap-2.5 rounded-md border-2 border-cyan-300 bg-cyan-400 px-6 text-base font-bold text-slate-950 shadow-[4px_4px_0px_0px_#0E7490] transition-[transform,background-color,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:bg-cyan-300 hover:shadow-[6px_6px_0px_0px_#0E7490] active:translate-y-0.5 active:shadow-[2px_2px_0px_0px_#0E7490]"
                >
                  <span>Explore the Platform</span>
                  <ArrowRight
                    size={17}
                    strokeWidth={2.2}
                    aria-hidden="true"
                    className="transition-transform duration-200 ease-out group-hover:translate-x-1.5"
                  />
                </MagneticButton>
              </div>
            </div>

            {/* Right Side: Expanded Interactive Three.js Rotating 3D Earth */}
            <LandingGlobeStage pointerOffset={pointerOffset} />
          </div>
        </div>
      </section>

      {/* Section A — How SupplySight Models Disruption Propagation (#methodology) */}
      <MethodologySection onEnterConsole={onEnterConsole} />

      {/* Section B — Integrated Intelligence Modules (#insights) */}
      <section
        id="insights"
        className="border-t-2 border-[#1A2B45] bg-abyss py-16 text-slate-100 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div
            ref={modulesHeaderReveal.ref}
            className={`scroll-reveal flex flex-wrap items-end justify-between gap-6 ${
              modulesHeaderReveal.isVisible ? "is-visible" : ""
            }`}
          >
            <div>
              <span className="inline-block rounded border-2 border-[#314768] bg-[#0D1729] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-300 shadow-[3px_3px_0px_0px_#0E7490]">
                SUPPLYSIGHT PLATFORM
              </span>
              <h2 className="mt-3.5 text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl">
                Integrated{" "}
                <span className="inline-block bg-[#0E7490]/45 px-2 py-0.5 text-cyan-100 shadow-[3px_3px_0px_0px_#0891B2]">
                  Intelligence Modules
                </span>
              </h2>
              <p className="mt-3 text-sm text-slate-300">
                Direct connection to FastAPI{" "}
                <code className="mx-1 inline-block rounded border-2 border-[#314768] bg-[#0D1729] px-2 py-0.5 font-mono text-xs font-bold text-cyan-300 shadow-[2px_2px_0px_0px_#0E7490]">
                  /api/v1
                </code>{" "}
                endpoints
              </p>
            </div>

            <button
              type="button"
              onClick={() => onEnterConsole("executive")}
              className="group inline-flex items-center gap-2 rounded-md border-2 border-cyan-300 bg-cyan-400 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-[4px_4px_0px_0px_#0E7490] transition-[transform,background-color,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:bg-cyan-300 hover:shadow-[6px_6px_0px_0px_#0E7490] active:translate-y-0.5 active:shadow-[2px_2px_0px_0px_#0E7490]"
            >
              <span>Launch Full Console</span>
              <ArrowRight
                size={16}
                strokeWidth={2.2}
                aria-hidden="true"
                className="transition-transform duration-200 ease-out group-hover:translate-x-1.5"
              />
            </button>
          </div>

          <div
            ref={modulesGridReveal.ref}
            className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            {MODULE_DIRECTORY.map((mod, idx) => (
              <div
                key={mod.tab}
                className={`module-card-reveal h-full ${
                  modulesGridReveal.isVisible ? "is-visible" : ""
                }`}
                style={{
                  transitionDelay: modulesGridReveal.isVisible
                    ? `${idx * 120 + 140}ms`
                    : "0ms",
                }}
              >
                <article className="group/card flex h-full flex-col justify-between rounded-md border-2 border-[#314768] bg-[#0D1729] p-5 shadow-[5px_5px_0px_0px_#0E7490] transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-1.5 hover:border-cyan-300 hover:shadow-[7px_7px_0px_0px_#0891B2]">
                  <div>
                    <h3 className="text-base font-bold leading-snug text-white">
                      {mod.name}
                    </h3>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                      {mod.description}
                    </p>
                  </div>
                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => onEnterConsole(mod.tab)}
                      aria-label={`Open workspace: ${mod.name}`}
                      className="group/btn inline-flex items-center gap-1.5 rounded border-2 border-cyan-400/80 bg-[#0B2236] px-3.5 py-1.5 text-xs font-bold text-cyan-200 shadow-[3px_3px_0px_0px_#0E7490] transition-[transform,border-color,background-color,color,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:border-cyan-300 hover:bg-cyan-400 hover:text-slate-950 hover:shadow-[4px_4px_0px_0px_#0E7490] active:translate-y-0.5 active:shadow-[1px_1px_0px_0px_#0E7490]"
                    >
                      <span>Open workspace</span>
                      <ArrowRight
                        size={13}
                        strokeWidth={2.2}
                        aria-hidden="true"
                        className="transition-transform duration-200 ease-out group-hover/card:translate-x-1 group-hover/btn:translate-x-1.5"
                      />
                    </button>
                  </div>
                </article>
              </div>
            ))}
          </div>

          {/* Structural Scope Boundary Full-Width Neo-Brutalist Strip */}
          <aside
            ref={scopeReveal.ref}
            id="scope-boundary"
            aria-label="Structural scope boundary"
            className={`scroll-reveal mt-9 rounded-md border-2 border-[#314768] bg-[#0B2236] px-5 py-4 text-xs leading-relaxed text-slate-200 shadow-[5px_5px_0px_0px_#0E7490] sm:text-sm ${
              scopeReveal.isVisible ? "is-visible" : ""
            }`}
          >
            <strong className="font-bold text-white">Structural scope boundary:</strong>{" "}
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
        className="border-t-2 border-[#1A2B45] bg-abyss py-8 text-xs text-slate-400"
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
            className="inline-flex items-center gap-1.5 rounded border-2 border-[#314768] bg-[#0D1729] px-3.5 py-2 font-bold text-slate-100 shadow-[3px_3px_0px_0px_#0E7490] transition-[transform,border-color,color,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-cyan-400 hover:text-cyan-300 hover:shadow-[4px_4px_0px_0px_#0E7490] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0px_0px_#0E7490]"
          >
            <span>Open Console</span>
            <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>
  );
}
