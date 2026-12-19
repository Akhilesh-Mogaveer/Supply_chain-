import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Globe2,
  MapPin,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { sccsApi } from "../../api/client";
import { VERIFIED_GLOBE_ARCS, VERIFIED_GLOBE_NODES } from "../../data/verifiedGlobeNodes";
import type { CombinedOverviewReport } from "../../types/combined";
import type { OperationalOverviewData } from "../../types/operational";
import type {
  ActiveTab,
  CriticalityItem,
  GraphEdgeItem,
  GraphNodeItem,
  RecommendedScenarioItem,
  ResilienceSummaryData,
  VulnerabilityItem,
} from "../../types/sccs";
import { ScatterRiskChart } from "../charts/ScatterRiskChart";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { StatusBadge } from "../common/StatusBadge";
import { CommandPanel } from "../executive/CommandPanel";
import { NetworkGraphCanvas } from "../network/NetworkGraphCanvas";

interface OverviewViewProps {
  onNavigateTab: (tab: ActiveTab) => void;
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

/**
 * Focused Executive Intelligence Dashboard containing five concise analytical sections:
 * 1. Network Snapshot, 2. Structural Exposure, 3. Risk Landscape,
 * 4. Intelligence Highlights, and 5. Detailed Analysis Navigation.
 */
export function OverviewView({
  onNavigateTab: _onNavigateTab,
  onInspectCompany,
  onRunRecommendedScenario,
}: OverviewViewProps) {
  const [allCrit, setAllCrit] = useState<CriticalityItem[]>([]);
  const [allVuln, setAllVuln] = useState<VulnerabilityItem[]>([]);
  const [recommended, setRecommended] = useState<RecommendedScenarioItem[]>([]);
  const [graphNodes, setGraphNodes] = useState<GraphNodeItem[]>([]);
  const [graphEdges, setGraphEdges] = useState<GraphEdgeItem[]>([]);
  const [graphTotals, setGraphTotals] = useState<{ nodes: number; edges: number } | null>(null);
  const [graphError, setGraphError] = useState<string | null>(null);

  const [opOverview, setOpOverview] = useState<OperationalOverviewData | null>(null);
  const [combOverview, setCombOverview] = useState<CombinedOverviewReport | null>(null);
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
      sccsApi.getCriticalityRankings({ page: 1, page_size: 250 }, controller.signal),
      sccsApi.getVulnerabilityRankings({ page: 1, page_size: 250 }, controller.signal),
      sccsApi.getRecommendedScenarios(controller.signal),
    ])
      .then(([critRes, vulnRes, recRes]) => {
        if (!active) return;
        setAllCrit(critRes.data ?? []);
        setAllVuln(vulnRes.data ?? []);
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
      sccsApi.getOperationalOverview({}, controller.signal),
      sccsApi.getCombinedOverview({ include_scenario: false }, controller.signal),
    ]).then(([graphSettled, opSettled, combSettled]) => {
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

      if (opSettled.status === "fulfilled") {
        setOpOverview(opSettled.value.data);
      }
      if (combSettled.status === "fulfilled") {
        setCombOverview(combSettled.value.data);
      }
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const topThreeCritical = useMemo(() => allCrit.slice(0, 3), [allCrit]);
  const resilienceTargetId = selectedGraphNodeId ?? topThreeCritical[0]?.company_id ?? "nvda";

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

  const jurisdictionCount = useMemo(() => {
    const set = new Set<string>();
    for (const node of graphNodes) {
      if (node.country?.trim()) set.add(node.country.trim());
    }
    return set.size;
  }, [graphNodes]);

  if (loading) {
    return <LoadingSkeleton rows={5} label="Loading Executive Intelligence..." />;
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

  const highlightScenarios = recommended.slice(0, 2);

  return (
    <div className="flex flex-col gap-5 text-slate-100">
      {/* TOP DECK: Section 1 (Network Snapshot) + Section 2 (Structural Exposure) */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.5fr)_370px]">
        {/* SECTION 1 — NETWORK SNAPSHOT */}
        <CommandPanel
          title="Network Snapshot"
          subtitle="Interactive 250-company, 445-directed-link master supply network"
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
            <div className="cosmic-glass-tile flex min-h-[480px] flex-col items-center justify-center gap-2 rounded-xl border border-amber-400/30 p-6 text-center text-xs text-amber-200">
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
              height={480}
              variant="cosmic"
            />
          )}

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
                  Select any firm to highlight upstream suppliers (teal) &amp; downstream customers
                  (amber).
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

        {/* SECTION 2 — STRUCTURAL EXPOSURE */}
        <CommandPanel
          title="Structural Exposure"
          subtitle={
            resilienceFocus
              ? `Cascade audit for ${resilienceFocus.target_name} (${resilienceFocus.target_id})`
              : "BFS downstream exposure & top critical suppliers"
          }
          provenance="structural"
          accent="cyan"
          icon={<BarChart3 size={14} className="text-cyan-300" aria-hidden="true" />}
        >
          <div className="grid grid-cols-2 gap-2.5">
            <div className="cosmic-glass-tile rounded-xl border border-sky-300/18 p-3">
              <div className="font-mono text-[10px] text-slate-400">Critical Suppliers</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-rose-400">
                {criticalCount60}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">Score &ge; 60.0</div>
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
                  ? `${resilienceFocus.companies_with_unaffected_suppliers} buffered · ${resilienceFocus.companies_without_unaffected_suppliers} unbuffered`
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

          {/* Top Three Critical Suppliers */}
          <div className="flex flex-col gap-2 pt-1">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Top 3 Critical Suppliers
              </span>
              <span className="font-mono text-[10px] text-cyan-300/80">Click to inspect</span>
            </div>

            <div className="cosmic-glass-tile flex flex-col divide-y divide-sky-300/12 rounded-xl border border-sky-300/18">
              {topThreeCritical.map((item) => (
                <button
                  key={item.company_id}
                  type="button"
                  onClick={() => {
                    setSelectedGraphNodeId(item.company_id);
                    onInspectCompany(item.company_id);
                  }}
                  className="flex w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-cyan-400/10"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-slate-100">
                      {item.criticality_rank}. {item.company_name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {item.downstream_reachable_count} reachable ·{" "}
                      {item.non_resilient_downstream_count} unbuffered
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-xs font-semibold tabular-nums text-white">
                      {item.supplier_criticality_score.toFixed(1)}
                    </span>
                    <StatusBadge label={item.criticality_category} showIcon={false} />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </CommandPanel>
      </div>

      {/* LOWER ANALYTICAL ROW: Section 3 (Risk Landscape) + Section 4 (Intelligence Highlights) */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* SECTION 3 — RISK LANDSCAPE */}
        <CommandPanel
          title="Risk Landscape"
          subtitle="Criticality vs. structural vulnerability across 250 recorded companies"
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

        {/* SECTION 4 — INTELLIGENCE HIGHLIGHTS */}
        <CommandPanel
          title="Intelligence Highlights"
          subtitle="Leading curated disruption scenarios, verified geographic footprint & data-quality status"
          provenance="combined"
          accent="purple"
          icon={<Sparkles size={14} className="text-violet-300" aria-hidden="true" />}
          className="h-full justify-between"
        >
          {/* Two Most Relevant Curated Disruption Scenarios */}
          <div className="flex flex-col gap-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Top Curated Disruption Scenarios
            </div>
            {highlightScenarios.map((rec, idx) => {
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
                  className="cosmic-glass-tile flex items-center justify-between gap-2.5 rounded-xl border border-sky-300/16 px-3 py-2.5"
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

          {/* Compact Geographic Intelligence Preview */}
          <div className="cosmic-glass-tile flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-300/16 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <MapPin size={14} className="shrink-0 text-cyan-300" aria-hidden="true" />
              <div>
                <div className="text-xs font-medium text-slate-100">
                  Geographic Intelligence Preview
                </div>
                <div className="font-mono text-[10px] text-slate-400">
                  {jurisdictionCount || "—"} jurisdictions · {VERIFIED_GLOBE_NODES.length} verified
                  facilities · {VERIFIED_GLOBE_ARCS.length} arcs
                </div>
              </div>
            </div>
            <span className="font-mono text-[11px] text-violet-200">
              {combOverview
                ? `${combOverview.mapping_status_counts.matched}/${combOverview.total_reconciled_entities} matched`
                : "No synthetic coords"}
            </span>
          </div>

          {/* Small Data-Quality Status Indicator */}
          <div className="cosmic-glass-tile flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-300/16 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <ShieldCheck size={14} className="shrink-0 text-emerald-300" aria-hidden="true" />
              <span className="font-medium text-slate-200">Data Quality Status</span>
            </div>
            {opOverview ? (
              <div className="flex items-center gap-2 font-mono text-[11px]">
                <span className="text-emerald-300">
                  {opOverview.data_quality.overall_status} (
                  {opOverview.data_quality.total_validation_errors} errors)
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-amber-200">
                  {opOverview.physical_inventory_availability.availability_status}
                </span>
              </div>
            ) : (
              <span className="font-mono text-[11px] text-slate-400">
                Operational telemetry unavailable
              </span>
            )}
          </div>
        </CommandPanel>
      </div>

      {/* SECTION 5 — DETAILED ANALYSIS NAVIGATION */}
      {/* <CommandPanel
        title="Detailed Analysis Navigation"
        subtitle="Open dedicated workspaces for graph exploration, risk scoring, scenario stress tests, and provenance"
        accent="subtle"
        icon={<Compass size={14} className="text-cyan-300" aria-hidden="true" />}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {WORKSPACE_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => onNavigateTab(item.tab)}
                className="cosmic-glass-tile group flex items-center justify-between gap-2.5 rounded-xl border border-sky-300/18 px-3.5 py-3 text-left transition-colors hover:border-cyan-300/50 hover:bg-cyan-400/10"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    size={15}
                    aria-hidden="true"
                    className="shrink-0 text-cyan-300 transition-transform group-hover:translate-x-0.5"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-100">
                      {item.label}
                    </div>
                    <div className="truncate text-[10px] text-slate-400">{item.hint}</div>
                  </div>
                </div>
                <ArrowRight size={13} aria-hidden="true" className="shrink-0 text-cyan-300/80" />
              </button>
            );
          })}
        </div>
      </CommandPanel> */}
    </div>
  );
}
