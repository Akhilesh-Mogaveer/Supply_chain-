import { useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  Boxes,
  Factory,
  Layers,
  Menu,
  Network,
  Play,
  RefreshCw,
  Scale,
  Share2,
  X,
  Zap,
} from "lucide-react";
import type { ConsoleTab, HealthData, NetworkSummaryData } from "../../types/sccs";
import { StatusBadge } from "../common/StatusBadge";
import {
  CursorEffectsOverlay,
  MagneticButton,
} from "../landing/CursorEffects";
import { useMotionCapabilities } from "../landing/useMotionCapabilities";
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

const GITHUB_REPO_URL = "https://github.com/Akhilesh-Mogaveer/Supply_chain-";

const NAV_LINKS = [
  { id: "hero-landing", label: "Home" },
  { id: "features", label: "Features" },
  { id: "insights", label: "Insights" },
  { id: "methodology", label: "Methodology" },
  { id: "about", label: "About" },
] as const;

const CAPABILITY_BLOCKS: Array<{
  title: string;
  description: string;
  tab: ConsoleTab;
  icon: typeof Network;
}> = [
  {
    title: "Network Analysis",
    description: "Map and analyze complex supply-chain structures.",
    tab: "network",
    icon: Share2,
  },
  {
    title: "Cascade Simulation",
    description: "Simulate disruptions and trace downstream effects.",
    tab: "simulator",
    icon: Zap,
  },
  {
    title: "Criticality Assessment",
    description: "Identify critical companies and structural chokepoints.",
    tab: "risk",
    icon: Layers,
  },
  {
    title: "Combined Intelligence",
    description: "Compare structural and operational exposures.",
    tab: "comb_overview",
    icon: BarChart3,
  },
];

const ENGINE_PILLARS: Array<{
  name: string;
  tag: string;
  summary: string;
  tab: ConsoleTab;
  cta: string;
  icon: typeof Network;
}> = [
  {
    name: "Structural Intelligence",
    tag: "250 companies · 445 directed links",
    summary:
      "Phases 1–6 topological centrality, single & multi-source BFS cascades, Tier-by-tier redundancy, and weight sensitivity validation.",
    tab: "executive",
    cta: "Open Structural Console",
    icon: Network,
  },
  {
    name: "Operational Intelligence",
    tag: "4 industries · 30 pilot companies",
    summary:
      "Product-aware component dependencies, SEC EDGAR & GLEIF provenance, facility readiness, and segregated scenario stress testing.",
    tab: "op_overview",
    cta: "Open Operational Workbench",
    icon: Factory,
  },
  {
    name: "Combined Intelligence",
    tag: "265 reconciled entities · 15 matched",
    summary:
      "Side-by-side structural vs. operational exposure comparison and component alternative scarcity without inventing composite scores.",
    tab: "comb_overview",
    cta: "Open Combined Explorer",
    icon: Scale,
  },
];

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
    tab: "validation",
    name: "Model Validation & Stability",
    description:
      "Audit Phase 6 Spearman rank correlations across 6 weight schemes, category flips, and 10 synthetic topologies.",
  },
  {
    tab: "company",
    name: "Company Intelligence Inspector",
    description:
      "Inspect any company's upstream suppliers, downstream customers, betweenness centrality, and risk profile.",
  },
];

