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
  "chains",
];

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "Isolate disrupted supplier",
    detail:
      "Clones the 250-company, 445-edge directed master graph and removes selected target suppliers inside an independent scenario copy",
  },
  {
    step: "02",
    title: "Traverse direct Tier 1 links",
    detail:
      "Identifies immediate customers (supplier_id to customer_id) directly exposed at shortest BFS hop distance d = 1",
  },
  {
    step: "03",
    title: "Propagate indirect Tier 2+ cascades",
    detail:
      "Traces transitive downstream reachability across deeper tiers while avoiding multi-source double counting via union reachability",
  },
  {
    step: "04",
    title: "Audit unaffected recorded suppliers",
    detail:
      "Separates suppliers inside the full affected set from strictly unaffected recorded suppliers outside it without claiming operational failure",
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
      <header className="sticky top-0 z-30 border-b border-seam bg-abyss/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="grid h-8 w-8 place-items-center rounded-lg border border-seam-strong bg-carbon text-teal-300">
              <Network size={16} strokeWidth={1.5} aria-hidden="true" />
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-base font-medium tracking-tight text-slate-100">
                SCCS
              </span>
              <span className="hidden text-xs text-[#7C8CA4] sm:inline">
                Supply Chain Cascade Simulator
              </span>
            </div>
          </div>

          <nav aria-label="Landing Quick Links" className="hidden items-center gap-6 text-xs font-medium text-[#A8B5C8] md:flex">
            <a href="#methodology" className="transition-colors hover:text-slate-100">
              Cascade mechanics
            </a>
            <a href="#modules" className="transition-colors hover:text-slate-100">
              Eight modules
            </a>
            <a href="#scope" className="transition-colors hover:text-slate-100">
              Scientific scope
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {health ? <StatusBadge label={health.status} /> : null}
            <button
              type="button"
              data-action="enter-console"
              onClick={() => onEnterConsole("executive")}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-400 px-3.5 text-xs font-medium text-abyss transition-colors duration-150 hover:bg-teal-300"
            >
              <span className="sm:hidden">Console</span>
              <span className="hidden sm:inline">Enter console</span>
              <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Viewport (#hero-landing) */}
      <section
        id="hero-landing"
        className="relative isolate overflow-hidden border-b border-seam"
      >
        {/* Custom Supply-Chain Atlas Backdrop blended seamlessly into abyss canvas */}
        <img
          src={supplyChainHero}
          alt="Directed supply-chain graph topology visualization"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070B12] via-[#070B12]/90 to-[#070B12]/30"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070B12] via-transparent to-[#070B12]/55"
        />

        {/* Static structural route guide over the dark visual field */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 620"
          className="pointer-events-none absolute right-0 top-0 hidden h-full w-3/5 opacity-60 lg:block"
        >
          <path
            d="M 190 210 C 380 120, 560 150, 770 250"
            fill="none"
            stroke="#2DD4BF"
            strokeWidth="1.25"
            strokeDasharray="6 6"
          />
          <path
            d="M 260 360 C 480 290, 680 340, 960 220"
            fill="none"
            stroke="#E5A03D"
            strokeWidth="1.25"
            strokeDasharray="5 5"
          />
          <circle cx="190" cy="210" r="4.5" fill="#E5484D" />
          <circle cx="770" cy="250" r="4" fill="#2DD4BF" />
          <circle cx="260" cy="360" r="4" fill="#E5A03D" />
          <circle cx="960" cy="220" r="4" fill="#3DD68C" />
        </svg>

        <div className="relative mx-auto flex max-w-7xl flex-col justify-between gap-12 px-6 py-20 sm:px-8 lg:min-h-[80vh] lg:py-28">
          <div className="max-w-2xl">
            <h1 className="font-display text-4xl font-medium leading-[1.06] tracking-[-0.03em] text-slate-100 sm:text-5xl lg:text-6xl">
              {HEADLINE_WORDS.map((word, idx) => (
                <span
                  key={word + idx}
                  className="animate-word-rise mr-[0.26em] inline-block"
                  style={{ animationDelay: `${idx * 45}ms` }}
                >
                  {word}
                </span>
              ))}
            </h1>

            <p
              className="animate-word-rise mt-6 max-w-xl text-base leading-relaxed text-[#A8B5C8] sm:text-lg"
              style={{ animationDelay: "320ms" }}
            >
              Inspect supplier criticality, structural vulnerability, BFS disruption cascades, and unaffected recorded supplier redundancy across 250 companies and 445 directed links
            </p>

            <div
              className="animate-word-rise mt-8 flex flex-wrap items-center gap-3"
              style={{ animationDelay: "420ms" }}
            >
              <button
                type="button"
                data-action="enter-console"
                onClick={() => onEnterConsole("executive")}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-teal-400 px-5 text-sm font-medium text-abyss transition-colors duration-150 hover:bg-teal-300"
              >
                <span>Open Intelligence Dashboard</span>
                <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onEnterConsole("network")}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-seam-strong bg-carbon px-5 text-sm font-medium text-slate-100 transition-colors duration-150 hover:border-white/25"
              >
                <Network size={16} strokeWidth={1.5} aria-hidden="true" className="text-[#A8B5C8]" />
                <span>Explore network graph</span>
              </button>
            </div>
          </div>

          {/* Real Backend Baseline Strip */}
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-seam bg-seam sm:grid-cols-4">
            <div className="bg-basalt/95 px-5 py-4">
              <div className="text-xs text-[#7C8CA4]">Recorded companies</div>
              <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-slate-100">
                {summary?.total_nodes ?? health?.master_graph_nodes ?? "—"}
              </div>
            </div>
            <div className="bg-basalt/95 px-5 py-4">
              <div className="text-xs text-[#7C8CA4]">Directed supply links</div>
              <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-teal-300">
                {summary?.total_edges ?? health?.master_graph_edges ?? "—"}
              </div>
            </div>
            <div className="bg-basalt/95 px-5 py-4">
              <div className="text-xs text-[#7C8CA4]">Weakly connected components</div>
              <div className="mt-1 font-mono text-2xl font-medium tabular-nums text-slate-100">
                {summary?.number_of_weakly_connected_components ?? "—"}
              </div>
            </div>
            <div className="bg-basalt/95 px-5 py-4">
              <div className="text-xs text-[#7C8CA4]">Graph topology property</div>
              <div className="mt-1 whitespace-nowrap font-mono text-xl font-medium text-slate-100 sm:text-2xl">
                {summary ? (summary.is_dag ? "Strict DAG" : "Cyclic") : "—"}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center pt-1 lg:justify-start">
            <a
              href="#methodology"
              className="inline-flex items-center gap-2 text-xs font-medium text-[#7C8CA4] transition-colors hover:text-slate-200"
            >
              <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>Trace cascade propagation mechanics</span>
            </a>
          </div>
        </div>
      </section>

      {/* Scroll-Revealed Interactive Cascade Mechanics */}
      <section
        id="methodology"
        className="mx-auto max-w-7xl px-6 py-20 sm:px-8"
      >
        <div className="scroll-reveal max-w-2xl">
          <h2 className="font-display text-2xl font-medium tracking-tight text-slate-100 sm:text-3xl">
            How SCCS models disruption propagation
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#A8B5C8] sm:text-base">
            Every simulation preserves the immutable master network and executes a four-stage graph audit from initial supplier removal to downstream redundancy classification
          </p>
        </div>

        <div className="scroll-reveal mt-10 grid gap-6 lg:grid-cols-[1.05fr_1.15fr]">
          <div className="flex flex-col gap-3">
            {PIPELINE_STEPS.map((item, idx) => {
              const active = activeWaveStep === idx;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setActiveWaveStep(idx)}
                  aria-pressed={active}
                  className={`flex flex-col gap-1.5 rounded-xl border p-4 text-left transition-colors duration-150 ${
                    active
                      ? "border-teal-400/40 bg-carbon"
                      : "border-seam bg-basalt hover:border-seam-strong"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-medium text-slate-100">
                      {item.title}
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        active ? "text-teal-300" : "text-[#7C8CA4]"
                      }`}
                    >
                      {item.step}
                    </span>
                  </div>
                  <p className="m-0 text-xs leading-relaxed text-[#A8B5C8]">{item.detail}</p>
                </button>
              );
            })}
          </div>

          {/* Interactive SVG Topology Step Diagram */}
          <div className="flex flex-col justify-between rounded-xl border border-seam bg-carbon p-5">
            <div>
              <h3 className="font-display text-sm font-medium text-slate-100">
                Stage {PIPELINE_STEPS[activeWaveStep].step}: {PIPELINE_STEPS[activeWaveStep].title}
              </h3>
              <p className="mt-1 text-xs text-[#7C8CA4]">
                Directed supplier-to-customer graph evaluation on isolated scenario clones
              </p>
            </div>

            <svg
              viewBox="0 0 460 230"
              className="my-4 h-auto w-full"
              role="img"
              aria-label="Four-stage cascade propagation topology diagram"
            >
              <line x1="70" y1="115" x2="185" y2="65" stroke={activeWaveStep >= 1 ? "#E5A03D" : "#334155"} strokeWidth="2" />
              <line x1="70" y1="115" x2="185" y2="165" stroke={activeWaveStep >= 1 ? "#E5A03D" : "#334155"} strokeWidth="2" />
              <line x1="185" y1="65" x2="310" y2="65" stroke={activeWaveStep >= 2 ? "#2DD4BF" : "#334155"} strokeWidth="2" />
              <line x1="185" y1="165" x2="310" y2="155" stroke={activeWaveStep >= 2 ? "#2DD4BF" : "#334155"} strokeWidth="2" />
              <line x1="395" y1="45" x2="310" y2="65" stroke={activeWaveStep >= 3 ? "#3DD68C" : "#334155"} strokeWidth="2" strokeDasharray="4 4" />

              <circle cx="70" cy="115" r="22" fill="#E5484D" fillOpacity="0.18" stroke="#E5484D" strokeWidth="2" />
              <text x="70" y="119" textAnchor="middle" fill="#F1F5F9" fontSize="12" fontWeight="500" fontFamily="JetBrains Mono, monospace">
                S
              </text>
              <text x="70" y="154" textAnchor="middle" fill="#7C8CA4" fontSize="10">
                Disrupted Target
              </text>

              <circle cx="185" cy="65" r="17" fill={activeWaveStep >= 1 ? "#E5A03D" : "#1B263B"} fillOpacity="0.22" stroke={activeWaveStep >= 1 ? "#E5A03D" : "#475569"} strokeWidth="1.6" />
              <text x="185" y="69" textAnchor="middle" fill="#F1F5F9" fontSize="11" fontFamily="JetBrains Mono, monospace">T1a</text>

              <circle cx="185" cy="165" r="17" fill={activeWaveStep >= 1 ? "#E5A03D" : "#1B263B"} fillOpacity="0.22" stroke={activeWaveStep >= 1 ? "#E5A03D" : "#475569"} strokeWidth="1.6" />
              <text x="185" y="169" textAnchor="middle" fill="#F1F5F9" fontSize="11" fontFamily="JetBrains Mono, monospace">T1b</text>

              <circle cx="310" cy="65" r="17" fill={activeWaveStep >= 2 ? "#2DD4BF" : "#1B263B"} fillOpacity="0.22" stroke={activeWaveStep >= 3 ? "#3DD68C" : activeWaveStep >= 2 ? "#2DD4BF" : "#475569"} strokeWidth="1.8" />
              <text x="310" y="69" textAnchor="middle" fill="#F1F5F9" fontSize="11" fontFamily="JetBrains Mono, monospace">T2a</text>

              <circle cx="310" cy="155" r="17" fill={activeWaveStep >= 2 ? "#2DD4BF" : "#1B263B"} fillOpacity="0.22" stroke={activeWaveStep >= 3 ? "#E5484D" : activeWaveStep >= 2 ? "#2DD4BF" : "#475569"} strokeWidth="1.8" />
              <text x="310" y="159" textAnchor="middle" fill="#F1F5F9" fontSize="11" fontFamily="JetBrains Mono, monospace">T2b</text>

              <circle cx="395" cy="45" r="15" fill={activeWaveStep >= 3 ? "#3DD68C" : "#1B263B"} fillOpacity="0.22" stroke={activeWaveStep >= 3 ? "#3DD68C" : "#475569"} strokeWidth="1.6" />
              <text x="395" y="49" textAnchor="middle" fill="#F1F5F9" fontSize="10" fontFamily="JetBrains Mono, monospace">Ext</text>
              <text x="395" y="76" textAnchor="middle" fill="#3DD68C" fontSize="9.5">Unaffected Alt</text>
            </svg>

            <div className="flex flex-col gap-1.5 border-t border-seam pt-3 text-xs text-[#A8B5C8] sm:flex-row sm:items-center sm:justify-between">
              <span>T2a: Has Unaffected Recorded Supplier (Ext)</span>
              <span className="font-mono text-rose-400">T2b: Zero outside suppliers</span>
            </div>
          </div>
        </div>
      </section>

      {/* Scroll-Revealed 8-Module Architecture Grid */}
      <section
        id="modules"
        className="border-t border-seam bg-basalt"
      >
        <div className="mx-auto max-w-7xl px-6 py-20 sm:px-8">
          <div className="scroll-reveal flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-medium tracking-tight text-slate-100 sm:text-3xl">
                Eight integrated intelligence modules
              </h2>
              <p className="mt-2 text-sm text-[#A8B5C8]">
                Direct connection to FastAPI{" "}
                <code className="rounded border border-seam bg-carbon px-1.5 py-0.5 font-mono text-xs text-slate-200">
                  /api/v1
                </code>{" "}
                endpoints
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEnterConsole("executive")}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-seam-strong bg-carbon px-4 text-xs font-medium text-slate-100 transition-colors hover:border-white/25"
            >
              <span>Launch full console</span>
              <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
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
                  className="group flex flex-col justify-between gap-4 bg-carbon p-5 text-left transition-colors duration-150 hover:bg-graphite"
                >
                  <div>
                    <Icon
                      size={18}
                      strokeWidth={1.5}
                      aria-hidden="true"
                      className="text-[#7C8CA4] transition-colors group-hover:text-teal-300"
                    />
                    <h3 className="mt-3 font-display text-sm font-medium text-slate-100">
                      {mod.name}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#7C8CA4]">
                      {mod.description}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#A8B5C8] group-hover:text-teal-300">
                    <span>Open workspace</span>
                    <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Scientific Integrity & Close */}
      <section id="scope" className="mx-auto max-w-7xl px-6 py-16 sm:px-8">
        <div className="scroll-reveal flex flex-col gap-6">
          <ScientificDisclaimer />
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-seam pt-6 text-xs text-[#7C8CA4]">
            <span>
              Supply Chain Cascade Simulator · FastAPI{" "}
              <span className="font-mono text-slate-300">/api/v1</span>
            </span>
            <button
              type="button"
              onClick={() => onEnterConsole("executive")}
              className="font-medium text-teal-300 transition-colors hover:text-teal-200"
            >
              Proceed to Executive Intelligence Dashboard &rarr;
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
