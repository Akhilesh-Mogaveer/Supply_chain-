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

const CARD_SURFACE_CLASSES = [
  "",
  "nb-surface-alt",
  "nb-surface-accent-soft",
  "",
] as const;

const CARD_STAGGER_CLASSES = [
  "nb-stagger-1",
  "nb-stagger-2",
  "nb-stagger-3",
  "nb-stagger-4",
] as const;

const PROGRESS_BAR_CLASSES = [
  "nb-progress-0",
  "nb-progress-1",
  "nb-progress-2",
  "nb-progress-3",
] as const;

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

  const tier1Active = activeStage >= 1;
  const tier2Active = activeStage >= 2;
  const extActive = activeStage >= 3;
  const progressClass = PROGRESS_BAR_CLASSES[activeStage] ?? PROGRESS_BAR_CLASSES[0];

  return (
    <section
      id="methodology"
      className="border-t-2 border-[var(--ink)] bg-[var(--paper)] py-16 text-[var(--ink)] sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid items-start gap-8 lg:grid-cols-[0.88fr_1.18fr]">
          {/* Left column — Header + Four Neo-Brutalist stage cards */}
          <div>
            <div ref={headingReveal.ref}>
              <div
                className={`scroll-reveal ${
                  headingReveal.isVisible ? "is-visible" : ""
                }`}
              >
                <span className="inline-block rounded-[4px] border-2 border-[var(--ink)] bg-[var(--accent)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink)] shadow-[var(--shadow-sm)]">
                  THE SUPPLYSIGHT METHODOLOGY
                </span>

                <h2 className="font-display mt-4 text-3xl font-bold leading-[1.1] tracking-tight text-[var(--ink)] sm:text-4xl">
                  How SupplySight Models{" "}
                  <span className="mt-1 inline-block border-b-[3px] border-[var(--ink)] bg-[var(--accent)] px-2 py-0.5 text-[var(--ink)]">
                    Disruption Propagation
                  </span>
                </h2>
              </div>

              <p
                className={`scroll-reveal nb-stagger-1 mt-4 max-w-lg text-sm leading-relaxed text-[var(--ink-soft)] ${
                  headingReveal.isVisible ? "is-visible" : ""
                }`}
              >
                A four-stage simulation that traces how a supplier disruption cascades through the
                network and identifies unaffected recorded suppliers.
              </p>
            </div>

            <div ref={cardsReveal.ref} className="mt-6 flex flex-col gap-3.5">
              {METHODOLOGY_STAGES.map((item, idx) => {
                const isActive = activeStage === idx;
                const surfaceClass = CARD_SURFACE_CLASSES[idx] ?? "";
                const staggerClass = CARD_STAGGER_CLASSES[idx] ?? "";
                return (
                  <div
                    key={item.step}
                    className={`methodology-card-reveal ${
                      cardsReveal.isVisible ? `is-visible ${staggerClass}` : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveStage(idx)}
                      aria-pressed={isActive}
                      className={`nb-panel ${surfaceClass} flex w-full items-stretch gap-3.5 p-4 text-left transition-transform duration-150 ${
                        isActive
                          ? "-translate-x-0.5 -translate-y-0.5 border-l-[6px] border-l-[var(--ink)] shadow-[var(--shadow-lg)]"
                          : "hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lg)]"
                      }`}
                    >
                      <div className="flex shrink-0 items-center border-r-2 border-[var(--ink)] pr-3.5">
                        <span
                          className={`grid h-9 w-9 place-items-center rounded-[4px] border-2 border-[var(--ink)] font-mono text-xs font-bold tabular-nums text-[var(--ink)] ${
                            isActive
                              ? "bg-[var(--accent)] shadow-[var(--shadow-sm)]"
                              : "bg-[var(--accent)]"
                          }`}
                        >
                          {item.step}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-sm font-bold leading-snug text-[var(--ink)]">
                            {item.title}
                          </h3>
                          {isActive ? (
                            <span className="shrink-0 rounded-[4px] border-2 border-[var(--ink)] bg-[var(--ink)] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[var(--surface)]">
                              Active
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--ink-soft)]">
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
            className={`scroll-reveal nb-panel p-4 sm:p-5 ${
              diagramReveal.isVisible ? "is-visible nb-stagger-1" : ""
            }`}
          >
            {/* Panel Header + Mode Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b-2 border-[var(--ink)] pb-3.5">
              <div className="rounded-[4px] border-2 border-[var(--ink)] bg-[var(--accent)] px-3 py-1 font-display text-sm font-bold text-[var(--ink)] shadow-[var(--shadow-sm)]">
                Disruption Propagation
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode("illustrative")}
                  aria-pressed={viewMode === "illustrative"}
                  className={`nb-button px-2.5 py-1 text-xs ${
                    viewMode === "illustrative" ? "" : "nb-button-secondary"
                  }`}
                >
                  Illustrative Scenario
                </button>
                <button
                  type="button"
                  onClick={() => void loadRealDemonstration()}
                  aria-pressed={viewMode === "real"}
                  className={`nb-button px-2.5 py-1 text-xs ${
                    viewMode === "real" ? "" : "nb-button-secondary"
                  }`}
                >
                  Real Network Data
                </button>
              </div>
            </div>

            {viewMode === "illustrative" ? (
              <>
                <p className="mt-3 text-xs font-medium text-[var(--ink-soft)]">
                  Illustrative methodology scenario only — schematic nodes (S, T1a–T2b, Ext) do not represent real SupplySight firms or simulation output.
                </p>

                {/* Process Diagram Grid Canvas */}
                <div className="nb-well mt-3 overflow-hidden">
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
                          stroke="var(--ink)"
                          strokeOpacity="0.08"
                          strokeWidth="1"
                        />
                      </pattern>
                    </defs>
                    <rect width="680" height="265" fill="var(--paper)" />
                    <rect width="680" height="265" fill="url(#sccs-method-grid)" />

                    {/* Surrounding context edges */}
                    {SURROUNDING_EDGES.map(([x1, y1, x2, y2], idx) => (
                      <line
                        key={idx}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="var(--ink)"
                        strokeOpacity="0.2"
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
                        fill="var(--surface)"
                        stroke="var(--ink)"
                        strokeOpacity="0.45"
                        strokeWidth="1.6"
                      />
                    ))}

                    {/* Base Muted Cascade Paths */}
                    <line
                      x1="168"
                      y1="132"
                      x2="290"
                      y2="82"
                      stroke="var(--ink)"
                      strokeOpacity={tier1Active ? "0.2" : "0.45"}
                      strokeWidth="2"
                      strokeDasharray="6 5"
                      className={!tier1Active ? "animate-edge-flow" : undefined}
                    />
                    <line
                      x1="168"
                      y1="132"
                      x2="290"
                      y2="178"
                      stroke="var(--ink)"
                      strokeOpacity={tier1Active ? "0.2" : "0.45"}
                      strokeWidth="2"
                      strokeDasharray="6 5"
                      className={!tier1Active ? "animate-edge-flow" : undefined}
                    />
                    <line
                      x1="290"
                      y1="82"
                      x2="466"
                      y2="82"
                      stroke="var(--ink)"
                      strokeOpacity="0.28"
                      strokeWidth="1.8"
                    />
                    <line
                      x1="290"
                      y1="178"
                      x2="466"
                      y2="178"
                      stroke="var(--ink)"
                      strokeOpacity="0.28"
                      strokeWidth="1.8"
                    />
                    <line
                      x1="588"
                      y1="52"
                      x2="466"
                      y2="82"
                      stroke="var(--ink)"
                      strokeOpacity="0.3"
                      strokeWidth="1.8"
                      strokeDasharray="7 5"
                      className={!extActive ? "animate-edge-flow" : undefined}
                    />

                    {/* Progressive Draw Cascade Edges */}
                    <line
                      x1="168"
                      y1="132"
                      x2="290"
                      y2="82"
                      pathLength={100}
                      stroke="var(--risk-high)"
                      strokeWidth="4"
                      strokeDasharray="100"
                      strokeDashoffset={tier1Active ? 0 : 100}
                      className="nb-edge-draw"
                    />
                    <line
                      x1="168"
                      y1="132"
                      x2="290"
                      y2="178"
                      pathLength={100}
                      stroke="var(--risk-high)"
                      strokeWidth="4"
                      strokeDasharray="100"
                      strokeDashoffset={tier1Active ? 0 : 100}
                      className="nb-edge-draw nb-stagger-1"
                    />
                    <line
                      x1="290"
                      y1="82"
                      x2="466"
                      y2="82"
                      pathLength={100}
                      stroke="var(--risk-high)"
                      strokeWidth="4"
                      strokeDasharray="100"
                      strokeDashoffset={tier2Active ? 0 : 100}
                      className="nb-edge-draw nb-stagger-2"
                    />
                    <line
                      x1="290"
                      y1="178"
                      x2="466"
                      y2="178"
                      pathLength={100}
                      stroke="var(--risk-high)"
                      strokeWidth="4"
                      strokeDasharray="100"
                      strokeDashoffset={tier2Active ? 0 : 100}
                      className="nb-edge-draw nb-stagger-3"
                    />
                    <line
                      x1="588"
                      y1="52"
                      x2="466"
                      y2="82"
                      pathLength={100}
                      stroke="var(--risk-low)"
                      strokeWidth="4"
                      strokeDasharray="100"
                      strokeDashoffset={extActive ? 0 : 100}
                      className="nb-edge-draw nb-stagger-1"
                    />

                    {/* Crisp dashed direction overlay on active links */}
                    {tier1Active ? (
                      <>
                        <line
                          x1="168"
                          y1="132"
                          x2="290"
                          y2="82"
                          stroke="var(--ink)"
                          strokeWidth="2"
                          strokeDasharray="8 14"
                          strokeOpacity="0.85"
                          className="animate-edge-flow"
                        />
                        <line
                          x1="168"
                          y1="132"
                          x2="290"
                          y2="178"
                          stroke="var(--ink)"
                          strokeWidth="2"
                          strokeDasharray="8 14"
                          strokeOpacity="0.85"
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
                          stroke="var(--ink)"
                          strokeWidth="2"
                          strokeDasharray="8 14"
                          strokeOpacity="0.85"
                          className="animate-edge-flow"
                        />
                        <line
                          x1="290"
                          y1="178"
                          x2="466"
                          y2="178"
                          stroke="var(--ink)"
                          strokeWidth="2"
                          strokeDasharray="8 14"
                          strokeOpacity="0.85"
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
                        stroke="var(--ink)"
                        strokeWidth="2"
                        strokeDasharray="7 12"
                        strokeOpacity="0.85"
                        className="animate-edge-flow"
                      />
                    ) : null}

                    {/* Stage 01 Outgoing Scan Signal Particles */}
                    {!tier1Active ? (
                      <>
                        <g data-particle="scan-a">
                          <circle r="4.2" fill="var(--ink)">
                            <animateMotion
                              dur="2s"
                              repeatCount="indefinite"
                              path="M 168 132 L 290 82"
                            />
                          </circle>
                        </g>
                        <g data-particle="scan-b">
                          <circle r="4.2" fill="var(--ink)">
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
                          <circle r="4.5" fill="var(--ink)" stroke="var(--surface)" strokeWidth="1.5">
                            <animateMotion
                              dur="1.55s"
                              repeatCount="indefinite"
                              path="M 168 132 L 290 82"
                            />
                          </circle>
                        </g>
                        <g data-particle="tier1-b">
                          <circle r="4.5" fill="var(--ink)" stroke="var(--surface)" strokeWidth="1.5">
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
                          <circle r="4.5" fill="var(--ink)" stroke="var(--surface)" strokeWidth="1.5">
                            <animateMotion
                              dur="1.75s"
                              begin="0.4s"
                              repeatCount="indefinite"
                              path="M 290 82 L 466 82"
                            />
                          </circle>
                        </g>
                        <g data-particle="tier2-b">
                          <circle r="4.5" fill="var(--ink)" stroke="var(--surface)" strokeWidth="1.5">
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
                        <circle r="4.5" fill="var(--risk-low)" stroke="var(--ink)" strokeWidth="1.5">
                          <animateMotion
                            dur="1.65s"
                            begin="0.15s"
                            repeatCount="indefinite"
                            path="M 588 52 L 466 82"
                          />
                        </circle>
                      </g>
                    ) : null}

                    {/* Node S (Disrupted Supplier) */}
                    <g
                      className={`graph-node-reveal ${
                        diagramReveal.isVisible ? "is-visible" : ""
                      }`}
                    >
                      <circle
                        cx="168"
                        cy="132"
                        r="30"
                        fill="var(--risk-critical)"
                        stroke="var(--ink)"
                        strokeWidth="3"
                      />
                      <text
                        x="168"
                        y="139"
                        textAnchor="middle"
                        fill="var(--ink)"
                        fontSize="21"
                        fontWeight="800"
                        fontFamily="var(--font-display)"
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
                      fill="var(--surface)"
                      stroke="var(--ink)"
                      strokeWidth="2"
                    />
                    <text
                      x="168"
                      y="186.5"
                      textAnchor="middle"
                      fill="var(--ink)"
                      fontSize="11.5"
                      fontWeight="700"
                      fontFamily="var(--font-sans)"
                    >
                      Disrupted Supplier
                    </text>

                    {/* Node T1a */}
                    <g
                      className={`graph-node-reveal nb-stagger-1 ${
                        diagramReveal.isVisible ? "is-visible" : ""
                      }`}
                    >
                      <circle
                        cx="290"
                        cy="82"
                        r="25"
                        fill={tier1Active ? "var(--accent)" : "var(--surface)"}
                        stroke="var(--ink)"
                        strokeWidth={tier1Active ? "3" : "2"}
                        className="nb-node-shape"
                      />
                      <text
                        x="290"
                        y="88"
                        textAnchor="middle"
                        fill="var(--ink)"
                        fontSize="14.5"
                        fontWeight="800"
                        fontFamily="var(--font-display)"
                      >
                        T1a
                      </text>
                    </g>

                    {/* Node T1b */}
                    <g
                      className={`graph-node-reveal nb-stagger-2 ${
                        diagramReveal.isVisible ? "is-visible" : ""
                      }`}
                    >
                      <circle
                        cx="290"
                        cy="178"
                        r="25"
                        fill={tier1Active ? "var(--accent)" : "var(--surface)"}
                        stroke="var(--ink)"
                        strokeWidth={tier1Active ? "3" : "2"}
                        className="nb-node-shape"
                      />
                      <text
                        x="290"
                        y="184"
                        textAnchor="middle"
                        fill="var(--ink)"
                        fontSize="14.5"
                        fontWeight="800"
                        fontFamily="var(--font-display)"
                      >
                        T1b
                      </text>
                    </g>

                    {/* Node T2a */}
                    <g
                      className={`graph-node-reveal nb-stagger-3 ${
                        diagramReveal.isVisible ? "is-visible" : ""
                      }`}
                    >
                      <circle
                        cx="466"
                        cy="82"
                        r="25"
                        fill={tier2Active ? "var(--accent)" : "var(--surface)"}
                        stroke="var(--ink)"
                        strokeWidth={tier2Active ? "3" : "2"}
                        className="nb-node-shape"
                      />
                      <text
                        x="466"
                        y="88"
                        textAnchor="middle"
                        fill="var(--ink)"
                        fontSize="14.5"
                        fontWeight="800"
                        fontFamily="var(--font-display)"
                      >
                        T2a
                      </text>
                    </g>

                    {/* Node T2b */}
                    <g
                      className={`graph-node-reveal nb-stagger-4 ${
                        diagramReveal.isVisible ? "is-visible" : ""
                      }`}
                    >
                      <circle
                        cx="466"
                        cy="178"
                        r="25"
                        fill={tier2Active ? "var(--accent)" : "var(--surface)"}
                        stroke="var(--ink)"
                        strokeWidth={tier2Active ? "3" : "2"}
                        className="nb-node-shape"
                      />
                      <text
                        x="466"
                        y="184"
                        textAnchor="middle"
                        fill="var(--ink)"
                        fontSize="14.5"
                        fontWeight="800"
                        fontFamily="var(--font-display)"
                      >
                        T2b
                      </text>
                    </g>

                    {/* Node Ext (Unaffected Recorded Supplier) */}
                    <g
                      className={`graph-node-reveal nb-stagger-5 ${
                        diagramReveal.isVisible ? "is-visible" : ""
                      }`}
                    >
                      <circle
                        cx="588"
                        cy="52"
                        r="24"
                        fill={extActive ? "var(--risk-low)" : "var(--surface)"}
                        stroke="var(--ink)"
                        strokeWidth={extActive ? "3" : "2"}
                        className="nb-node-shape"
                      />
                      <text
                        x="588"
                        y="58"
                        textAnchor="middle"
                        fill="var(--ink)"
                        fontSize="14"
                        fontWeight="800"
                        fontFamily="var(--font-display)"
                      >
                        Ext
                      </text>
                    </g>

                    {/* Stage 04 audit callouts */}
                    {extActive ? (
                      <>
                        <rect
                          x="402"
                          y="112"
                          width="128"
                          height="20"
                          rx="3"
                          fill="var(--risk-low)"
                          stroke="var(--ink)"
                          strokeWidth="1.5"
                        />
                        <text
                          x="466"
                          y="125"
                          textAnchor="middle"
                          fill="var(--ink)"
                          fontSize="10"
                          fontWeight="700"
                          fontFamily="var(--font-mono)"
                        >
                          Has Ext outside set
                        </text>
                        <rect
                          x="402"
                          y="208"
                          width="128"
                          height="20"
                          rx="3"
                          fill="var(--risk-critical)"
                          stroke="var(--ink)"
                          strokeWidth="1.5"
                        />
                        <text
                          x="466"
                          y="221"
                          textAnchor="middle"
                          fill="var(--ink)"
                          fontSize="10"
                          fontWeight="700"
                          fontFamily="var(--font-mono)"
                        >
                          0 outside suppliers
                        </text>
                      </>
                    ) : null}
                  </svg>
                </div>

                {/* Legend Bar */}
                <div className="nb-well mt-3 grid grid-cols-2 gap-2.5 px-3.5 py-2.5 sm:grid-cols-4">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-[4px] border-2 border-[var(--ink)] bg-[var(--risk-critical)]"
                    />
                    <div className="leading-tight">
                      <div className="text-[11px] font-bold text-[var(--ink)]">Disrupted</div>
                      <div className="text-[10px] text-[var(--ink-soft)]">Removed supplier</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-[4px] border-2 border-[var(--ink)] bg-[var(--accent)]"
                    />
                    <div className="leading-tight">
                      <div className="text-[11px] font-bold text-[var(--ink)]">Affected</div>
                      <div className="text-[10px] text-[var(--ink-soft)]">Exposed / downstream</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-[4px] border-2 border-[var(--ink)] bg-[var(--risk-low)]"
                    />
                    <div className="leading-tight">
                      <div className="text-[11px] font-bold text-[var(--ink)]">
                        Unaffected Recorded
                      </div>
                      <div className="text-[10px] text-[var(--ink-soft)]">Alternative supplier</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-[4px] border-2 border-[var(--ink)] bg-[var(--surface)]"
                    />
                    <div className="leading-tight">
                      <div className="text-[11px] font-bold text-[var(--ink)]">Other Node</div>
                      <div className="text-[10px] text-[var(--ink-soft)]">Supplier / customer</div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              /* Real Network Graph Data Demonstration Mode */
              <div className="nb-well mt-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] pb-2.5">
                  <span className="font-mono text-xs font-bold text-[var(--ink)]">
                    Live FastAPI /api/v1 Sample · Nvidia (nvda)
                  </span>
                  <button
                    type="button"
                    onClick={() => onEnterConsole("simulator")}
                    className="nb-button inline-flex items-center gap-1 px-2.5 py-1 text-xs"
                  >
                    <span>Open Simulation Workbench</span>
                    <ArrowRight size={12} aria-hidden="true" />
                  </button>
                </div>

                {realLoading ? (
                  <div className="py-10 font-mono text-xs text-[var(--ink-soft)]">
                    Querying live `POST /api/v1/simulations/single` for `nvda`...
                  </div>
                ) : realError ? (
                  <div className="nb-panel-alt mt-3 flex flex-wrap items-center justify-between gap-3 border-l-[6px] border-l-[var(--risk-high)] p-3 text-xs text-[var(--ink)]">
                    <div className="flex items-center gap-2">
                      <AlertCircle size={15} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
                      <span>
                        Live SupplySight API unavailable ({realError}). Real simulation counts are never
                        fabricated offline.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={retryRealDemonstration}
                      className="nb-button nb-button-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs"
                    >
                      <RefreshCw size={12} aria-hidden="true" />
                      Retry
                    </button>
                  </div>
                ) : realSim ? (
                  <div className="mt-3 space-y-3">
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="nb-tile bg-[var(--surface)] p-2.5">
                        <div className="text-[11px] font-semibold text-[var(--ink-soft)]">Master Graph</div>
                        <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[var(--ink)]">
                          {realSim.master_graph_nodes_after} / {realSim.master_graph_edges_after}
                        </div>
                        <div className="text-[10px] text-[var(--ink-muted)]">nodes / edges</div>
                      </div>
                      <div
                        className={`nb-tile p-2.5 ${
                          activeStage === 1 ? "border-t-4 border-t-[var(--risk-high)] bg-[var(--surface-alt)]" : "bg-[var(--surface)]"
                        }`}
                      >
                        <div className="text-[11px] font-semibold text-[var(--ink-soft)]">Tier 1 (d=1)</div>
                        <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[var(--ink)]">
                          {realSim.total_direct_customers}
                        </div>
                        <div className="text-[10px] text-[var(--ink-muted)]">direct firms</div>
                      </div>
                      <div
                        className={`nb-tile p-2.5 ${
                          activeStage === 2 ? "border-t-4 border-t-[var(--risk-moderate)] bg-[var(--surface-alt)]" : "bg-[var(--surface)]"
                        }`}
                      >
                        <div className="text-[11px] font-semibold text-[var(--ink-soft)]">Cascade Reach</div>
                        <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[var(--ink)]">
                          {realSim.total_downstream_reachable}
                        </div>
                        <div className="text-[10px] text-[var(--ink-muted)]">
                          {realSim.total_indirect_companies} indirect · {realSim.maximum_cascade_depth} tiers
                        </div>
                      </div>
                      <div
                        className={`nb-tile p-2.5 ${
                          activeStage === 3 ? "border-t-4 border-t-[var(--risk-low)] bg-[var(--surface-alt)]" : "bg-[var(--surface)]"
                        }`}
                      >
                        <div className="text-[11px] font-semibold text-[var(--ink-soft)]">Audit Resilience</div>
                        <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[var(--ink)]">
                          {realSim.structural_resilience_percentage.toFixed(2)}%
                        </div>
                        <div className="text-[10px] text-[var(--ink-muted)]">
                          {realSim.companies_with_unaffected_suppliers} w/ ext ·{" "}
                          {realSim.companies_without_unaffected_suppliers} w/o
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-[var(--ink-soft)]">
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
                  className="absolute left-[12.5%] right-[12.5%] top-[19px] h-[3px] bg-[var(--ink)]/20"
                />
                <div
                  aria-hidden="true"
                  className={`absolute left-[12.5%] top-[19px] h-[3px] bg-[var(--ink)] transition-all duration-200 ${progressClass}`}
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
                          className={`grid h-10 w-10 place-items-center rounded-[4px] border-2 border-[var(--ink)] font-mono text-xs font-bold transition-colors ${
                            reached
                              ? "bg-[var(--accent)] text-[var(--ink)] shadow-[var(--shadow-sm)]"
                              : "bg-[var(--surface)] text-[var(--ink-soft)] group-hover:bg-[var(--surface-alt)]"
                          }`}
                        >
                          {item.step}
                        </span>
                        <span
                          className={`text-[11px] leading-tight ${
                            current
                              ? "font-bold text-[var(--ink)]"
                              : "font-medium text-[var(--ink-muted)]"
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
            <div className="nb-tile mt-4 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-xs font-bold text-[var(--ink)]">
                  Stage {stage.step} — {stage.title}
                </span>
                <span className="rounded-[4px] border-2 border-[var(--ink)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--ink)]">
                  {stage.affectedLabel}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--ink-soft)]">
                {stage.explanation}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