export function LandingPage({
  health,
  summary,
  loading = false,
  error = false,
  onRetryStats,
  onEnterConsole,
}: LandingPageProps) {
  const { reducedMotion, isTouchDevice } = useMotionCapabilities();
  const [activeSection, setActiveSection] = useState<string>("hero-landing");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pointerOffset, setPointerOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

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

  const totalCompanies = summary?.total_nodes ?? health?.master_graph_nodes;
  const totalLinks = summary?.total_edges ?? health?.master_graph_edges;
  const totalComponents = summary?.number_of_weakly_connected_components;
  const networkDensity =
    summary?.network_density !== undefined ? summary.network_density.toFixed(6) : undefined;
  const largestComponent = summary?.size_of_largest_weakly_connected_component;

  const statItems = [
    {
      label: "Companies",
      value: totalCompanies,
      icon: Boxes,
    },
    {
      label: "Supply Links",
      value: totalLinks,
      icon: Share2,
    },
    {
      label: "Weakly Connected Components",
      value: totalComponents,
      icon: Layers,
    },
    {
      label: "Network Density",
      value: networkDensity,
      icon: Activity,
    },
    {
      label: "Largest Component",
      value: largestComponent,
      icon: BarChart3,
    },
  ];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#06111F] text-slate-100">
      {/* Subtle Desktop Cyan Cursor Effects (disabled on touch & reduced motion) */}
      <CursorEffectsOverlay />

      {/* Top Glass Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-sky-400/12 bg-[#040B16]/82 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <a
            href="#hero-landing"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("hero-landing");
            }}
            className="flex items-center gap-3 focus-visible:outline-sky-400"
          >
            {/* Isometric Cube + Network Mark matching SCCS Brand */}
            <div className="grid h-9 w-9 place-items-center rounded-lg border border-sky-400/35 bg-[#07182E] shadow-[0_0_20px_rgba(56,189,248,0.18)]">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="text-sky-400"
              >
                <path
                  d="M12 2.5L20 7V17L12 21.5L4 17V7L12 2.5Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 12L20 7M12 12L4 7M12 12V21.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeOpacity="0.8"
                />
                <circle cx="12" cy="12" r="2" fill="#38BDF8" />
                <circle cx="12" cy="2.5" r="1.4" fill="#7DD3FC" />
                <circle cx="20" cy="7" r="1.4" fill="#7DD3FC" />
                <circle cx="4" cy="7" r="1.4" fill="#7DD3FC" />
              </svg>
            </div>
            <div className="flex flex-col leading-tight">
              <span className="font-display text-base font-semibold tracking-tight text-white">
                SCCS
              </span>
              <span className="text-[11px] font-medium text-slate-300/90">
                Systemic Contagion Atlas
              </span>
            </div>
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
                    isActive ? "text-white" : "text-slate-300/80 hover:text-sky-300"
                  }`}
                >
                  {item.label}
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-1 h-0.5 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]"
                    />
                  ) : null}
                </a>
              );
            })}
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2.5">
            {health ? (
              <div className="hidden xl:block">
                <StatusBadge label={health.status} />
              </div>
            ) : null}

            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden h-9 items-center gap-1.5 rounded-full border border-sky-400/25 bg-[#071529]/85 px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/60 hover:text-white sm:inline-flex"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
                className="text-slate-200"
              >
                <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.11.79-.25.79-.55v-2.16c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.02 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.16 1.18a10.9 10.9 0 0 1 5.76 0c2.19-1.49 3.16-1.18 3.16-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
              </svg>
              <span>GitHub</span>
            </a>

            <MagneticButton
              type="button"
              data-action="enter-console"
              onClick={() => onEnterConsole("executive")}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 px-4 text-xs font-semibold text-[#03101F] shadow-[0_0_24px_rgba(56,189,248,0.35)] hover:from-sky-400 hover:to-cyan-300"
            >
              <span>Get Started</span>
              <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
            </MagneticButton>

            <button
              type="button"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-sky-400/25 bg-[#071529] text-slate-200 lg:hidden"
            >
              {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen ? (
          <div className="border-t border-sky-400/15 bg-[#050E1E] px-5 py-3 lg:hidden">
            <nav className="flex flex-col gap-2 text-xs font-medium">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(item.id);
                  }}
                  className="rounded-md px-2.5 py-2 text-slate-200 hover:bg-sky-400/10"
                >
                  {item.label}
                </a>
              ))}
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="rounded-md px-2.5 py-2 text-sky-300 hover:bg-sky-400/10"
              >
                GitHub Repository
              </a>
            </nav>
          </div>
        ) : null}
      </header>

      {/* Hero Section with Layered Harbour Backdrop + Separate Interactive 3D Earth */}
      <section
        id="hero-landing"
        onPointerMove={handleHeroPointerMove}
        onPointerLeave={handleHeroPointerLeave}
        className="relative isolate overflow-hidden"
      >
        {/* Layer 1: Provided Harbour Background Image */}
        <img
          src="/images/background_landing.png"
          alt="Container ship, harbour cranes, and night port terminal reflections"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_72%] opacity-90"
        />

        {/* Subtle Dark Navy Readability Overlays (preserve ship, cranes, lights & reflections) */}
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

        <div className="relative z-10 mx-auto max-w-7xl px-5 pb-12 pt-10 sm:px-8 lg:pt-14">
          <div className="grid items-center gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-8">
            {/* Left Side: Hero Copy & Preserved Platform CTAs */}
            <div className="max-w-xl">
              <p className="animate-word-rise font-mono text-[11px] font-semibold uppercase tracking-[0.26em] text-slate-300/90">
                SUPPLY CHAIN INTELLIGENCE
              </p>

              <h1
                className="animate-word-rise mt-4 font-display text-4xl font-semibold leading-[1.04] tracking-[-0.03em] text-white sm:text-5xl lg:text-[62px]"
                style={{ animationDelay: "80ms" }}
              >
                Systemic
                <br />
                Contagion <span className="text-sky-400">Atlas</span>
              </h1>

              <p
                className="animate-word-rise mt-5 max-w-lg text-sm leading-relaxed text-slate-200/90 sm:text-base"
                style={{ animationDelay: "160ms" }}
              >
                Analyze global supply chain networks, identify critical dependencies, and simulate cascade disruptions across industries.
              </p>

              <div
                className="animate-word-rise mt-7 flex flex-wrap items-center gap-3"
                style={{ animationDelay: "240ms" }}
              >
                <MagneticButton
                  type="button"
                  data-action="enter-console"
                  onClick={() => onEnterConsole("executive")}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 px-6 text-sm font-semibold text-[#03101F] shadow-[0_0_28px_rgba(56,189,248,0.4)] hover:from-sky-400 hover:to-cyan-300"
                >
                  <span>Explore the Platform</span>
                  <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
                </MagneticButton>

                <button
                  type="button"
                  onClick={() => scrollToSection("methodology")}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-sky-400/35 bg-[#061426]/80 px-5 text-sm font-medium text-slate-100 backdrop-blur-sm transition-colors hover:border-sky-400/70 hover:bg-[#091E38]/90"
                >
                  <Play size={14} strokeWidth={2} aria-hidden="true" className="text-sky-400" />
                  <span>Watch Demo</span>
                </button>

                <button
                  type="button"
                  onClick={() => onEnterConsole("network")}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-500/35 bg-[#061222]/65 px-4 text-xs font-medium text-slate-200 backdrop-blur-sm transition-colors hover:border-sky-400/55 hover:text-white"
                >
                  <Network size={14} strokeWidth={1.7} aria-hidden="true" className="text-sky-300" />
                  <span>Explore Network Graph</span>
                </button>
              </div>
            </div>

            {/* Right Side: Interactive Three.js Rotating 3D Earth Layer */}
            <LandingGlobeStage pointerOffset={pointerOffset} />
          </div>

          {/* Horizontal Live Statistics Strip Directly Below Hero */}
          <div className="mt-8 rounded-2xl border border-sky-400/20 bg-[#071324]/82 px-4 py-4 backdrop-blur-md shadow-[0_12px_40px_rgba(2,8,20,0.65)] sm:px-6">
            {error && !summary && !health ? (
              <div className="flex flex-wrap items-center justify-between gap-3 py-1 text-xs text-amber-200">
                <div className="flex items-center gap-2">
                  <AlertCircle size={15} className="shrink-0 text-amber-300" aria-hidden="true" />
                  <span>
                    Live backend telemetry unavailable (`GET /api/v1/network/summary` unreachable). Metrics are not fabricated when the API is offline.
                  </span>
                </div>
                {onRetryStats ? (
                  <button
                    type="button"
                    onClick={onRetryStats}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 font-medium text-amber-200 hover:bg-amber-500/20"
                  >
                    <RefreshCw size={12} aria-hidden="true" />
                    Retry API
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 lg:gap-0 lg:divide-x lg:divide-sky-400/12">
                {statItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="flex items-center gap-3 px-2 py-1 lg:justify-center lg:px-4"
                    >
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-sky-400/20 bg-[#0B1C34]/80 text-sky-400">
                        <Icon size={17} strokeWidth={1.6} aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        {loading && item.value === undefined ? (
                          <div
                            aria-label={`Loading ${item.label}`}
                            className="h-6 w-16 animate-pulse rounded bg-sky-400/15"
                          />
                        ) : (
                          <div className="font-mono text-xl font-semibold tabular-nums tracking-tight text-white sm:text-2xl">
                            {item.value ?? "—"}
                          </div>
                        )}
                        <div className="text-[11px] font-medium leading-tight text-slate-300/80">
                          {item.label}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Key Capabilities Section (#features) */}
      <section
        id="features"
        className="border-t border-slate-800 bg-[#06111F] py-16 text-slate-100 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-[0.9fr_2.1fr]">
            <div>
              <span className="inline-block rounded-md border border-slate-700 bg-[#0B192C] px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-300">
                KEY CAPABILITIES
              </span>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                From Network to <span className="text-sky-400">Systemic Insight</span>
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Select any analytical capability below to jump directly into the live SCCS workspace powered by FastAPI and NetworkX.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {CAPABILITY_BLOCKS.map((cap) => {
                const Icon = cap.icon;
                return (
                  <button
                    key={cap.title}
                    type="button"
                    onClick={() => onEnterConsole(cap.tab)}
                    className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B192C] p-5 text-left transition-colors duration-150 hover:border-slate-600 hover:bg-[#10223A]"
                  >
                    <div>
                      <div className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-700 bg-[#0F2138] text-sky-300">
                        <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                      </div>
                      <h3 className="mt-3.5 font-display text-base font-semibold text-white">
                        {cap.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                        {cap.description}
                      </p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 group-hover:text-sky-200">
                      <span>Launch module</span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Four-Stage SCCS Methodology Section (#methodology) */}
      <MethodologySection onEnterConsole={onEnterConsole} />

      {/* Three Analytical Systems + Eight Integrated Intelligence Modules (#insights) */}
      <section
        id="insights"
        className="border-t border-slate-800 bg-[#06111F] py-16 text-slate-100 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          {/* Structural · Operational · Combined Architecture Pillars */}
          <div>
            <span className="inline-block rounded-md border border-slate-700 bg-[#0B192C] px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-300">
              THREE ANALYTICAL SYSTEMS
            </span>
            <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Structural, Operational &amp;{" "}
              <span className="text-sky-400">Combined Intelligence</span>
            </h2>
            <div className="mt-7 grid gap-5 lg:grid-cols-3">
              {ENGINE_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <button
                    key={pillar.name}
                    type="button"
                    onClick={() => onEnterConsole(pillar.tab)}
                    className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B192C] p-5 text-left transition-colors duration-150 hover:border-slate-600 hover:bg-[#10223A]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-700 bg-[#0F2138] text-sky-300">
                          <Icon size={16} aria-hidden="true" />
                        </span>
                        <span className="font-mono text-[11px] font-medium text-slate-400">
                          {pillar.tag}
                        </span>
                      </div>
                      <h3 className="mt-3 font-display text-base font-semibold text-white">
                        {pillar.name}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-slate-300">
                        {pillar.summary}
                      </p>
                    </div>
                    <span className="mt-5 inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#10233D] px-3 py-1.5 text-xs font-semibold text-sky-200 transition-colors group-hover:border-sky-400 group-hover:text-white">
                      <span>{pillar.cta}</span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Eight Integrated Intelligence Modules */}
          <div className="mt-16 border-t border-slate-800 pt-14">
            <div className="flex flex-wrap items-end justify-between gap-5">
              <div>
                <span className="inline-block rounded-sm border-2 border-black bg-[#0F2038] px-2.5 py-0.5 font-mono text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#DDD6FE] shadow-[3px_3px_0px_#8B5CF6]">
                  SCCS PLATFORM
                </span>
                <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
                  Eight Integrated{" "}
                  <span className="inline-block rounded-sm border-2 border-black bg-[#DDD6FE] px-2 py-0.5 text-[#06111F] shadow-[4px_4px_0px_#8B5CF6]">
                    Intelligence Modules
                  </span>
                </h2>
                <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-200">
                  <span>Direct connection to FastAPI</span>
                  <code className="rounded-sm border-2 border-black bg-[#0F2038] px-2 py-0.5 font-mono text-xs font-bold text-[#DDD6FE] shadow-[2px_2px_0px_#8B5CF6]">
                    /api/v1
                  </code>
                  <span>endpoints</span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => onEnterConsole("executive")}
                className="inline-flex items-center gap-2 rounded-lg border-2 border-black bg-[#C4B5FD] px-5 py-3 text-sm font-extrabold text-[#06111F] shadow-[4px_4px_0px_#7C3AED] transition-colors hover:bg-[#DDD6FE]"
              >
                <span>Launch Full Console</span>
                <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
              {MODULE_DIRECTORY.map((mod) => (
                <article
                  key={mod.tab}
                  className="flex h-full flex-col justify-between rounded-xl border-2 border-black bg-[#0F2038] p-5 shadow-[5px_5px_0px_#8B5CF6]"
                >
                  <div>
                    <h3 className="font-display text-lg font-extrabold leading-snug text-white">
                      {mod.name}
                    </h3>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-200 sm:text-[13px]">
                      {mod.description}
                    </p>
                  </div>
                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => onEnterConsole(mod.tab)}
                      aria-label={`Open workspace: ${mod.name}`}
                      className="inline-flex items-center gap-2 rounded-md border-2 border-black bg-[#DDD6FE] px-3.5 py-2 text-xs font-extrabold text-[#06111F] shadow-[3px_3px_0px_#7C3AED] transition-colors hover:bg-[#C4B5FD]"
                    >
                      <span>Open workspace</span>
                      <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {/* Structural Scope Boundary Full-Width Strip */}
            <aside
              aria-label="Structural scope boundary"
              className="mt-10 rounded-xl border-2 border-black bg-[#17163B] px-5 py-4 text-sm leading-relaxed text-slate-100 shadow-[5px_5px_0px_#8B5CF6]"
            >
              <strong className="font-extrabold text-[#DDD6FE]">Structural scope boundary:</strong>{" "}
              SCCS models real-world binary recorded supplier-to-customer links only (no transaction
              volumes, capacities, inventory buffers, or failure probabilities). Metrics reflect
              topological exposure and structural interdependency — not financial or operational
              outcomes.
            </aside>
          </div>
        </div>
      </section>

      {/* Data Sources, Provenance & Footer (#about) */}
      <section
        id="about"
        className="border-t border-slate-800 bg-[#06111F] py-14 text-slate-100"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-[#0B192C] p-5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                Data Sources &amp; Provenance
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Structural graph curated from Sectivia baseline records (250 firms, 445 directed links). Operational pilot integrates GLEIF LEI, SEC EDGAR Form 10-K/20-F XBRL, openFDA NDC, NHTSA vPIC, and UN Comtrade preview registries.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B192C] p-5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                Evidence &amp; Scenario Separation
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                USD financial inventory balances (29 records) never enter physical unit calculations, OpenFDA drug composition BOMs stay separate from B2B procurement links, and synthetic scenario assumptions never mix into evidence-only metrics.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B192C] p-5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                Geographic Visualization Policy
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Globe markers depict verified pilot facilities and recorded international structural hubs; directional arcs correspond strictly to disclosed SEC links or recorded graph relations while orbital rings remain visual telemetry frames.
              </p>
            </div>
          </div>

          {/* Footer */}
          <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-400">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-display font-semibold text-slate-200">
                SCCS · Systemic Contagion Atlas
              </span>
              <span className="font-mono">FastAPI /api/v1 (29 endpoints)</span>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-sky-300 underline underline-offset-2 hover:text-white"
              >
                GitHub Repository
              </a>
            </div>
            <button
              type="button"
              onClick={() => onEnterConsole("executive")}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#0B192C] px-3.5 py-2 font-semibold text-sky-200 transition-colors hover:border-sky-400 hover:text-white"
            >
              <span>Proceed to Executive Intelligence Dashboard</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </footer>
        </div>
      </section>
    </div>
  );
}
