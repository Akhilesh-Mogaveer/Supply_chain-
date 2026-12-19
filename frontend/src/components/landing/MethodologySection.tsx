import { useState } from "react";
import { AlertCircle, ArrowRight, RefreshCw } from "lucide-react";
import { sccsApi } from "../../api/client";
import type { ConsoleTab, SingleSimulationData } from "../../types/sccs";
import { useScrollReveal } from "./useScrollReveal";

interface MethodologyStage {
  step: string;
  shortLabel: string;
  title: string;
  description: string;
  affectedLabel: string;
  explanation: string;
}

const METHODOLOGY_STAGES: MethodologyStage[] = [
  {
    step: "01",
    shortLabel: "Isolate",
    title: "Isolate Disrupted Supplier",
    description:
      "Clones the master network and removes selected supplier(s) in an independent scenario.",
    affectedLabel: "Removed: S · Downstream traversed: none yet",
    explanation:
      "SupplySight clones the 250-company, 445-edge master graph and isolates disrupted supplier S inside an independent scenario copy so the baseline network is never mutated.",
  },
  {
    step: "02",
    shortLabel: "Direct Exposure",
    title: "Traverse Direct Tier 1 Links",
    description:
      "Identifies immediate customers directly exposed at the shortest BFS hop (d = 1).",
    affectedLabel: "Removed: S · Tier 1 direct (d = 1): T1a, T1b",
    explanation:
      "Breadth-first traversal inspects outgoing supplier-to-customer links from S and marks immediate customers T1a and T1b at shortest hop distance d = 1.",
  },
  {
    step: "03",
    shortLabel: "Cascade",
    title: "Propagate Indirect Cascades",
    description:
      "Traces downstream reachability across deeper tiers while avoiding double counting.",
    affectedLabel: "Removed: S · Direct: T1a, T1b · Indirect (d >= 2): T2a, T2b",
    explanation:
      "Transitive reachability continues from Tier 1 to downstream firms T2a and T2b (4 total affected nodes) while union visited-set tracking prevents double counting.",
  },
  {
    step: "04",
    shortLabel: "Audit",
    title: "Audit Unaffected Suppliers",
    description:
      "Separates suppliers inside the affected set from strictly unaffected recorded suppliers outside it.",
    affectedLabel: "Affected: T1a, T1b, T2a, T2b · Unaffected outside set: Ext -> T2a",
    explanation:
      "Each exposed firm is audited against recorded outside suppliers: T2a retains an unaffected recorded supplier (Ext), whereas T2b has zero outside recorded suppliers.",
  },
];

interface SurroundingNode {
  id: string;
  cx: number;
  cy: number;
  r: number;
}

const SURROUNDING_NODES: SurroundingNode[] = [
  { id: "bg-1", cx: 48, cy: 132, r: 9.5 },
  { id: "bg-2", cx: 88, cy: 74, r: 9.5 },
  { id: "bg-3", cx: 158, cy: 52, r: 9.5 },
  { id: "bg-4", cx: 204, cy: 72, r: 9.5 },
  { id: "bg-5", cx: 300, cy: 36, r: 9.5 },
  { id: "bg-6", cx: 416, cy: 26, r: 9.5 },
  { id: "bg-7", cx: 422, cy: 238, r: 9.5 },
  { id: "bg-8", cx: 586, cy: 122, r: 9.5 },
  { id: "bg-9", cx: 634, cy: 162, r: 9.5 },
  { id: "bg-10", cx: 572, cy: 196, r: 9.5 },
  { id: "bg-11", cx: 616, cy: 234, r: 9.5 },
];

const SURROUNDING_EDGES: Array<[number, number, number, number]> = [
  [48, 132, 88, 74],
  [48, 132, 168, 132],
  [88, 74, 158, 52],
  [88, 74, 168, 132],
  [158, 52, 204, 72],
  [158, 52, 168, 132],
  [204, 72, 168, 132],
  [204, 72, 290, 82],
  [290, 82, 300, 36],
  [300, 36, 416, 26],
  [416, 26, 290, 82],
  [416, 26, 466, 82],
  [290, 178, 422, 238],
  [422, 238, 466, 178],
  [422, 238, 572, 196],
  [466, 82, 586, 122],
  [466, 178, 586, 122],
  [466, 178, 572, 196],
  [586, 122, 634, 162],
  [586, 122, 572, 196],
  [634, 162, 572, 196],
  [634, 162, 616, 234],
  [572, 196, 616, 234],
  [466, 178, 616, 234],
];

interface MethodologySectionProps {
  onEnterConsole: (tab?: ConsoleTab) => void;
}

