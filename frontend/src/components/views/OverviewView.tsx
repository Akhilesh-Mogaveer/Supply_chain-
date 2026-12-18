import { useContext, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Cpu,
  Database,
  Globe2,
  Layers,
  Network,
  Play,
  Scale,
  Search,
  ShieldCheck,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import { sccsApi } from "../../api/client";
import { OperationalSimulationSessionContext } from "../../state/operationalSimulationSession";
import type { CombinedOverviewReport } from "../../types/combined";
import type { OperationalOverviewData } from "../../types/operational";
import type {
  ConsoleTab,
  CriticalityItem,
  GraphEdgeItem,
  GraphNodeItem,
  HealthData,
  NetworkSummaryData,
  RecommendedScenarioItem,
  ResilienceSummaryData,
  ValidationSummaryData,
  VulnerabilityItem,
} from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { ScatterRiskChart } from "../charts/ScatterRiskChart";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { StatusBadge } from "../common/StatusBadge";
import { CommandPanel } from "../executive/CommandPanel";
import {
  GeographicIntelligenceCard,
  NetworkTopologyCard,
} from "../executive/ExecutiveGeoPanel";
import { NetworkGraphCanvas } from "../network/NetworkGraphCanvas";

interface OverviewViewProps {
  onNavigateTab: (tab: ConsoleTab) => void;
  onInspectCompany: (companyId: string) => void;
  onRunRecommendedScenario: (targetIds: string[], scenarioId: string) => void;
}

function categoryColor(cat: string): string {
  switch (cat) {
    case "Critical":
      return "#F43F5E";
    case "High":
      return "#F59E0B";
    case "Moderate":
      return "#2DD4BF";
    default:
      return "#10B981";
  }
}

export function OverviewView({
  onNavigateTab,
  onInspectCompany,
  onRunRecommendedScenario,
}: OverviewViewProps) {
  const opSession = useContext(OperationalSimulationSessionContext);

  const [summary, setSummary] = useState<NetworkSummaryData | null>(null);
  const [health, setHealth] = useState<HealthData | null>(null);
  const [topCrit, setTopCrit] = useState<CriticalityItem[]>([]);
  const [topVuln, setTopVuln] = useState<VulnerabilityItem[]>([]);
  const [allCrit, setAllCrit] = useState<CriticalityItem[]>([]);
  const [allVuln, setAllVuln] = useState<VulnerabilityItem[]>([]);
  const [recommended, setRecommended] = useState<RecommendedScenarioItem[]>([]);
  const [graphNodes, setGraphNodes] = useState<GraphNodeItem[]>([]);
  const [graphEdges, setGraphEdges] = useState<GraphEdgeItem[]>([]);
  const [graphTotals, setGraphTotals] = useState<{ nodes: number; edges: number } | null>(null);
  const [graphError, setGraphError] = useState<string | null>(null);

  const [opOverview, setOpOverview] = useState<OperationalOverviewData | null>(null);
  const [combOverview, setCombOverview] = useState<CombinedOverviewReport | null>(null);
  const [validationSummary, setValidationSummary] = useState<ValidationSummaryData | null>(null);
  const [resilienceFocus, setResilienceFocus] = useState<ResilienceSummaryData | null>(null);

  const [selectedGraphNodeId, setSelectedGraphNodeId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sectorFilter, setSectorFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    Promise.all([
      sccsApi.getNetworkSummary(controller.signal),
      sccsApi.getCriticalityRankings({ page: 1, page_size: 250 }, controller.signal),
      sccsApi.getVulnerabilityRankings({ page: 1, page_size: 250 }, controller.signal),
      sccsApi.getRecommendedScenarios(controller.signal),
    ])
      .then(([sumRes, critRes, vulnRes, recRes]) => {
        if (!active) return;
        setSummary(sumRes.data);
        const critList = critRes.data ?? [];
        const vulnList = vulnRes.data ?? [];
        setAllCrit(critList);
        setAllVuln(vulnList);
        setTopCrit(critList.slice(0, 10));
        setTopVuln(vulnList.slice(0, 10));
        setRecommended(recRes.data ?? []);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active || (err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load executive telemetry.");
        setLoading(false);
      });

    void Promise.allSettled([
      sccsApi.getNetworkGraph({ include_scores: true }, controller.signal),
      sccsApi.getHealth(controller.signal),
      sccsApi.getOperationalOverview({}, controller.signal),
      sccsApi.getCombinedOverview({ include_scenario: false }, controller.signal),
      sccsApi.getValidationSummary(controller.signal),
    ]).then(([graphSettled, healthSettled, opSettled, combSettled, valSettled]) => {
      if (!active) return;
      if (graphSettled.status === "fulfilled" && graphSettled.value.data) {
        const g = graphSettled.value.data;
        setGraphNodes(g.nodes ?? []);
        setGraphEdges(g.edges ?? []);
        setGraphTotals({ nodes: g.total_graph_nodes, edges: g.total_graph_edges });
        setGraphError(null);
      } else if (graphSettled.status === "rejected") {
        const reason = graphSettled.reason as { name?: string; message?: string };
        if (reason?.name !== "AbortError") {
          setGraphError(reason?.message ?? "Structural network graph endpoint unavailable.");
        }
      }

      if (healthSettled.status === "fulfilled") {
        setHealth(healthSettled.value.data);
      }
      if (opSettled.status === "fulfilled") {
        setOpOverview(opSettled.value.data);
      }
      if (combSettled.status === "fulfilled") {
        setCombOverview(combSettled.value.data);
      }
      if (valSettled.status === "fulfilled") {
        setValidationSummary(valSettled.value.data);
      }
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const resilienceTargetId = selectedGraphNodeId ?? topCrit[0]?.company_id ?? "nvda";

  useEffect(() => {
    if (!resilienceTargetId) return;
    const controller = new AbortController();
    let active = true;

    void sccsApi
      .getCompanyResilience(resilienceTargetId, controller.signal)
      .then((res) => {
        if (!active) return;
        setResilienceFocus(res.data);
      })
      .catch(() => {
        if (!active) return;
        setResilienceFocus(null);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [resilienceTargetId]);

  const sectors = useMemo(() => {
    const set = new Set<string>();
    for (const node of graphNodes) {
      if (node.sector) set.add(node.sector);
    }
    return Array.from(set).sort();
  }, [graphNodes]);

  const highlightIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q && !sectorFilter) return null;
    const matched = new Set<string>();
    for (const node of graphNodes) {
      const sectorOk = !sectorFilter || node.sector === sectorFilter;
      const searchOk =
        !q ||
        node.company_id.toLowerCase().includes(q) ||
        node.company_name.toLowerCase().includes(q);
      if (sectorOk && searchOk) {
        matched.add(node.company_id);
      }
    }
    return matched;
  }, [graphNodes, searchQuery, sectorFilter]);

  const selectedGraphNode = useMemo(() => {
    if (!selectedGraphNodeId) return null;
    return graphNodes.find((n) => n.company_id === selectedGraphNodeId) ?? null;
  }, [graphNodes, selectedGraphNodeId]);

  const scatterPoints = useMemo(() => {
    if (allCrit.length === 0 || allVuln.length === 0) return [];
    const vulnMap = new Map(allVuln.map((v) => [v.company_id, v]));
    return allCrit.map((c) => {
      const v = vulnMap.get(c.company_id);
      return {
        id: c.company_id,
        label: c.company_name,
        x: c.supplier_criticality_score,
        y: v?.structural_vulnerability_score ?? 0,
        category: c.criticality_category,
        color: categoryColor(c.criticality_category),
        radius: c.out_degree >= 8 ? 6 : 4,
      };
    });
  }, [allCrit, allVuln]);

  const criticalCount60 = useMemo(
    () => allCrit.filter((c) => c.supplier_criticality_score >= 60).length,
    [allCrit]
  );

  const syntheticSummary = validationSummary?.synthetic_robustness_summary as
    | { total_cases?: number; passed_cases?: number; all_passed?: boolean }
    | undefined;

  if (loading) {
    return <LoadingSkeleton rows={5} label="Initializing SCCS Cosmic Command Telemetry..." />;
  }

  if (error) {
    return (
      <ErrorState
        title="Backend connection error"
        message={error}
        onRetry={() => window.location.reload()}
      />
    );
  }

  const sessionRuns = opSession?.sessionRuns ?? [];

  return (
    <div className="relative isolate flex flex-col gap-5 text-slate-100">
      {/* Command Center Telemetry Banner with Controlled Masked Earth Horizon */}
      <div className="cosmic-glass-panel relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-xl border border-cyan-300/28 px-5 py-4 shadow-[inset_0_1px_0_rgba(165,243,252,0.18),0_14px_34px_rgba(2,6,18,0.46),0_0_18px_rgba(34,211,238,0.06)]">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/45 to-transparent"
        />
        <img
          src="/assets/sccs/backgrounds/bg-earth-horizon.jpg"
          alt=""
          aria-hidden="true"
          className="cosmic-horizon-mask pointer-events-none absolute right-0 -bottom-12 -z-10 h-48 w-[760px] max-w-full object-cover object-center opacity-32 mix-blend-screen"
        />

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">
              // SCCS Command Center · Executive Telemetry
            </span>
            <StatusBadge label={health?.status ?? "healthy"} />
          </div>
          <p className="mt-1.5 mb-0 text-xs text-slate-200/85">
            Unified structural topology ({summary?.total_nodes ?? 250} firms ·{" "}
            {summary?.total_edges ?? 445} directed links), operational pilot readiness, and
            segregated disruption scenarios.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigateTab("network")}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-cyan-300/35 bg-[#0A2040]/65 px-3.5 text-xs font-medium text-cyan-100 backdrop-blur-md transition-all hover:border-cyan-300/70 hover:bg-cyan-400/15"
          >
            <Network size={13} className="text-cyan-300" aria-hidden="true" />
            <span>Network Explorer</span>
            <ArrowRight size={12} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("simulator")}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-cyan-300/35 bg-[#0A2040]/65 px-3.5 text-xs font-medium text-cyan-100 backdrop-blur-md transition-all hover:border-cyan-300/70 hover:bg-cyan-400/15"
          >
            <Zap size={13} className="text-cyan-300" aria-hidden="true" />
            <span>Simulation Workbench</span>
            <ArrowRight size={12} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("risk")}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-violet-400/40 bg-[#17163B]/65 px-3.5 text-xs font-medium text-violet-100 backdrop-blur-md transition-all hover:border-violet-300/75 hover:bg-violet-400/18"
          >
            <Activity size={13} className="text-violet-300" aria-hidden="true" />
            <span>Risk Center</span>
            <ArrowRight size={12} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scientific Scope Compact Glass Banner */}
      <aside
        aria-label="Scientific Scope and Structural Boundary"
        className="cosmic-glass-panel flex items-center justify-between gap-3 rounded-xl border border-sky-300/18 px-5 py-3 text-xs leading-relaxed text-slate-300"
      >
        <div className="flex items-start gap-2.5">
          <Scale size={15} strokeWidth={1.6} aria-hidden="true" className="mt-0.5 shrink-0 text-cyan-300" />
          <div>
            <span className="font-semibold text-slate-100">Structural scope boundary: </span>
            <span>
              SCCS models unweighted binary recorded supplier-to-customer links only (no transaction
              volumes, capacities, inventory buffers, or failure probabilities). Metrics reflect
              topological exposure and recorded supplier redundancy—never operational failure or
              financial loss.
            </span>
          </div>
        </div>
        <span
          aria-hidden="true"
          className="hidden shrink-0 font-mono text-xs tracking-widest text-cyan-300/45 sm:inline"
        >
          /////
        </span>
      </aside>

      {/* MAIN THREE-COLUMN COMMAND DECK */}
      <div className="grid items-start gap-5 xl:grid-cols-[268px_minmax(0,1.45fr)_316px]">
        {/* LEFT COLUMN: System & Engine Health + Data Quality & Audit Feed */}
        <div className="flex min-w-0 flex-col gap-5">
          <CommandPanel
            title="System & Engine Health"
            subtitle="Live FastAPI /api/v1 engine availability"
            provenance="system"
            accent="purple"
            icon={<Activity size={14} className="text-violet-300" aria-hidden="true" />}
          >
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="cosmic-glass-tile rounded-xl border border-sky-300/18 p-3">
                <div className="font-mono text-[10px] text-slate-400">API Status</div>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-sm font-semibold text-emerald-300">
                  <Cpu size={13} aria-hidden="true" />
                  <span>{health?.status ?? "healthy"}</span>
                </div>
                <div className="mt-1 font-mono text-[9.5px] tracking-tight text-slate-400">
                  v{health?.app_version ?? "0.7.0"} · {health?.environment ?? "api"}
                </div>
              </div>

              <div className="cosmic-glass-tile rounded-xl border border-sky-300/18 p-3">
                <div className="font-mono text-[10px] text-slate-400">Validation Suite</div>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-sm font-semibold text-white">
                  <ShieldCheck size={13} className="text-cyan-300" aria-hidden="true" />
                  <span>
                    {syntheticSummary
                      ? `${syntheticSummary.passed_cases ?? 0}/${syntheticSummary.total_cases ?? 0}`
                      : "—"}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-400">
                  Synthetic robustness
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 text-xs">
              <div className="cosmic-glass-tile flex items-center justify-between rounded-xl border border-cyan-300/20 px-3 py-2.5">
                <div>
                  <div className="font-medium text-slate-100">Structural Engine</div>
                  <div className="font-mono text-[10px] text-cyan-300/85">
                    {summary?.total_nodes ?? 250} nodes · {summary?.total_edges ?? 445} edges
                  </div>
                </div>
                <StatusBadge
                  label={health?.engine_available === false ? "Offline" : "Verified"}
                  variant={health?.engine_available === false ? "crimson" : "teal"}
                  showIcon={false}
                />
              </div>

              <div className="cosmic-glass-tile flex items-center justify-between rounded-xl border border-emerald-400/20 px-3 py-2.5">
                <div>
                  <div className="font-medium text-slate-100">Operational Engine</div>
                  <div className="font-mono text-[10px] text-emerald-300/85">
                    {opOverview
                      ? `${opOverview.pilot_company_count}/${opOverview.target_pilot_company_count} pilot · ${opOverview.relationship_evidence_counts.disclosed_count} disclosed`
                      : "Unavailable"}
                  </div>
                </div>
                <StatusBadge
                  label={opOverview ? opOverview.scenario_consistency.validation_status : "Offline"}
                  variant={opOverview?.scenario_consistency.is_valid ? "emerald" : "amber"}
                  showIcon={false}
                />
              </div>

              <div className="cosmic-glass-tile flex items-center justify-between rounded-xl border border-violet-400/28 px-3 py-2.5">
                <div>
                  <div className="font-medium text-slate-100">Combined Engine</div>
                  <div className="font-mono text-[10px] text-violet-200/90">
                    {combOverview
                      ? `${combOverview.mapping_status_counts.matched} matched / ${combOverview.total_reconciled_entities} entities`
                      : "Unavailable"}
                  </div>
                </div>
                <StatusBadge
                  label={combOverview?.scenario_consistency_valid ? "Aligned" : "Check"}
                  variant={combOverview?.scenario_consistency_valid ? "iris" : "amber"}
                  showIcon={false}
                />
              </div>
            </div>
          </CommandPanel>

          <CommandPanel
            title="Data Quality & Audit Feed"
            subtitle="Evidence separation & session activity"
            provenance="operational"
            accent="subtle"
            icon={<Database size={14} className="text-emerald-300" aria-hidden="true" />}
            headerAction={
              <button
                type="button"
                onClick={() => onNavigateTab("op_quality")}
                className="font-mono text-[10px] text-cyan-300 underline underline-offset-2 hover:text-white"
              >
                Audit
              </button>
            }
          >
            {opOverview ? (
              <div className="flex flex-col gap-2.5 text-xs">
                <div className="cosmic-glass-tile flex items-center justify-between rounded-xl border border-sky-300/16 px-3 py-2">
                  <span className="text-slate-300">Integrity</span>
                  <span className="font-mono font-semibold text-emerald-300">
                    {opOverview.data_quality.overall_status} (
                    {opOverview.data_quality.total_validation_errors} errors)
                  </span>
                </div>
                <div className="cosmic-glass-tile rounded-xl border border-amber-400/25 p-3 text-[11px] leading-relaxed text-slate-300">
                  <span className="font-mono text-[10px] font-semibold uppercase text-amber-300">
                    Physical Data Limits:{" "}
                  </span>
                  Inventories ({opOverview.physical_inventory_availability.real_usable_record_count}),
                  capacities ({opOverview.supplier_capacity_availability.real_usable_record_count}),
                  and demand ({opOverview.buyer_demand_availability.real_usable_record_count}) remain{" "}
                  <span className="font-mono text-amber-200">unavailable_in_real_data</span>.
                </div>
              </div>
            ) : (
              <p className="m-0 text-xs text-slate-400">
                Operational quality telemetry unavailable (`GET /api/v1/operational/overview`).
              </p>
            )}

            {sessionRuns.length > 0 ? (
              <div className="flex flex-col gap-1.5 border-t border-sky-300/14 pt-2.5">
                {sessionRuns.slice(0, 2).map((run) => (
                  <div
                    key={run.id}
                    className="cosmic-glass-tile flex items-center justify-between gap-2 rounded-lg border border-amber-400/25 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="truncate text-slate-100">
                      {run.result.disruption_target.disrupted_supplier_name}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-amber-200">
                      {run.executedAtLabel}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="m-0 font-mono text-[10px] text-slate-400">
                {summary?.total_nodes ?? 250} nodes / {summary?.total_edges ?? 445} edges verified ·
                0 session simulation runs
              </p>
            )}
          </CommandPanel>
        </div>

        {/* CENTER COLUMN: Interactive 250-company, 445-link Structural Network */}
        <CommandPanel
          title="Global Structural Supply Network"
          subtitle="Interactive HTML5 Canvas of the 250-company, 445-directed-link master graph"
          provenance="structural"
          accent="cyan"
          icon={<Globe2 size={14} className="text-cyan-300" aria-hidden="true" />}
          headerAction={
            <span className="font-mono text-[11px] tabular-nums text-cyan-200">
              {graphTotals
                ? `${graphTotals.nodes} companies · ${graphTotals.edges} directed links`
                : `${graphNodes.length} companies · ${graphEdges.length} links`}
            </span>
          }
        >
          {/* Search & Sector Filter HUD */}
          <div className="cosmic-glass-tile flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-300/18 px-3 py-2.5">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative min-w-[180px] flex-1">
                <Search
                  size={14}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-cyan-300/75"
                />
                <label htmlFor="exec-graph-search" className="sr-only">
                  Search companies in network graph
                </label>
                <input
                  id="exec-graph-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search companies (e.g. Nvidia, TSMC, Amazon)..."
                  className="h-8 w-full rounded-lg border border-cyan-300/24 bg-[#071832]/65 pl-8 pr-2.5 text-xs text-slate-100 placeholder:text-slate-400 backdrop-blur-md focus:border-cyan-300 focus:outline-none"
                />
              </div>

              <label htmlFor="exec-graph-sector" className="sr-only">
                Filter network graph by sector
              </label>
              <select
                id="exec-graph-sector"
                value={sectorFilter}
                onChange={(e) => setSectorFilter(e.target.value)}
                className="h-8 rounded-lg border border-cyan-300/24 bg-[#071832]/75 px-2.5 text-xs text-slate-100 backdrop-blur-md"
              >
                <option value="">All sectors ({sectors.length})</option>
                {sectors.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 font-mono text-[10px] text-slate-300">
              {highlightIds ? (
                <span className="rounded border border-cyan-300/35 bg-cyan-400/12 px-2 py-0.5 text-cyan-200">
                  {highlightIds.size} highlighted
                </span>
              ) : null}
              {selectedGraphNodeId ? (
                <button
                  type="button"
                  onClick={() => setSelectedGraphNodeId(null)}
                  className="rounded border border-cyan-300/30 bg-[#081A36]/75 px-2 py-0.5 text-cyan-200 hover:border-cyan-300"
                >
                  Clear selection
                </button>
              ) : null}
            </div>
          </div>

          {graphError && graphNodes.length === 0 ? (
            <div className="cosmic-glass-tile flex min-h-[530px] flex-col items-center justify-center gap-2 rounded-xl border border-amber-400/30 p-6 text-center text-xs text-amber-200">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>
                Unable to load `/api/v1/network/graph`: {graphError}. Graph nodes are not
                fabricated offline.
              </span>
            </div>
          ) : (
            <NetworkGraphCanvas
              nodes={graphNodes}
              edges={graphEdges}
              selectedCompanyId={selectedGraphNodeId}
              onSelectCompany={(id) => setSelectedGraphNodeId(id)}
              highlightIds={highlightIds}
              height={530}
              variant="cosmic"
            />
          )}

          {/* Selected Node Inspection Bar */}
          <div className="cosmic-glass-tile flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-300/18 px-3.5 py-2.5 text-xs">
            {selectedGraphNode ? (
              <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-semibold text-white">
                      {selectedGraphNode.company_name}
                    </span>
                    <span className="font-mono text-[11px] text-cyan-300">
                      ({selectedGraphNode.company_id})
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {selectedGraphNode.sector ?? "—"} · {selectedGraphNode.country ?? "—"}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-3 font-mono text-[11px] text-slate-300">
                    <span className="text-teal-300">
                      Upstream suppliers: {selectedGraphNode.in_degree}
                    </span>
                    <span className="text-amber-300">
                      Downstream customers: {selectedGraphNode.out_degree}
                    </span>
                    <span>
                      Criticality: {selectedGraphNode.criticality_score?.toFixed(1) ?? "—"}
                    </span>
                    <span>
                      Vulnerability: {selectedGraphNode.vulnerability_score?.toFixed(1) ?? "—"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectCompany(selectedGraphNode.company_id)}
                    className="h-8 rounded-md border border-cyan-400/40 bg-cyan-400/15 px-3 text-xs font-semibold text-cyan-100 hover:bg-cyan-400/25"
                  >
                    Inspect Profile
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onRunRecommendedScenario(
                        [selectedGraphNode.company_id],
                        `single_${selectedGraphNode.company_id}`
                      )
                    }
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-amber-400/40 bg-amber-400/15 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-400/25"
                  >
                    <Play size={12} aria-hidden="true" />
                    <span>Simulate</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex w-full flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                <span>
                  Click any node to highlight upstream suppliers (teal) &amp; downstream customers
                  (amber). Drag to pan, scroll or use zoom controls.
                </span>
                <div className="flex flex-wrap gap-3 font-mono text-[10px]">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    Critical
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    High
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-teal-400" />
                    Moderate
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Low
                  </span>
                </div>
              </div>
            )}
          </div>
        </CommandPanel>

        {/* RIGHT COLUMN: Structural Exposure & Resilience + Critical Supplier Rankings + Vulnerability Leaders */}
        <div className="flex min-w-0 flex-col gap-5">
          <CommandPanel
            title="Structural Exposure & Resilience"
            subtitle={
              resilienceFocus
                ? `Cascade audit for ${resilienceFocus.target_name} (${resilienceFocus.target_id})`
                : "BFS downstream exposure & unaffected recorded supplier audit"
            }
            provenance="structural"
            accent="cyan"
            icon={<BarChart3 size={14} className="text-cyan-300" aria-hidden="true" />}
            headerAction={
              <button
                type="button"
                onClick={() => onNavigateTab("resilience")}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-cyan-300/30 bg-[#091C38]/65 px-2.5 font-mono text-[10px] text-cyan-200 backdrop-blur-md hover:border-cyan-300"
              >
                <span>Resilience</span>
                <ArrowRight size={10} aria-hidden="true" />
              </button>
            }
          >
            <div className="grid grid-cols-2 gap-2.5">
              <div className="cosmic-glass-tile rounded-xl border border-sky-300/18 p-3">
                <div className="font-mono text-[10px] text-slate-400">Critical Suppliers (&ge;60)</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-rose-400">
                  {criticalCount60}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  Lead: {topCrit[0]?.company_name ?? "—"} (
                  {topCrit[0]?.supplier_criticality_score.toFixed(1) ?? "—"})
                </div>
              </div>

              <div className="cosmic-glass-tile rounded-xl border border-sky-300/18 p-3">
                <div className="font-mono text-[10px] text-slate-400">Resilience Rate</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-300">
                  {resilienceFocus
                    ? `${resilienceFocus.structural_resilience_percentage.toFixed(1)}%`
                    : "—"}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  {resilienceFocus
                    ? `${resilienceFocus.companies_with_unaffected_suppliers} w/ ext · ${resilienceFocus.companies_without_unaffected_suppliers} w/o`
                    : "Awaiting audit"}
                </div>
              </div>

              <div className="cosmic-glass-tile rounded-xl border border-sky-300/18 p-3">
                <div className="font-mono text-[10px] text-slate-400">Downstream Reach</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-amber-300">
                  {resilienceFocus ? resilienceFocus.total_downstream_reachable : "—"}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  {resilienceFocus
                    ? `${resilienceFocus.pct_network_exposed.toFixed(1)}% of network`
                    : "—"}
                </div>
              </div>

              <div className="cosmic-glass-tile rounded-xl border border-sky-300/18 p-3">
                <div className="font-mono text-[10px] text-slate-400">Cascade Depth</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-cyan-200">
                  {resilienceFocus ? `${resilienceFocus.maximum_cascade_depth} tiers` : "—"}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  {resilienceFocus
                    ? `${resilienceFocus.total_direct_customers} direct · ${resilienceFocus.total_indirect_companies} indirect`
                    : "—"}
                </div>
              </div>
            </div>
          </CommandPanel>

          <CommandPanel
            title="Critical Supplier Rankings"
            subtitle="Top 10 by Phase 5 structural criticality score"
            provenance="structural"
            accent="purple"
            icon={<Trophy size={14} className="text-violet-300" aria-hidden="true" />}
          >
            <HorizontalBarChart
              title="Top 10 critical suppliers"
              subtitle="Click any firm to open inspector"
              items={topCrit.map((c) => ({
                id: c.company_id,
                label: `${c.criticality_rank}. ${c.company_name}`,
                subLabel: `${c.downstream_reachable_count} reachable · ${c.non_resilient_downstream_count} unbuffered`,
                value: c.supplier_criticality_score,
                category: c.criticality_category,
                color: categoryColor(c.criticality_category),
              }))}
              maxValue={100}
              onSelect={(item) => onInspectCompany(item.id)}
              variant="cosmic"
            />
          </CommandPanel>

          <CommandPanel
            title="Vulnerability Leaders"
            subtitle="Single-supplier concentration & unbuffered exposure"
            provenance="structural"
            accent="subtle"
            headerAction={
              <button
                type="button"
                onClick={() => onNavigateTab("risk")}
                className="font-mono text-[10px] text-cyan-300 underline underline-offset-2 hover:text-white"
              >
                Risk Center
              </button>
            }
          >
            <div className="cosmic-glass-tile flex flex-col divide-y divide-sky-300/12 rounded-xl border border-sky-300/16">
              {topVuln.slice(0, 5).map((v) => (
                <button
                  key={v.company_id}
                  type="button"
                  onClick={() => onInspectCompany(v.company_id)}
                  className="flex w-full items-center justify-between gap-2.5 px-3 py-2 text-left transition-colors hover:bg-cyan-400/10"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-slate-100">
                      #{v.vulnerability_rank} {v.company_name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {v.in_degree} suppliers · {v.unbuffered_exposure_count} unbuffered
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs font-medium tabular-nums text-slate-100">
                      {v.structural_vulnerability_score.toFixed(2)}
                    </span>
                    <StatusBadge label={v.vulnerability_category} showIcon={false} />
                  </div>
                </button>
              ))}
            </div>
          </CommandPanel>
        </div>
      </div>

      {/* LOWER ANALYTICAL 3-COLUMN SECTION: Scatter Landscape · Curated Scenarios · Geographic Intelligence */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {/* 1. Criticality vs. Structural Vulnerability Scatter Plot */}
        <CommandPanel
          title="Criticality vs. Structural Vulnerability"
          subtitle="250 firms by systemic downstream impact (X) & upstream concentration (Y)"
          provenance="structural"
          accent="subtle"
          icon={<TrendingUp size={14} className="text-cyan-300" aria-hidden="true" />}
          className="h-full"
        >
          <ScatterRiskChart
            title="Criticality vs. structural vulnerability landscape"
            xLabel="Supplier criticality score [0–100]"
            yLabel="Structural vulnerability score [0–100]"
            points={scatterPoints}
            onSelect={(pt) => onInspectCompany(pt.id)}
            variant="cosmic"
          />
        </CommandPanel>

        {/* 2. Phase 5 Curated Scenarios & Operational Session Summary */}
        <CommandPanel
          title="Phase 5 Curated Scenarios"
          subtitle="Deduplicated high-impact combinations evaluated via union reachability"
          provenance="scenario"
          accent="subtle"
          icon={<Layers size={14} className="text-amber-300" aria-hidden="true" />}
          headerAction={
            <button
              type="button"
              onClick={() => onNavigateTab("scenarios")}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-sky-300/25 bg-[#091C38]/65 px-2.5 font-mono text-[10px] text-cyan-200 hover:border-cyan-300"
            >
              <span>Matrix</span>
              <ArrowRight size={10} aria-hidden="true" />
            </button>
          }
          className="h-full justify-between"
        >
          <div className="flex flex-col gap-2">
            {recommended.map((rec, idx) => {
              const targetIds = rec.target_supplier_ids
                .split(";")
                .map((s) => s.trim())
                .filter(Boolean);
              const badgeTone =
                rec.total_unique_exposed >= 40
                  ? "border-rose-400/40 bg-rose-500/15 text-rose-200"
                  : "border-amber-400/40 bg-amber-500/15 text-amber-200";
              return (
                <div
                  key={rec.scenario_id}
                  className="cosmic-glass-tile flex items-center justify-between gap-2.5 rounded-xl border border-sky-300/16 px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid h-6 w-7 shrink-0 place-items-center rounded border border-cyan-300/30 bg-[#0A2040]/75 font-mono text-[11px] font-semibold text-cyan-200">
                      S{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-slate-100">
                        {rec.selection_strategy}
                      </div>
                      <div className="truncate font-mono text-[10px] text-slate-400">
                        {rec.target_supplier_names} · {rec.structural_resilience_pct.toFixed(1)}% res
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${badgeTone}`}
                    >
                      {rec.total_unique_exposed} exp
                    </span>
                    <button
                      type="button"
                      onClick={() => onRunRecommendedScenario(targetIds, rec.scenario_id)}
                      className="rounded border border-cyan-300/40 bg-cyan-400/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-100 transition-colors hover:bg-cyan-400/25"
                    >
                      Run
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="cosmic-glass-tile rounded-xl border border-amber-400/25 px-3 py-2.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase text-amber-300">
                Operational Session Runs ({sessionRuns.length})
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab("op_simulation")}
                className="font-mono text-[10px] text-amber-200 underline underline-offset-2 hover:text-white"
              >
                Open Workbench
              </button>
            </div>
            <p className="mt-1 mb-0 text-[11px] text-slate-300">
              {sessionRuns.length === 0
                ? "No session simulations executed yet. Segregated from evidence-only metrics."
                : `${sessionRuns[0].result.disruption_target.disrupted_supplier_name} (${sessionRuns[0].result.mode}) at ${sessionRuns[0].executedAtLabel}`}
            </p>
          </div>
        </CommandPanel>

        {/* 3. Geographic Intelligence Panel */}
        <GeographicIntelligenceCard
          nodes={graphNodes}
          combinedOverview={combOverview}
          onInspectCompany={onInspectCompany}
          onNavigateCombined={() => onNavigateTab("comb_overview")}
        />
      </div>

      {/* LOWER NETWORK TOPOLOGY STATISTICS ROW */}
      <NetworkTopologyCard summary={summary} nodes={graphNodes} />
    </div>
  );
}
