import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  ChevronDown,
  GitBranch,
  Layers,
  Network,
  ShieldAlert,
  ShieldCheck,
  Target,
  Zap,
} from "lucide-react";
import supplyChainHero from "../../assets/supply-chain-hero.jpg";
import type { ConsoleTab, HealthData, NetworkSummaryData } from "../../types/sccs";
import { ScientificDisclaimer } from "../common/ScientificDisclaimer";
import { StatusBadge } from "../common/StatusBadge";

interface LandingPageProps {
  health: HealthData | null;
  summary: NetworkSummaryData | null;
  onEnterConsole: (tab?: ConsoleTab) => void;
}

const HEADLINE_WORDS = [
  "Trace",
  "upstream",
  "shockwaves",
  "across",
  "recorded",
  "supply",
  "chains.",
];

const PIPELINE_STEPS = [
  {
    step: "Step 1",
    title: "Isolate Disrupted Supplier",
    detail:
      "Clones the 250-company, 445-edge directed master graph and isolates target supplier removals inside an independent scenario copy.",
    accent: "text-rose-400 border-rose-500/40 bg-rose-500/10",
  },
  {
    step: "Step 2",
    title: "Traverse Direct Tier 1 Links",
    detail:
      "Identifies immediate customers (supplier_id to customer_id) directly dependent on the disrupted target along shortest BFS distance d = 1.",
    accent: "text-amber-300 border-amber-500/40 bg-amber-500/10",
  },
  {
    step: "Step 3",
    title: "Propagate Indirect Tier 2+ Cascades",
    detail:
      "Traces transitive downstream reachability across all deeper tiers while avoiding multi-source double counting via union reachability.",
    accent: "text-teal-300 border-teal-400/40 bg-teal-400/10",
  },
  {
    step: "Step 4",
    title: "Audit Unaffected Recorded Suppliers",
    detail:
      "Separates suppliers inside the full affected set from strictly unaffected recorded suppliers outside it—without claiming operational failure.",
    accent: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10",
  },
];

const MODULE_DIRECTORY: Array<{
  tab: ConsoleTab;
  name: string;
  description: string;
  icon: typeof Network;
}> = [
  {
    tab: "executive",
    name: "Executive Intelligence Dashboard",
    description:
      "Master graph baseline KPIs, top critical suppliers, risk scatter landscape, and compound disruption overview.",
    icon: Activity,
  },
  {
    tab: "network",
    name: "Supply Chain Network Explorer",
    description:
      "Interactive HTML5 Canvas directed graph with pan/zoom, sector filtering, search highlight, and adjacency index.",
    icon: Network,
  },
  {
    tab: "simulator",
    name: "Disruption Simulation Workbench",
    description:
      "Run live single-supplier BFS or simultaneous multi-supplier disruption scenarios with cascade overlay.",
    icon: Zap,
  },
  {
    tab: "risk",
    name: "Risk Intelligence Center",
    description:
      "Explore Phase 5 criticality rankings, weighted component contributions, and structural vulnerability scores.",
    icon: ShieldAlert,
  },
  {
    tab: "scenarios",
    name: "Scenario Intelligence",
    description:
      "Compare Phase 5 curated scenarios side-by-side: unique exposure vs. individual sum, overlap, and resilience.",
    icon: Layers,
  },
  {
    tab: "resilience",
    name: "Structural Resilience Analysis",
    description:
      "Evaluate Phase 3 tier-by-tier supplier redundancy across Amazon, Microsoft, Nvidia, Intel, or any firm.",
    icon: GitBranch,
  },
  {
    tab: "validation",
    name: "Model Validation & Stability",
    description:
      "Audit Phase 6 Spearman rank correlations across 6 weight schemes, category flips, and 10 synthetic topologies.",
    icon: ShieldCheck,
  },
  {
    tab: "company",
    name: "Company Intelligence Inspector",
    description:
      "Inspect any company's upstream suppliers, downstream customers, betweenness centrality, and risk profile.",
    icon: Target,
  },
];

function useScrollReveal() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>(".scroll-reveal"));
    if (targets.length === 0) return;

    if (typeof IntersectionObserver === "undefined") {
      for (const el of targets) el.classList.add("is-visible");
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.14 }
    );

    for (const el of targets) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return containerRef;
}