export function MethodologySection({ onEnterConsole }: MethodologySectionProps) {
  const [activeStage, setActiveStage] = useState(0);
  const [viewMode, setViewMode] = useState<"illustrative" | "real">("illustrative");
  const [realSim, setRealSim] = useState<SingleSimulationData | null>(null);
  const [realLoading, setRealLoading] = useState(false);
  const [realError, setRealError] = useState<string | null>(null);

  const headingReveal = useScrollReveal<HTMLDivElement>(0.15);
  const cardsReveal = useScrollReveal<HTMLDivElement>(0.12);
  const diagramReveal = useScrollReveal<HTMLDivElement>(0.12);

  const stage = METHODOLOGY_STAGES[activeStage];

  const loadRealDemonstration = async () => {
    setViewMode("real");
    if (realSim || realLoading) return;
    setRealLoading(true);
    setRealError(null);
    try {
      const res = await sccsApi.runSingleSimulation({ target_company_id: "nvda" });
      setRealSim(res.data);
    } catch (err) {
      setRealError(
        err instanceof Error
          ? err.message
          : "Live FastAPI /api/v1 simulation endpoint unavailable."
      );
    } finally {
      setRealLoading(false);
    }
  };

  const retryRealDemonstration = () => {
    setRealSim(null);
    setRealError(null);
    setRealLoading(true);
    void sccsApi
      .runSingleSimulation({ target_company_id: "nvda" })
      .then((res) => {
        setRealSim(res.data);
      })
      .catch((err) => {
        setRealError(
          err instanceof Error
            ? err.message
            : "Live FastAPI /api/v1 simulation endpoint unavailable."
        );
      })
      .finally(() => {
        setRealLoading(false);
      });
  };

  const progressWidthPct = (activeStage / (METHODOLOGY_STAGES.length - 1)) * 100;

  const tier1Active = activeStage >= 1;
  const tier2Active = activeStage >= 2;
  const extActive = activeStage >= 3;

  return (
    <section
      id="methodology"
      className="border-t-2 border-[#1A2B45] bg-abyss py-16 text-slate-100 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {/* Two-column Neo-Brutalist Methodology Grid */}
        <div className="grid items-start gap-8 lg:grid-cols-[0.88fr_1.18fr]">
          {/* Left column — Header + Four stacked Neo-Brutalist stage cards */}
          <div>
            <div ref={headingReveal.ref}>
              <div
                className={`clip-mask-reveal ${
                  headingReveal.isVisible ? "is-visible" : ""
                }`}
              >
                <span className="inline-block rounded border-2 border-cyan-400/80 bg-[#0B2236] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-300 shadow-[3px_3px_0px_0px_#0E7490]">
                  THE SUPPLYSIGHT METHODOLOGY
                </span>

                <h2 className="mt-4 text-3xl font-bold leading-[1.12] tracking-tight text-white sm:text-4xl">
                  How SupplySight Models{" "}
                  <span className="mt-1 inline-block bg-[#0E7490]/45 px-2 py-0.5 text-cyan-100 shadow-[3px_3px_0px_0px_#0891B2]">
                    Disruption Propagation
                  </span>
                </h2>
              </div>

              <p
                className={`scroll-reveal mt-4 max-w-lg text-sm leading-relaxed text-slate-300 ${
                  headingReveal.isVisible ? "is-visible" : ""
                }`}
                style={{
                  transitionDelay: headingReveal.isVisible ? "180ms" : "0ms",
                }}
              >
                A four-stage simulation that traces how a supplier disruption cascades through the
                network and identifies unaffected recorded suppliers.
              </p>
            </div>

            <div ref={cardsReveal.ref} className="mt-6 flex flex-col gap-3.5">
              {METHODOLOGY_STAGES.map((item, idx) => {
                const isActive = activeStage === idx;
                return (
                  <div
                    key={item.step}
                    className={`methodology-card-reveal ${
                      cardsReveal.isVisible ? "is-visible" : ""
                    }`}
                    style={{
                      transitionDelay: cardsReveal.isVisible
                        ? `${idx * 150 + 180}ms`
                        : "0ms",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveStage(idx)}
                      aria-pressed={isActive}
                      className={`flex w-full items-stretch gap-3.5 rounded-md border-2 p-4 text-left transition-[transform,border-color,background-color,box-shadow] duration-200 ease-out active:translate-y-0.5 active:shadow-[2px_2px_0px_0px_#0E7490] ${
                        isActive
                          ? "border-cyan-300 bg-[#0B2236] shadow-[6px_6px_0px_0px_#0891B2]"
                          : "border-[#314768] bg-[#0D1729] shadow-[4px_4px_0px_0px_#0E7490] hover:-translate-y-1 hover:border-cyan-300 hover:bg-[#0D243A] hover:shadow-[6px_6px_0px_0px_#0891B2]"
                      }`}
                    >
                      <div
                        className={`flex shrink-0 items-center border-r-2 pr-3.5 ${
                          isActive ? "border-cyan-400/50" : "border-[#2A3F5E]"
                        }`}
                      >
                        <span
                          className={`grid h-9 w-9 place-items-center rounded border-2 font-mono text-xs font-bold tabular-nums ${
                            isActive
                              ? "border-cyan-300 bg-cyan-400 text-slate-950"
                              : "border-[#3B5478] bg-[#070C16] text-slate-200"
                          }`}
                        >
                          {item.step}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold leading-snug text-white">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-300">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right column — Neo-Brutalist Interactive Network Diagram Frame */}
          <div
            ref={diagramReveal.ref}
            className={`scroll-reveal rounded-md border-2 border-[#314768] bg-[#0D1729] p-4 shadow-[6px_6px_0px_0px_#0E7490] sm:p-5 ${
              diagramReveal.isVisible ? "is-visible" : ""
            }`}
            style={{
              transitionDelay: diagramReveal.isVisible ? "140ms" : "0ms",
            }}
          >
            {/* Panel Header + Mode Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b-2 border-[#233550] pb-3.5">
              <div className="rounded border-2 border-cyan-400 bg-[#0B2B40] px-3 py-1 text-sm font-bold text-cyan-200 shadow-[3px_3px_0px_0px_#0E7490]">
                Disruption Propagation
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode("illustrative")}
                  aria-pressed={viewMode === "illustrative"}
                  className={`rounded border-2 px-2.5 py-1 text-xs font-bold transition-colors ${
                    viewMode === "illustrative"
                      ? "border-cyan-300 bg-cyan-400 text-slate-950 shadow-[2px_2px_0px_0px_#0E7490]"
                      : "border-[#314768] bg-[#070C16] text-slate-300 hover:border-cyan-400/70 hover:text-white"
                  }`}
                >
                  Illustrative Scenario
                </button>
                <button
                  type="button"
                  onClick={() => void loadRealDemonstration()}
                  aria-pressed={viewMode === "real"}
                  className={`rounded border-2 px-2.5 py-1 text-xs font-bold transition-colors ${
                    viewMode === "real"
                      ? "border-cyan-300 bg-cyan-400 text-slate-950 shadow-[2px_2px_0px_0px_#0E7490]"
                      : "border-[#314768] bg-[#070C16] text-slate-300 hover:border-cyan-400/70 hover:text-white"
                  }`}
                >
                  Real Network Data
                </button>
              </div>
            </div>

            {viewMode === "illustrative" ? (
              <>
                <p className="mt-3 text-xs text-slate-400">
                  Illustrative methodology scenario only — schematic nodes (S, T1a–T2b, Ext) do not represent real SupplySight firms or simulation output.
                </p>

                {/* Process Diagram Grid Canvas */}
                <div className="mt-3 overflow-hidden rounded border-2 border-[#2A4060] bg-[#070D1A]">
                  <svg
                    viewBox="0 0 680 265"
                    className="block h-auto w-full"
                    role="img"
                    aria-label="Illustrative four-stage disruption propagation diagram showing S, T1a, T1b, T2a, T2b, Ext, and surrounding network nodes"
                  >
                    <defs>
                      <pattern
                        id="sccs-method-grid"
                        width="28"
                        height="28"
                        patternUnits="userSpaceOnUse"
                      >
                        <path
                          d="M 28 0 L 0 0 0 28"
                          fill="none"
                          stroke="#122136"
                          strokeWidth="1"
                        />
                      </pattern>
                    </defs>
                    <rect width="680" height="265" fill="url(#sccs-method-grid)" />

                    {/* Surrounding context edges */}
                    {SURROUNDING_EDGES.map(([x1, y1, x2, y2], idx) => (
                      <line
                        key={idx}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#253B59"
                        strokeWidth="1.35"
                      />
                    ))}

                    {/* Surrounding context nodes */}
                    {SURROUNDING_NODES.map((n) => (
                      <circle
                        key={n.id}
                        cx={n.cx}
                        cy={n.cy}
                        r={n.r}
                        fill="#1A2942"
                        stroke="#64748B"
                        strokeWidth="1.6"
                      />
                    ))}

                    {/* Base Muted Cascade Paths (always visible for smooth stage transitions) */}
                    <line
                      x1="168"
                      y1="132"
                      x2="290"
                      y2="82"
                      stroke="#38BDF8"
                      strokeOpacity={tier1Active ? "0.25" : "0.55"}
                      strokeWidth="2"
                      strokeDasharray="6 5"
                      className={!tier1Active ? "animate-edge-flow" : undefined}
                    />
                    <line
                      x1="168"
                      y1="132"
                      x2="290"
                      y2="178"
                      stroke="#38BDF8"
                      strokeOpacity={tier1Active ? "0.25" : "0.55"}
                      strokeWidth="2"
                      strokeDasharray="6 5"
                      className={!tier1Active ? "animate-edge-flow" : undefined}
                    />
                    <line
                      x1="290"
                      y1="82"
                      x2="466"
                      y2="82"
                      stroke="#3B5478"
                      strokeWidth="1.8"
                    />
                    <line
                      x1="290"
                      y1="178"
                      x2="466"
                      y2="178"
                      stroke="#3B5478"
                      strokeWidth="1.8"
                    />
                    <line
                      x1="588"
                      y1="52"
                      x2="466"
                      y2="82"
                      stroke="#475569"
                      strokeWidth="1.6"
                      strokeDasharray="7 5"
                      className={!extActive ? "animate-edge-flow" : undefined}
                    />

                    {/* Progressive Draw Cascade Edges (SVG stroke-dasharray / stroke-dashoffset) */}
                    <line
                      x1="168"
                      y1="132"
                      x2="290"
                      y2="82"
                      pathLength={100}
                      stroke="#FDE68A"
                      strokeWidth="3.2"
                      strokeDasharray="100"
                      strokeDashoffset={tier1Active ? 0 : 100}
                      style={{
                        transition:
                          "stroke-dashoffset 680ms cubic-bezier(0.22, 1, 0.36, 1)",
                      }}
                    />
                    <line
                      x1="168"
                      y1="132"
                      x2="290"
                      y2="178"
                      pathLength={100}
                      stroke="#FDE68A"
                      strokeWidth="3.2"
                      strokeDasharray="100"
                      strokeDashoffset={tier1Active ? 0 : 100}
                      style={{
                        transition:
                          "stroke-dashoffset 680ms cubic-bezier(0.22, 1, 0.36, 1) 100ms",
                      }}
                    />
                    <line
                      x1="290"
                      y1="82"
                      x2="466"
                      y2="82"
                      pathLength={100}
                      stroke="#FDE68A"
                      strokeWidth="3.2"
                      strokeDasharray="100"
                      strokeDashoffset={tier2Active ? 0 : 100}
                      style={{
                        transition:
                          "stroke-dashoffset 720ms cubic-bezier(0.22, 1, 0.36, 1) 180ms",
                      }}
                    />
                    <line
                      x1="290"
                      y1="178"
                      x2="466"
                      y2="178"
                      pathLength={100}
                      stroke="#FDE68A"
                      strokeWidth="3.2"
                      strokeDasharray="100"
                      strokeDashoffset={tier2Active ? 0 : 100}
                      style={{
                        transition:
                          "stroke-dashoffset 720ms cubic-bezier(0.22, 1, 0.36, 1) 280ms",
                      }}
                    />
                    <line
                      x1="588"
                      y1="52"
                      x2="466"
                      y2="82"
                      pathLength={100}
                      stroke="#86EFAC"
                      strokeWidth="3"
                      strokeDasharray="100"
                      strokeDashoffset={extActive ? 0 : 100}
                      style={{
                        transition:
                          "stroke-dashoffset 680ms cubic-bezier(0.22, 1, 0.36, 1) 140ms",
                      }}
                    />

                    {/* Subtle flowing dash overlay on active propagation lines */}
                    {tier1Active ? (
                      <>
                        <line
                          x1="168"
                          y1="132"
                          x2="290"
                          y2="82"
                          stroke="#FFFFFF"
                          strokeWidth="2.2"
                          strokeDasharray="8 14"
                          strokeOpacity="0.7"
                          className="animate-edge-flow"
                        />
                        <line
                          x1="168"
                          y1="132"
                          x2="290"
                          y2="178"
                          stroke="#FFFFFF"
                          strokeWidth="2.2"
                          strokeDasharray="8 14"
                          strokeOpacity="0.7"
                          className="animate-edge-flow"
                        />
                      </>
                    ) : null}

                    {tier2Active ? (
                      <>
                        <line
                          x1="290"
                          y1="82"
                          x2="466"
                          y2="82"
                          stroke="#FFFFFF"
                          strokeWidth="2.2"
                          strokeDasharray="8 14"
                          strokeOpacity="0.7"
                          className="animate-edge-flow"
                        />
                        <line
                          x1="290"
                          y1="178"
                          x2="466"
                          y2="178"
                          stroke="#FFFFFF"
                          strokeWidth="2.2"
                          strokeDasharray="8 14"
                          strokeOpacity="0.7"
                          className="animate-edge-flow"
                        />
                      </>
                    ) : null}

                    {extActive ? (
                      <line
                        x1="588"
                        y1="52"
                        x2="466"
                        y2="82"
                        stroke="#DCFCE7"
                        strokeWidth="2.2"
                        strokeDasharray="7 12"
                        strokeOpacity="0.8"
                        className="animate-edge-flow"
                      />
                    ) : null}

                    {/* Stage 01 Outgoing Scan Signal Particles (live right on scroll entry) */}
                    {!tier1Active ? (
                      <>
                        <g data-particle="scan-a">
                          <circle r="7.5" fill="#22D3EE" opacity="0.35">
                            <animateMotion
                              dur="2s"
                              repeatCount="indefinite"
                              path="M 168 132 L 290 82"
                            />
                          </circle>
                          <circle r="3.6" fill="#67E8F9">
                            <animateMotion
                              dur="2s"
                              repeatCount="indefinite"
                              path="M 168 132 L 290 82"
                            />
                          </circle>
                        </g>
                        <g data-particle="scan-b">
                          <circle r="7.5" fill="#22D3EE" opacity="0.35">
                            <animateMotion
                              dur="2s"
                              begin="0.65s"
                              repeatCount="indefinite"
                              path="M 168 132 L 290 178"
                            />
                          </circle>
                          <circle r="3.6" fill="#67E8F9">
                            <animateMotion
                              dur="2s"
                              begin="0.65s"
                              repeatCount="indefinite"
                              path="M 168 132 L 290 178"
                            />
                          </circle>
                        </g>
                      </>
                    ) : null}

                    {/* Travelling Signal Particles along active propagation links */}
                    {tier1Active ? (
                      <>
                        <g data-particle="tier1-a">
                          <circle r="8" fill="#FDE68A" opacity="0.4">
                            <animateMotion
                              dur="1.55s"
                              repeatCount="indefinite"
                              path="M 168 132 L 290 82"
                            />
                          </circle>
                          <circle r="3.8" fill="#FFFFFF">
                            <animateMotion
                              dur="1.55s"
                              repeatCount="indefinite"
                              path="M 168 132 L 290 82"
                            />
                          </circle>
                        </g>
                        <g data-particle="tier1-b">
                          <circle r="8" fill="#FDE68A" opacity="0.4">
                            <animateMotion
                              dur="1.55s"
                              begin="0.28s"
                              repeatCount="indefinite"
                              path="M 168 132 L 290 178"
                            />
                          </circle>
                          <circle r="3.8" fill="#FFFFFF">
                            <animateMotion
                              dur="1.55s"
                              begin="0.28s"
                              repeatCount="indefinite"
                              path="M 168 132 L 290 178"
                            />
                          </circle>
                        </g>
                      </>
                    ) : null}

                    {tier2Active ? (
                      <>
                        <g data-particle="tier2-a">
                          <circle r="8" fill="#FDE68A" opacity="0.4">
                            <animateMotion
                              dur="1.75s"
                              begin="0.4s"
                              repeatCount="indefinite"
                              path="M 290 82 L 466 82"
                            />
                          </circle>
                          <circle r="3.8" fill="#FFFFFF">
                            <animateMotion
                              dur="1.75s"
                              begin="0.4s"
                              repeatCount="indefinite"
                              path="M 290 82 L 466 82"
                            />
                          </circle>
                        </g>
                        <g data-particle="tier2-b">
                          <circle r="8" fill="#FDE68A" opacity="0.4">
                            <animateMotion
                              dur="1.75s"
                              begin="0.68s"
                              repeatCount="indefinite"
                              path="M 290 178 L 466 178"
                            />
                          </circle>
                          <circle r="3.8" fill="#FFFFFF">
                            <animateMotion
                              dur="1.75s"
                              begin="0.68s"
                              repeatCount="indefinite"
                              path="M 290 178 L 466 178"
                            />
                          </circle>
                        </g>
                      </>
                    ) : null}

                    {extActive ? (
                      <g data-particle="ext-supply">
                        <circle r="8" fill="#86EFAC" opacity="0.45">
                          <animateMotion
                            dur="1.65s"
                            begin="0.15s"
                            repeatCount="indefinite"
                            path="M 588 52 L 466 82"
                          />
                        </circle>
                        <circle r="3.8" fill="#FFFFFF">
                          <animateMotion
                            dur="1.65s"
                            begin="0.15s"
                            repeatCount="indefinite"
                            path="M 588 52 L 466 82"
                          />
                        </circle>
                      </g>
                    ) : null}

                    {/* Node S (Disrupted Supplier) + scale-in & gentle pulse halo */}
                    <g
                      className={`graph-node-reveal ${
                        diagramReveal.isVisible ? "is-visible" : ""
                      }`}
                    >
                      <circle
                        cx="168"
                        cy="132"
                        r="31"
                        fill="none"
                        stroke="#F87171"
                        strokeWidth="2.6"
                        className="animate-node-ring"
                      />
                      <circle
                        cx="168"
                        cy="132"
                        r="30"
                        fill="#F87171"
                        stroke="#050911"
                        strokeWidth="3"
                      />
                      <text
                        x="168"
                        y="139"
                        textAnchor="middle"
                        fill="#050911"
                        fontSize="21"
                        fontWeight="800"
                        fontFamily="Inter, sans-serif"
                      >
                        S
                      </text>
                    </g>

                    {/* Label under S */}
                    <rect
                      x="102"
                      y="170"
                      width="132"
                      height="25"
                      rx="4"
                      fill="#0B2236"
                      stroke="#22D3EE"
                      strokeWidth="1.8"
                    />
                    <text
                      x="168"
                      y="186.5"
                      textAnchor="middle"
                      fill="#E2E8F0"
                      fontSize="11.5"
                      fontWeight="700"
                      fontFamily="Inter, sans-serif"
                    >
                      Disrupted Supplier
                    </text>

                    {/* Node T1a */}
                    <g
                      className={`graph-node-reveal ${
                        diagramReveal.isVisible ? "is-visible" : ""
                      }`}
                      style={{
                        transitionDelay: diagramReveal.isVisible ? "100ms" : "0ms",
                      }}
                    >
                      {tier1Active ? (
                        <circle
                          cx="290"
                          cy="82"
                          r="26"
                          fill="none"
                          stroke="#FDE68A"
                          strokeWidth="2"
                          className="animate-node-ring"
                          style={{ animationDelay: "180ms" }}
                        />
                      ) : null}
                      <circle
                        cx="290"
                        cy="82"
                        r="25"
                        fill={tier1Active ? "#FDE68A" : "#10223B"}
                        stroke={tier1Active ? "#050911" : "#64748B"}
                        strokeWidth={tier1Active ? "2.8" : "1.8"}
                        style={{ transition: "fill 420ms ease 120ms, stroke 420ms ease 120ms" }}
                      />
                      <text
                        x="290"
                        y="88"
                        textAnchor="middle"
                        fill={tier1Active ? "#050911" : "#E2E8F0"}
                        fontSize="14.5"
                        fontWeight="800"
                        fontFamily="Inter, sans-serif"
                      >
                        T1a
                      </text>
                    </g>

                    {/* Node T1b */}
                    <g
                      className={`graph-node-reveal ${
                        diagramReveal.isVisible ? "is-visible" : ""
                      }`}
                      style={{
                        transitionDelay: diagramReveal.isVisible ? "160ms" : "0ms",
                      }}
                    >
                      {tier1Active ? (
                        <circle
                          cx="290"
                          cy="178"
                          r="26"
                          fill="none"
                          stroke="#FDE68A"
                          strokeWidth="2"
                          className="animate-node-ring"
                          style={{ animationDelay: "320ms" }}
                        />
                      ) : null}
                      <circle
                        cx="290"
                        cy="178"
                        r="25"
                        fill={tier1Active ? "#FDE68A" : "#10223B"}
                        stroke={tier1Active ? "#050911" : "#64748B"}
                        strokeWidth={tier1Active ? "2.8" : "1.8"}
                        style={{ transition: "fill 420ms ease 180ms, stroke 420ms ease 180ms" }}
                      />
                      <text
                        x="290"
                        y="184"
                        textAnchor="middle"
                        fill={tier1Active ? "#050911" : "#E2E8F0"}
                        fontSize="14.5"
                        fontWeight="800"
                        fontFamily="Inter, sans-serif"
                      >
                        T1b
                      </text>
                    </g>

                    {/* Node T2a */}
                    <g
                      className={`graph-node-reveal ${
                        diagramReveal.isVisible ? "is-visible" : ""
                      }`}
                      style={{
                        transitionDelay: diagramReveal.isVisible ? "220ms" : "0ms",
                      }}
                    >
                      {tier2Active ? (
                        <circle
                          cx="466"
                          cy="82"
                          r="26"
                          fill="none"
                          stroke="#FDE68A"
                          strokeWidth="2"
                          className="animate-node-ring"
                          style={{ animationDelay: "420ms" }}
                        />
                      ) : null}
                      <circle
                        cx="466"
                        cy="82"
                        r="25"
                        fill={tier2Active ? "#FDE68A" : "#10223B"}
                        stroke={tier2Active ? "#050911" : "#64748B"}
                        strokeWidth={tier2Active ? "2.8" : "1.8"}
                        style={{ transition: "fill 420ms ease 280ms, stroke 420ms ease 280ms" }}
                      />
                      <text
                        x="466"
                        y="88"
                        textAnchor="middle"
                        fill={tier2Active ? "#050911" : "#E2E8F0"}
                        fontSize="14.5"
                        fontWeight="800"
                        fontFamily="Inter, sans-serif"
                      >
                        T2a
                      </text>
                    </g>

                    {/* Node T2b */}
                    <g
                      className={`graph-node-reveal ${
                        diagramReveal.isVisible ? "is-visible" : ""
                      }`}
                      style={{
                        transitionDelay: diagramReveal.isVisible ? "280ms" : "0ms",
                      }}
                    >
                      {tier2Active ? (
                        <circle
                          cx="466"
                          cy="178"
                          r="26"
                          fill="none"
                          stroke="#FDE68A"
                          strokeWidth="2"
                          className="animate-node-ring"
                          style={{ animationDelay: "560ms" }}
                        />
                      ) : null}
                      <circle
                        cx="466"
                        cy="178"
                        r="25"
                        fill={tier2Active ? "#FDE68A" : "#10223B"}
                        stroke={tier2Active ? "#050911" : "#64748B"}
                        strokeWidth={tier2Active ? "2.8" : "1.8"}
                        style={{ transition: "fill 420ms ease 340ms, stroke 420ms ease 340ms" }}
                      />
                      <text
                        x="466"
                        y="184"
                        textAnchor="middle"
                        fill={tier2Active ? "#050911" : "#E2E8F0"}
                        fontSize="14.5"
                        fontWeight="800"
                        fontFamily="Inter, sans-serif"
                      >
                        T2b
                      </text>
                    </g>

                    {/* Node Ext (Unaffected Recorded Supplier) */}
                    <g
                      className={`graph-node-reveal ${
                        diagramReveal.isVisible ? "is-visible" : ""
                      }`}
                      style={{
                        transitionDelay: diagramReveal.isVisible ? "340ms" : "0ms",
                      }}
                    >
                      {extActive ? (
                        <circle
                          cx="588"
                          cy="52"
                          r="25"
                          fill="none"
                          stroke="#86EFAC"
                          strokeWidth="2.2"
                          className="animate-node-ring"
                        />
                      ) : null}
                      <circle
                        cx="588"
                        cy="52"
                        r="24"
                        fill={extActive ? "#86EFAC" : "#10223B"}
                        stroke={extActive ? "#050911" : "#64748B"}
                        strokeWidth={extActive ? "2.8" : "1.8"}
                        style={{ transition: "fill 420ms ease 200ms, stroke 420ms ease 200ms" }}
                      />
                      <text
                        x="588"
                        y="58"
                        textAnchor="middle"
                        fill={extActive ? "#050911" : "#E2E8F0"}
                        fontSize="14"
                        fontWeight="800"
                        fontFamily="Inter, sans-serif"
                      >
                        Ext
                      </text>
                    </g>

                    {/* Stage 04 audit callouts */}
                    {extActive ? (
                      <>
                        <text
                          x="466"
                          y="120"
                          textAnchor="middle"
                          fill="#86EFAC"
                          fontSize="10"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          Has Ext outside set
                        </text>
                        <text
                          x="466"
                          y="216"
                          textAnchor="middle"
                          fill="#FCA5A5"
                          fontSize="10"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          0 outside suppliers
                        </text>
                      </>
                    ) : null}
                  </svg>
                </div>

                {/* Legend Bar */}
                <div className="mt-3 grid grid-cols-2 gap-2.5 rounded border-2 border-[#2A4060] bg-[#070D1A] px-3.5 py-2.5 sm:grid-cols-4">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-full border-2 border-[#050911] bg-[#F87171]"
                    />
                    <div className="leading-tight">
                      <div className="text-[11px] font-bold text-white">Disrupted</div>
                      <div className="text-[10px] text-slate-400">Removed supplier</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-full border-2 border-[#050911] bg-[#FDE68A]"
                    />
                    <div className="leading-tight">
                      <div className="text-[11px] font-bold text-white">Affected</div>
                      <div className="text-[10px] text-slate-400">Exposed / downstream</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-full border-2 border-[#050911] bg-[#86EFAC]"
                    />
                    <div className="leading-tight">
                      <div className="text-[11px] font-bold text-white">
                        Unaffected Recorded
                      </div>
                      <div className="text-[10px] text-slate-400">Alternative supplier</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-full border-2 border-slate-500 bg-[#1A2942]"
                    />
                    <div className="leading-tight">
                      <div className="text-[11px] font-bold text-white">Other Node</div>
                      <div className="text-[10px] text-slate-400">Supplier / customer</div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              /* Real Network Graph Data Demonstration Mode */
              <div className="mt-3 rounded border-2 border-[#2A4060] bg-[#070D1A] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#1B2D45] pb-2.5">
                  <span className="font-mono text-xs font-bold text-cyan-300">
                    Live FastAPI /api/v1 Sample · Nvidia (nvda)
                  </span>
                  <button
                    type="button"
                    onClick={() => onEnterConsole("simulator")}
                    className="inline-flex items-center gap-1 rounded border-2 border-cyan-400/70 bg-[#0B2236] px-2.5 py-1 text-xs font-bold text-cyan-200 shadow-[2px_2px_0px_0px_#0E7490] hover:bg-cyan-400 hover:text-slate-950"
                  >
                    <span>Open Simulation Workbench</span>
                    <ArrowRight size={12} aria-hidden="true" />
                  </button>
                </div>

                {realLoading ? (
                  <div className="py-10 font-mono text-xs text-slate-400">
                    Querying live `POST /api/v1/simulations/single` for `nvda`...
                  </div>
                ) : realError ? (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded border-2 border-amber-400/50 bg-amber-500/10 p-3 text-xs text-amber-200">
                    <div className="flex items-center gap-2">
                      <AlertCircle size={15} className="shrink-0 text-amber-300" aria-hidden="true" />
                      <span>
                        Live SupplySight API unavailable ({realError}). Real simulation counts are never
                        fabricated offline.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={retryRealDemonstration}
                      className="inline-flex items-center gap-1 rounded border-2 border-amber-400/60 bg-[#0D1729] px-2.5 py-1 font-bold text-amber-200 hover:text-white"
                    >
                      <RefreshCw size={12} aria-hidden="true" />
                      Retry
                    </button>
                  </div>
                ) : realSim ? (
                  <div className="mt-3 space-y-3">
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="rounded border-2 border-[#2A4060] bg-[#0D1729] p-2.5">
                        <div className="text-[11px] font-medium text-slate-400">Master Graph</div>
                        <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-white">
                          {realSim.master_graph_nodes_after} / {realSim.master_graph_edges_after}
                        </div>
                        <div className="text-[10px] text-slate-400">nodes / edges</div>
                      </div>
                      <div
                        className={`rounded border-2 p-2.5 ${
                          activeStage === 1
                            ? "border-amber-400 bg-[#0D1729]"
                            : "border-[#2A4060] bg-[#0D1729]"
                        }`}
                      >
                        <div className="text-[11px] font-medium text-slate-400">Tier 1 (d=1)</div>
                        <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-white">
                          {realSim.total_direct_customers}
                        </div>
                        <div className="text-[10px] text-slate-400">direct firms</div>
                      </div>
                      <div
                        className={`rounded border-2 p-2.5 ${
                          activeStage === 2
                            ? "border-cyan-400 bg-[#0D1729]"
                            : "border-[#2A4060] bg-[#0D1729]"
                        }`}
                      >
                        <div className="text-[11px] font-medium text-slate-400">Cascade Reach</div>
                        <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-white">
                          {realSim.total_downstream_reachable}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {realSim.total_indirect_companies} indirect · {realSim.maximum_cascade_depth} tiers
                        </div>
                      </div>
                      <div
                        className={`rounded border-2 p-2.5 ${
                          activeStage === 3
                            ? "border-emerald-400 bg-[#0D1729]"
                            : "border-[#2A4060] bg-[#0D1729]"
                        }`}
                      >
                        <div className="text-[11px] font-medium text-slate-400">Audit Resilience</div>
                        <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-white">
                          {realSim.structural_resilience_percentage.toFixed(2)}%
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {realSim.companies_with_unaffected_suppliers} w/ ext ·{" "}
                          {realSim.companies_without_unaffected_suppliers} w/o
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-slate-300">
                      Observed from verified SupplySight graph ({realSim.percentage_of_network_exposed.toFixed(2)}% network reachability when isolating {realSim.target_company_name}).
                    </p>
                  </div>
                ) : null}
              </div>
            )}

            {/* Four-Stage Neo-Brutalist Progress Indicator Below the Network */}
            <div className="mt-5 px-2">
              <div className="relative mx-auto max-w-lg">
                {/* Connecting Track */}
                <div
                  aria-hidden="true"
                  className="absolute left-[12.5%] right-[12.5%] top-[19px] h-[3px] bg-[#253B59]"
                />
                <div
                  aria-hidden="true"
                  className="absolute left-[12.5%] top-[19px] h-[3px] bg-cyan-400 transition-all duration-200"
                  style={{
                    width: `calc(75% * ${progressWidthPct / 100})`,
                  }}
                />

                <div className="relative grid grid-cols-4 gap-2">
                  {METHODOLOGY_STAGES.map((item, idx) => {
                    const reached = idx <= activeStage;
                    const current = idx === activeStage;
                    return (
                      <button
                        key={item.step}
                        type="button"
                        onClick={() => setActiveStage(idx)}
                        aria-current={current ? "step" : undefined}
                        className="group flex flex-col items-center gap-1.5 text-center"
                      >
                        <span
                          className={`grid h-10 w-10 place-items-center rounded-full border-2 font-mono text-xs font-bold transition-colors ${
                            reached
                              ? "border-cyan-300 bg-cyan-400 text-slate-950 shadow-[2px_2px_0px_0px_#0E7490]"
                              : "border-[#3B5478] bg-[#070D1A] text-slate-300 group-hover:border-cyan-400/70"
                          }`}
                        >
                          {item.step}
                        </span>
                        <span
                          className={`text-[11px] leading-tight ${
                            current
                              ? "font-bold text-white"
                              : "font-medium text-slate-400"
                          }`}
                        >
                          {item.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Active Stage Readout & Explanation */}
            <div className="mt-4 rounded border-2 border-[#2A4060] bg-[#070D1A] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">
                  Stage {stage.step} — {stage.title}
                </span>
                <span className="font-mono text-[11px] font-bold text-cyan-300">
                  {stage.affectedLabel}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {stage.explanation}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
