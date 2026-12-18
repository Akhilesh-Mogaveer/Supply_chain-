import { useState } from "react";
import { AlertCircle, ArrowRight, RefreshCw } from "lucide-react";
import { sccsApi } from "../../api/client";
import type { ConsoleTab, SingleSimulationData } from "../../types/sccs";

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
      "SCCS clones the 250-company, 445-edge master graph and isolates disrupted supplier S inside an independent scenario copy so the baseline network is never mutated.",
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
  { id: "bg-1", cx: 48, cy: 132, r: 10 },
  { id: "bg-2", cx: 88, cy: 74, r: 10 },
  { id: "bg-3", cx: 158, cy: 52, r: 10 },
  { id: "bg-4", cx: 204, cy: 72, r: 10 },
  { id: "bg-5", cx: 300, cy: 36, r: 10 },
  { id: "bg-6", cx: 416, cy: 26, r: 10 },
  { id: "bg-7", cx: 422, cy: 238, r: 10 },
  { id: "bg-8", cx: 586, cy: 122, r: 10 },
  { id: "bg-9", cx: 634, cy: 162, r: 10 },
  { id: "bg-10", cx: 572, cy: 196, r: 10 },
  { id: "bg-11", cx: 616, cy: 234, r: 10 },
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

  // Node visual state by stage (0..3)
  const tier1Active = activeStage >= 1;
  const tier2Active = activeStage >= 2;
  const extActive = activeStage >= 3;

  return (
    <section
      id="methodology"
      className="border-t border-slate-800 bg-[#06111F] py-16 text-slate-100 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {/* Heading Block matching Reference Image 1 */}
        <div className="max-w-xl">
          <span className="inline-block rounded-md border-2 border-black bg-[#DDD6FE] px-3 py-1 font-mono text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#06111F] shadow-[3px_3px_0px_#8B5CF6]">
            THE SCCS METHODOLOGY
          </span>

          <h2 className="mt-4 font-display text-3xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-4xl lg:text-[42px]">
            How SCCS Models{" "}
            <br />
            <span className="mt-1.5 inline-block rounded-sm border-2 border-black bg-[#DDD6FE] px-2.5 py-0.5 text-[#06111F] shadow-[4px_4px_0px_#8B5CF6]">
              Disruption Propagation
            </span>
          </h2>

          <p className="mt-4 text-sm leading-relaxed text-slate-200 sm:text-base">
            A four-stage simulation that traces how a supplier disruption cascades through the
            network and identifies unaffected recorded suppliers.
          </p>
        </div>

        {/* Two-column Methodology Grid */}
        <div className="mt-9 grid items-start gap-8 lg:grid-cols-[0.92fr_1.18fr]">
          {/* Left side — Four stacked stage cards */}
          <div className="flex flex-col gap-3.5">
            {METHODOLOGY_STAGES.map((item, idx) => {
              const isActive = activeStage === idx;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setActiveStage(idx)}
                  aria-pressed={isActive}
                  className={`flex w-full items-stretch gap-3.5 rounded-xl border-2 p-3.5 text-left transition-colors duration-150 sm:p-4 ${
                    isActive
                      ? "border-[#C4B5FD] bg-[#19193D] shadow-[5px_5px_0px_#A78BFA]"
                      : "border-black bg-[#0F2038] shadow-[4px_4px_0px_#8B5CF6] hover:bg-[#142947]"
                  }`}
                >
                  <div
                    className={`flex shrink-0 items-center border-r-2 pr-3.5 ${
                      isActive ? "border-[#C4B5FD]/50" : "border-black"
                    }`}
                  >
                    <span
                      className={`grid h-10 w-10 place-items-center rounded-md border-2 border-black font-mono text-sm font-extrabold tabular-nums ${
                        isActive
                          ? "bg-[#DDD6FE] text-[#06111F]"
                          : "bg-[#091526] text-[#DDD6FE]"
                      }`}
                    >
                      {item.step}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-extrabold leading-snug text-white">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200 sm:text-[13px]">
                      {item.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right side — Interactive Network Visualization Panel */}
          <div className="rounded-2xl border-2 border-black bg-[#0F2038] p-4 shadow-[6px_6px_0px_#8B5CF6] sm:p-6">
            {/* Panel Header + Clear Illustrative vs Real Mode Distinction */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="inline-block rounded-md border-2 border-black bg-[#DDD6FE] px-3 py-1 font-display text-base font-extrabold text-[#06111F] shadow-[2px_2px_0px_#8B5CF6]">
                Disruption Propagation
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode("illustrative")}
                  aria-pressed={viewMode === "illustrative"}
                  className={`rounded-md border-2 border-black px-2.5 py-1 font-mono text-[11px] font-bold transition-colors ${
                    viewMode === "illustrative"
                      ? "bg-[#DDD6FE] text-[#06111F] shadow-[2px_2px_0px_#8B5CF6]"
                      : "bg-[#081322] text-slate-200 hover:bg-[#142947]"
                  }`}
                >
                  Illustrative Scenario
                </button>
                <button
                  type="button"
                  onClick={() => void loadRealDemonstration()}
                  aria-pressed={viewMode === "real"}
                  className={`rounded-md border-2 border-black px-2.5 py-1 font-mono text-[11px] font-bold transition-colors ${
                    viewMode === "real"
                      ? "bg-[#DDD6FE] text-[#06111F] shadow-[2px_2px_0px_#8B5CF6]"
                      : "bg-[#081322] text-slate-200 hover:bg-[#142947]"
                  }`}
                >
                  Real SCCS Data
                </button>
              </div>
            </div>

            {viewMode === "illustrative" ? (
              <>
                <p className="mt-2.5 font-mono text-[11px] text-slate-300">
                  Illustrative methodology scenario only — schematic nodes (S, T1a–T2b, Ext) do not represent real SCCS firms or output.
                </p>

                {/* Topology Diagram on Dark Navy Grid */}
                <div className="mt-3 overflow-hidden rounded-xl border-2 border-black bg-[#071322]">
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
                          stroke="#14263D"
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
                        fill="#2D2757"
                        stroke="#A78BFA"
                        strokeWidth="1.4"
                      />
                    ))}

                    {/* Main Cascade Edges */}
                    <line
                      x1="168"
                      y1="132"
                      x2="290"
                      y2="82"
                      stroke={tier1Active ? "#FDE68A" : "#475569"}
                      strokeWidth={tier1Active ? "2.8" : "1.8"}
                      strokeDasharray={tier1Active ? undefined : "5 4"}
                    />
                    <line
                      x1="168"
                      y1="132"
                      x2="290"
                      y2="178"
                      stroke={tier1Active ? "#FDE68A" : "#475569"}
                      strokeWidth={tier1Active ? "2.8" : "1.8"}
                      strokeDasharray={tier1Active ? undefined : "5 4"}
                    />
                    <line
                      x1="290"
                      y1="82"
                      x2="466"
                      y2="82"
                      stroke={tier2Active ? "#FDE68A" : "#475569"}
                      strokeWidth={tier2Active ? "2.8" : "1.8"}
                    />
                    <line
                      x1="290"
                      y1="178"
                      x2="466"
                      y2="178"
                      stroke={tier2Active ? "#FDE68A" : "#475569"}
                      strokeWidth={tier2Active ? "2.8" : "1.8"}
                    />

                    {/* Unaffected Outside Supplier Edge (Ext -> T2a) */}
                    <line
                      x1="466"
                      y1="82"
                      x2="588"
                      y2="52"
                      stroke={extActive ? "#86EFAC" : "#475569"}
                      strokeWidth={extActive ? "2.6" : "1.6"}
                      strokeDasharray="7 5"
                    />

                    {/* Node S (Disrupted Supplier) */}
                    <circle
                      cx="168"
                      cy="132"
                      r="30"
                      fill="#F87171"
                      stroke="#000000"
                      strokeWidth="2.8"
                    />
                    <text
                      x="168"
                      y="139"
                      textAnchor="middle"
                      fill="#06111F"
                      fontSize="21"
                      fontWeight="800"
                      fontFamily="Archivo, Public Sans, sans-serif"
                    >
                      S
                    </text>

                    {/* Pill label under S */}
                    <rect
                      x="104"
                      y="170"
                      width="128"
                      height="24"
                      rx="4"
                      fill="#DDD6FE"
                      stroke="#000000"
                      strokeWidth="2"
                    />
                    <text
                      x="168"
                      y="186"
                      textAnchor="middle"
                      fill="#06111F"
                      fontSize="11.5"
                      fontWeight="800"
                      fontFamily="Public Sans, sans-serif"
                    >
                      Disrupted Supplier
                    </text>

                    {/* Node T1a */}
                    <circle
                      cx="290"
                      cy="82"
                      r="25"
                      fill={tier1Active ? "#FDE68A" : "#10223B"}
                      stroke={tier1Active ? "#000000" : "#64748B"}
                      strokeWidth={tier1Active ? "2.6" : "1.8"}
                    />
                    <text
                      x="290"
                      y="88"
                      textAnchor="middle"
                      fill={tier1Active ? "#06111F" : "#E2E8F0"}
                      fontSize="14.5"
                      fontWeight="800"
                      fontFamily="Archivo, Public Sans, sans-serif"
                    >
                      T1a
                    </text>

                    {/* Node T1b */}
                    <circle
                      cx="290"
                      cy="178"
                      r="25"
                      fill={tier1Active ? "#FDE68A" : "#10223B"}
                      stroke={tier1Active ? "#000000" : "#64748B"}
                      strokeWidth={tier1Active ? "2.6" : "1.8"}
                    />
                    <text
                      x="290"
                      y="184"
                      textAnchor="middle"
                      fill={tier1Active ? "#06111F" : "#E2E8F0"}
                      fontSize="14.5"
                      fontWeight="800"
                      fontFamily="Archivo, Public Sans, sans-serif"
                    >
                      T1b
                    </text>

                    {/* Node T2a */}
                    <circle
                      cx="466"
                      cy="82"
                      r="25"
                      fill={tier2Active ? "#FDE68A" : "#10223B"}
                      stroke={tier2Active ? "#000000" : "#64748B"}
                      strokeWidth={tier2Active ? "2.6" : "1.8"}
                    />
                    <text
                      x="466"
                      y="88"
                      textAnchor="middle"
                      fill={tier2Active ? "#06111F" : "#E2E8F0"}
                      fontSize="14.5"
                      fontWeight="800"
                      fontFamily="Archivo, Public Sans, sans-serif"
                    >
                      T2a
                    </text>

                    {/* Node T2b */}
                    <circle
                      cx="466"
                      cy="178"
                      r="25"
                      fill={tier2Active ? "#FDE68A" : "#10223B"}
                      stroke={tier2Active ? "#000000" : "#64748B"}
                      strokeWidth={tier2Active ? "2.6" : "1.8"}
                    />
                    <text
                      x="466"
                      y="184"
                      textAnchor="middle"
                      fill={tier2Active ? "#06111F" : "#E2E8F0"}
                      fontSize="14.5"
                      fontWeight="800"
                      fontFamily="Archivo, Public Sans, sans-serif"
                    >
                      T2b
                    </text>

                    {/* Node Ext (Unaffected Recorded Supplier) */}
                    <circle
                      cx="588"
                      cy="52"
                      r="24"
                      fill={extActive ? "#86EFAC" : "#10223B"}
                      stroke={extActive ? "#000000" : "#64748B"}
                      strokeWidth={extActive ? "2.6" : "1.8"}
                    />
                    <text
                      x="588"
                      y="58"
                      textAnchor="middle"
                      fill={extActive ? "#06111F" : "#E2E8F0"}
                      fontSize="14"
                      fontWeight="800"
                      fontFamily="Archivo, Public Sans, sans-serif"
                    >
                      Ext
                    </text>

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
                <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl border-2 border-black bg-[#081322] px-3.5 py-2.5 shadow-[3px_3px_0px_#7C3AED] sm:grid-cols-4">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-full border-2 border-black bg-[#F87171]"
                    />
                    <div className="leading-tight">
                      <div className="text-[11px] font-bold text-white">Disrupted</div>
                      <div className="text-[10px] text-slate-300">(Removed supplier)</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-full border-2 border-black bg-[#FDE68A]"
                    />
                    <div className="leading-tight">
                      <div className="text-[11px] font-bold text-white">Affected</div>
                      <div className="text-[10px] text-slate-300">(Exposed / downstream)</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-full border-2 border-black bg-[#86EFAC]"
                    />
                    <div className="leading-tight">
                      <div className="text-[11px] font-bold text-white">
                        Unaffected Recorded
                      </div>
                      <div className="text-[10px] text-slate-300">(Alternative supplier)</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-full border-2 border-[#A78BFA] bg-[#2D2757]"
                    />
                    <div className="leading-tight">
                      <div className="text-[11px] font-bold text-white">Other Node</div>
                      <div className="text-[10px] text-slate-300">(Supplier / customer)</div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              /* Real SCCS Graph Data Demonstration Mode */
              <div className="mt-3 rounded-xl border-2 border-black bg-[#081322] p-4 shadow-[3px_3px_0px_#7C3AED]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#DDD6FE]">
                    Live FastAPI /api/v1 Sample · Nvidia (nvda)
                  </span>
                  <button
                    type="button"
                    onClick={() => onEnterConsole("simulator")}
                    className="inline-flex items-center gap-1 rounded border-2 border-black bg-[#DDD6FE] px-2.5 py-1 font-mono text-[11px] font-bold text-[#06111F] hover:bg-[#C4B5FD]"
                  >
                    <span>Open Simulation Workbench</span>
                    <ArrowRight size={12} aria-hidden="true" />
                  </button>
                </div>

                {realLoading ? (
                  <div className="py-10 text-center font-mono text-xs text-slate-200">
                    Querying live `POST /api/v1/simulations/single` for `nvda`...
                  </div>
                ) : realError ? (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-black bg-[#1F180D] p-3 text-xs text-amber-200">
                    <div className="flex items-center gap-2">
                      <AlertCircle size={15} className="shrink-0 text-amber-300" aria-hidden="true" />
                      <span>
                        Live SCCS API unavailable ({realError}). Real simulation counts are never
                        fabricated offline.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={retryRealDemonstration}
                      className="inline-flex items-center gap-1 rounded border-2 border-black bg-[#DDD6FE] px-2.5 py-1 font-bold text-[#06111F] hover:bg-[#C4B5FD]"
                    >
                      <RefreshCw size={12} aria-hidden="true" />
                      Retry
                    </button>
                  </div>
                ) : realSim ? (
                  <div className="mt-3 space-y-3">
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="rounded-lg border-2 border-black bg-[#0F2038] p-2.5">
                        <div className="font-mono text-[10px] text-slate-300">Master Graph</div>
                        <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-white">
                          {realSim.master_graph_nodes_after} / {realSim.master_graph_edges_after}
                        </div>
                        <div className="text-[10px] text-slate-300">nodes / edges</div>
                      </div>
                      <div
                        className={`rounded-lg border-2 p-2.5 ${
                          activeStage === 1
                            ? "border-[#FDE68A] bg-[#221F12]"
                            : "border-black bg-[#0F2038]"
                        }`}
                      >
                        <div className="font-mono text-[10px] text-slate-300">Tier 1 (d=1)</div>
                        <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-white">
                          {realSim.total_direct_customers}
                        </div>
                        <div className="text-[10px] text-slate-300">direct firms</div>
                      </div>
                      <div
                        className={`rounded-lg border-2 p-2.5 ${
                          activeStage === 2
                            ? "border-[#C4B5FD] bg-[#19193D]"
                            : "border-black bg-[#0F2038]"
                        }`}
                      >
                        <div className="font-mono text-[10px] text-slate-300">Cascade Reach</div>
                        <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-white">
                          {realSim.total_downstream_reachable}
                        </div>
                        <div className="text-[10px] text-slate-300">
                          {realSim.total_indirect_companies} indirect · {realSim.maximum_cascade_depth} tiers
                        </div>
                      </div>
                      <div
                        className={`rounded-lg border-2 p-2.5 ${
                          activeStage === 3
                            ? "border-[#86EFAC] bg-[#0D2922]"
                            : "border-black bg-[#0F2038]"
                        }`}
                      >
                        <div className="font-mono text-[10px] text-slate-300">Audit Resilience</div>
                        <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-white">
                          {realSim.structural_resilience_percentage.toFixed(2)}%
                        </div>
                        <div className="text-[10px] text-slate-300">
                          {realSim.companies_with_unaffected_suppliers} w/ ext ·{" "}
                          {realSim.companies_without_unaffected_suppliers} w/o
                        </div>
                      </div>
                    </div>
                    <p className="font-mono text-[11px] text-slate-300">
                      Observed from verified SCCS graph ({realSim.percentage_of_network_exposed.toFixed(2)}% network reachability when isolating {realSim.target_company_name}).
                    </p>
                  </div>
                ) : null}
              </div>
            )}

            {/* Four-Stage Progress Indicator Below the Network */}
            <div className="mt-5 px-2">
              <div className="relative mx-auto max-w-lg">
                {/* Connecting Track */}
                <div
                  aria-hidden="true"
                  className="absolute left-[12.5%] right-[12.5%] top-[18px] h-1 bg-black"
                />
                <div
                  aria-hidden="true"
                  className="absolute left-[12.5%] top-[18px] h-1 bg-[#A78BFA] transition-all duration-200"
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
                        className="group flex flex-col items-center gap-1.5 text-center focus-visible:outline-[#C4B5FD]"
                      >
                        <span
                          className={`grid h-9 w-9 place-items-center rounded-full border-2 border-black font-mono text-xs font-extrabold transition-colors ${
                            reached
                              ? "bg-[#DDD6FE] text-[#06111F] shadow-[2px_2px_0px_#8B5CF6]"
                              : "bg-[#081322] text-slate-200 group-hover:bg-[#142947]"
                          } ${current ? "ring-2 ring-[#DDD6FE] ring-offset-2 ring-offset-[#0F2038]" : ""}`}
                        >
                          {item.step}
                        </span>
                        <span
                          className={`text-[11px] leading-tight ${
                            current
                              ? "font-bold text-white"
                              : "font-semibold text-slate-300"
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
            <div className="mt-4 rounded-xl border-2 border-black bg-[#17163B] px-4 py-3 shadow-[3px_3px_0px_#7C3AED]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-white">
                  Stage {stage.step} — {stage.title}
                </span>
                <span className="font-mono text-[11px] font-bold text-[#DDD6FE]">
                  {stage.affectedLabel}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                {stage.explanation}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