export function LandingPage({
  health,
  summary,
  onEnterConsole,
}: LandingPageProps) {
  const revealRootRef = useScrollReveal();
  const [activeWaveStep, setActiveWaveStep] = useState(0);

  return (
    <div ref={revealRootRef} className="min-h-screen bg-abyss text-slate-100">
      {/* Top Landing Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-seam bg-abyss/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-lg border border-teal-400/40 bg-teal-400/12 text-teal-300">
              <Network size={18} aria-hidden="true" />
            </div>
            <div>
              <span className="font-display text-sm font-bold tracking-tight text-slate-100">
                SCCS Platform
              </span>
              <span className="block text-[11px] text-[#8B9BB4]">
                Supply Chain Cascade Simulator
              </span>
            </div>
          </div>

          <nav aria-label="Landing Quick Links" className="hidden items-center gap-6 text-xs font-medium text-slate-300 md:flex">
            <a href="#methodology" className="hover:text-teal-300">
              Cascade Mechanics
            </a>
            <a href="#modules" className="hover:text-teal-300">
              8 Intelligence Modules
            </a>
            <a href="#scope" className="hover:text-teal-300">
              Scientific Integrity
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {health ? <StatusBadge label={health.status} /> : null}
            <button
              type="button"
              data-action="enter-console"
              onClick={() => onEnterConsole("executive")}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-400/50 bg-teal-400 px-3 py-1.5 text-xs font-semibold text-abyss transition-colors hover:bg-teal-300 sm:px-3.5"
            >
              <span className="sm:hidden">Console</span>
              <span className="hidden sm:inline">Enter Intelligence Console</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Viewport (#hero-landing) */}
      <section
        id="hero-landing"
        className="relative isolate overflow-hidden border-b border-seam"
      >
        {/* Custom Editorial Supply-Chain Atlas Backdrop */}
        <img
          src={supplyChainHero}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-85"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070B12] via-[#070B12]/88 to-[#070B12]/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B12] via-transparent to-[#070B12]/50"
        />

        {/* Animated Directed Supply Route Pulse SVG Overlay */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 620"
          className="pointer-events-none absolute right-0 top-0 hidden h-full w-3/5 opacity-75 lg:block"
        >
          <path
            d="M 190 210 C 380 120, 560 150, 770 250"
            fill="none"
            stroke="#2DD4BF"
            strokeWidth="1.4"
            strokeDasharray="6 6"
            className="animate-pulse-route"
          />
          <path
            d="M 260 360 C 480 290, 680 340, 960 220"
            fill="none"
            stroke="#F59E0B"
            strokeWidth="1.4"
            strokeDasharray="5 5"
            className="animate-pulse-route"
            style={{ animationDelay: "900ms" }}
          />
          <circle cx="190" cy="210" r="5" fill="#F43F5E" />
          <circle cx="770" cy="250" r="4.5" fill="#2DD4BF" />
          <circle cx="260" cy="360" r="4.5" fill="#F59E0B" />
          <circle cx="960" cy="220" r="4.5" fill="#10B981" />
        </svg>

        <div className="relative mx-auto flex max-w-7xl flex-col justify-between gap-12 px-5 py-16 sm:px-8 lg:min-h-[82vh] lg:py-24">
          <div className="max-w-3xl">
            <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-[-0.03em] text-slate-100 sm:text-5xl lg:text-6xl">
              {HEADLINE_WORDS.map((word, idx) => (
                <span
                  key={word + idx}
                  className="animate-word-rise mr-[0.26em] inline-block"
                  style={{ animationDelay: `${idx * 65}ms` }}
                >
                  {word}
                </span>
              ))}
            </h1>

            <p
              className="animate-word-rise mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg"
              style={{ animationDelay: "480ms" }}
            >
              An enterprise network-science platform evaluating supplier criticality,
              structural vulnerability, BFS disruption cascades, and unaffected
              recorded supplier redundancy on directed industrial dependencies.
            </p>

            <div
              className="animate-word-rise mt-8 flex flex-wrap items-center gap-3.5"
              style={{ animationDelay: "620ms" }}
            >
              <button
                type="button"
                data-action="enter-console"
                onClick={() => onEnterConsole("executive")}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-400 px-5 py-2.5 text-sm font-semibold text-abyss transition-colors hover:bg-teal-300"
              >
                <span>Open Intelligence Dashboard</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onEnterConsole("network")}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-seam-strong bg-carbon/90 px-5 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:border-teal-400/50 hover:text-teal-200"
              >
                <Network size={16} aria-hidden="true" />
                <span>Explore Live Graph</span>
              </button>

              <button
                type="button"
                onClick={() => onEnterConsole("simulator")}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-seam-strong bg-basalt/90 px-5 py-2.5 text-sm font-medium text-amber-300 transition-colors hover:border-amber-400/50"
              >
                <Zap size={16} aria-hidden="true" />
                <span>Run Disruption Scenario</span>
              </button>
            </div>
          </div>

          {/* Real Backend Baseline Strip */}
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-seam bg-seam sm:grid-cols-4">
            <div className="bg-basalt/95 px-5 py-4">
              <div className="text-xs text-[#8B9BB4]">Recorded Companies</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-100">
                {summary?.total_nodes ?? health?.master_graph_nodes ?? "—"}
              </div>
            </div>
            <div className="bg-basalt/95 px-5 py-4">
              <div className="text-xs text-[#8B9BB4]">Directed Supply Links</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-teal-300">
                {summary?.total_edges ?? health?.master_graph_edges ?? "—"}
              </div>
            </div>
            <div className="bg-basalt/95 px-5 py-4">
              <div className="text-xs text-[#8B9BB4]">Weakly Connected Components</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-300">
                {summary?.number_of_weakly_connected_components ?? "—"}
              </div>
            </div>
            <div className="bg-basalt/95 px-5 py-4">
              <div className="text-xs text-[#8B9BB4]">Graph Topology Property</div>
              <div className="mt-1 whitespace-nowrap font-mono text-xl font-bold text-emerald-400 sm:text-2xl">
                {summary ? (summary.is_dag ? "Strict DAG" : "Cyclic") : "—"}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center pt-2 lg:justify-start">
            <a
              href="#methodology"
              className="animate-scroll-cue inline-flex items-center gap-2 text-xs font-medium text-[#8B9BB4] hover:text-teal-300"
            >
              <ChevronDown size={15} aria-hidden="true" />
              <span>Scroll to trace cascade propagation mechanics</span>
            </a>
          </div>
        </div>
      </section>

      {/* Scroll-Revealed Interactive Cascade Mechanics */}
      <section
        id="methodology"
        className="mx-auto max-w-7xl px-5 py-20 sm:px-8"
      >
        <div className="scroll-reveal max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
            How SCCS models disruption propagation
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
            Every simulation preserves the immutable master network and executes a
            verifiable four-stage graph audit from initial shock to downstream supplier
            redundancy classification.
          </p>
        </div>

        <div className="scroll-reveal mt-10 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <div className="flex flex-col gap-3">
            {PIPELINE_STEPS.map((item, idx) => {
              const active = activeWaveStep === idx;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setActiveWaveStep(idx)}
                  aria-pressed={active}
                  className={`flex flex-col gap-1.5 rounded-xl border p-4 text-left transition-colors ${
                    active
                      ? "border-teal-400/50 bg-carbon"
                      : "border-seam bg-basalt/70 hover:border-seam-strong"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-slate-100">
                      {item.title}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${item.accent}`}
                    >
                      {item.step}
                    </span>
                  </div>
                  <p className="m-0 text-xs leading-relaxed text-slate-300">{item.detail}</p>
                </button>
              );
            })}
          </div>

          {/* Interactive SVG Topology Step Diagram */}
          <div className="flex flex-col justify-between rounded-xl border border-seam bg-carbon p-5">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Live Topology Stage Preview: {PIPELINE_STEPS[activeWaveStep].title}
              </h3>
              <p className="mt-1 text-xs text-[#8B9BB4]">
                Illustrating directed supplier-to-customer graph evaluation on isolated scenario clones.
              </p>
            </div>

            <svg
              viewBox="0 0 460 230"
              className="my-4 h-auto w-full"
              role="img"
              aria-label="Four-stage cascade propagation topology diagram"
            >
              {/* Directed edges */}
              <line x1="70" y1="115" x2="185" y2="65" stroke={activeWaveStep >= 1 ? "#F59E0B" : "#334155"} strokeWidth="2" />
              <line x1="70" y1="115" x2="185" y2="165" stroke={activeWaveStep >= 1 ? "#F59E0B" : "#334155"} strokeWidth="2" />
              <line x1="185" y1="65" x2="310" y2="65" stroke={activeWaveStep >= 2 ? "#2DD4BF" : "#334155"} strokeWidth="2" />
              <line x1="185" y1="165" x2="310" y2="155" stroke={activeWaveStep >= 2 ? "#2DD4BF" : "#334155"} strokeWidth="2" />
              <line x1="395" y1="45" x2="310" y2="65" stroke={activeWaveStep >= 3 ? "#10B981" : "#334155"} strokeWidth="2" strokeDasharray="4 4" />

              {/* Disrupted Supplier S */}
              <circle cx="70" cy="115" r="22" fill="#F43F5E" fillOpacity="0.2" stroke="#F43F5E" strokeWidth="2" />
              <text x="70" y="119" textAnchor="middle" fill="#FFF1F2" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                S
              </text>
              <text x="70" y="154" textAnchor="middle" fill="#8B9BB4" fontSize="10">
                Disrupted Target
              </text>

              {/* Tier 1 Nodes */}
              <circle cx="185" cy="65" r="17" fill={activeWaveStep >= 1 ? "#F59E0B" : "#1B263B"} fillOpacity="0.25" stroke={activeWaveStep >= 1 ? "#F59E0B" : "#475569"} strokeWidth="1.8" />
              <text x="185" y="69" textAnchor="middle" fill="#F8FAFC" fontSize="11" fontFamily="JetBrains Mono, monospace">T1a</text>

              <circle cx="185" cy="165" r="17" fill={activeWaveStep >= 1 ? "#F59E0B" : "#1B263B"} fillOpacity="0.25" stroke={activeWaveStep >= 1 ? "#F59E0B" : "#475569"} strokeWidth="1.8" />
              <text x="185" y="169" textAnchor="middle" fill="#F8FAFC" fontSize="11" fontFamily="JetBrains Mono, monospace">T1b</text>

              {/* Tier 2 Nodes */}
              <circle cx="310" cy="65" r="17" fill={activeWaveStep >= 2 ? "#2DD4BF" : "#1B263B"} fillOpacity="0.25" stroke={activeWaveStep >= 3 ? "#10B981" : activeWaveStep >= 2 ? "#2DD4BF" : "#475569"} strokeWidth="2" />
              <text x="310" y="69" textAnchor="middle" fill="#F8FAFC" fontSize="11" fontFamily="JetBrains Mono, monospace">T2a</text>

              <circle cx="310" cy="155" r="17" fill={activeWaveStep >= 2 ? "#2DD4BF" : "#1B263B"} fillOpacity="0.25" stroke={activeWaveStep >= 3 ? "#F43F5E" : activeWaveStep >= 2 ? "#2DD4BF" : "#475569"} strokeWidth="2" />
              <text x="310" y="159" textAnchor="middle" fill="#F8FAFC" fontSize="11" fontFamily="JetBrains Mono, monospace">T2b</text>

              {/* External Unaffected Supplier */}
              <circle cx="395" cy="45" r="15" fill={activeWaveStep >= 3 ? "#10B981" : "#1B263B"} fillOpacity="0.25" stroke={activeWaveStep >= 3 ? "#10B981" : "#475569"} strokeWidth="1.8" />
              <text x="395" y="49" textAnchor="middle" fill="#ECFDF5" fontSize="10" fontFamily="JetBrains Mono, monospace">Ext</text>
              <text x="395" y="76" textAnchor="middle" fill="#10B981" fontSize="9.5">Unaffected Alt</text>
            </svg>

            <div className="flex flex-col gap-1.5 border-t border-seam pt-3 text-xs text-slate-300 sm:flex-row sm:items-center sm:justify-between">
              <span>T2a: Has Unaffected Recorded Supplier (Ext)</span>
              <span className="font-mono text-rose-400">T2b: Zero Outside Suppliers</span>
            </div>
          </div>
        </div>
      </section>

      {/* Scroll-Revealed 8-Module Architecture Grid */}
      <section
        id="modules"
        className="border-t border-seam bg-basalt/50"
      >
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
          <div className="scroll-reveal flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
                Eight integrated intelligence modules
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Direct connection to FastAPI{" "}
                <code className="rounded border border-seam bg-carbon px-1.5 py-0.5 font-mono text-xs text-teal-300">
                  /api/v1
                </code>{" "}
                endpoints—select any workspace to launch immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEnterConsole("executive")}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-teal-400/40 bg-teal-400/12 px-4 py-2 text-xs font-semibold text-teal-200 hover:bg-teal-400/20"
            >
              <span>Launch Full Console</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>

          <div className="scroll-reveal mt-10 grid gap-px overflow-hidden rounded-xl border border-seam bg-seam sm:grid-cols-2 lg:grid-cols-4">
            {MODULE_DIRECTORY.map((mod) => {
              const Icon = mod.icon;
              return (
                <button
                  key={mod.tab}
                  type="button"
                  onClick={() => onEnterConsole(mod.tab)}
                  className="group flex flex-col justify-between gap-4 bg-carbon p-5 text-left transition-colors hover:bg-graphite"
                >
                  <div>
                    <Icon
                      size={18}
                      aria-hidden="true"
                      className="text-teal-300 transition-transform duration-150 group-hover:translate-x-0.5"
                    />
                    <h3 className="mt-3 font-display text-sm font-semibold text-slate-100 group-hover:text-teal-200">
                      {mod.name}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#8B9BB4]">
                      {mod.description}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-300">
                    <span>Open workspace</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Scientific Integrity & Close */}
      <section id="scope" className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="scroll-reveal flex flex-col gap-6">
          <ScientificDisclaimer />
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-seam pt-6 text-xs text-[#8B9BB4]">
            <span>
              Supply Chain Cascade Simulator (SCCS) • Connected to FastAPI{" "}
              <span className="font-mono text-slate-300">/api/v1</span>
            </span>
            <button
              type="button"
              onClick={() => onEnterConsole("executive")}
              className="font-semibold text-teal-300 hover:text-teal-200"
            >
              Proceed to Executive Intelligence Dashboard &rarr;
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
