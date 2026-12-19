import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Globe2,
  Minimize2,
  Maximize2,
  Play,
  Search,
  TrendingUp,
} from "lucide-react";
import { sccsApi } from "../../api/client";
import { SUPPLYSIGHT_ASSETS } from "../../constants/assets";
import type {
  ActiveTab,
  CriticalityItem,
  GraphEdgeItem,
  GraphNodeItem,
  HealthData,
  NetworkSummaryData,
  ResilienceSummaryData,
  VulnerabilityItem,
} from "../../types/sccs";
import { ScatterRiskChart } from "../charts/ScatterRiskChart";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { StatusBadge } from "../common/StatusBadge";
import { CommandPanel } from "../executive/CommandPanel";
import { ExecutiveKpiStrip } from "../executive/ExecutiveKpiStrip";
import { NetworkGraphCanvas } from "../network/NetworkGraphCanvas";

interface OverviewViewProps {
  onNavigateTab: (tab: ActiveTab) => void;
  onInspectCompany: (companyId: string) => void;
  onRunRecommendedScenario: (targetIds: string[], scenarioId: string) => void;
  summary?: NetworkSummaryData | null;
  health?: HealthData | null;
  healthError?: boolean;
  refreshTick?: number;
  onDataRefreshed?: (ts: Date) => void;
}

function categoryColor(cat: string): string {
  switch (cat) {
    case "Critical":
      return "#F43F5E";
    case "High":
      return "#F59E0B";
    case "Moderate":
      return "#38BDF8";
    default:
      return "#10B981";
  }
}

/**
 * Executive Intelligence Dashboard.
 * Preserves live FastAPI structural telemetry in a focused midnight-navy and
 * gold neo-classical layout featuring the master KPIs, primary network graph,
 * structural exposure audit, and criticality-vulnerability risk landscape.
 */
export function OverviewView({
  onNavigateTab: _onNavigateTab,
  onInspectCompany,
  onRunRecommendedScenario,
  summary: externalSummary,
  health: _externalHealth,
  healthError: _externalHealthError,
  refreshTick = 0,
  onDataRefreshed,
}: OverviewViewProps) {
  const [internalSummary, setInternalSummary] = useState<NetworkSummaryData | null>(null);

  const [allCrit, setAllCrit] = useState<CriticalityItem[]>([]);
  const [allVuln, setAllVuln] = useState<VulnerabilityItem[]>([]);
  const [graphNodes, setGraphNodes] = useState<GraphNodeItem[]>([]);
  const [graphEdges, setGraphEdges] = useState<GraphEdgeItem[]>([]);
  const [graphTotals, setGraphTotals] = useState<{ nodes: number; edges: number } | null>(null);
  const [graphError, setGraphError] = useState<string | null>(null);

  const [resilienceFocus, setResilienceFocus] = useState<ResilienceSummaryData | null>(null);

  const [selectedGraphNodeId, setSelectedGraphNodeId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sectorFilter, setSectorFilter] = useState("");
  const [graphExpanded, setGraphExpanded] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const summary = externalSummary !== undefined ? externalSummary : internalSummary;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    Promise.all([
      sccsApi.getCriticalityRankings({ page: 1, page_size: 250 }, controller.signal),
      sccsApi.getVulnerabilityRankings({ page: 1, page_size: 250 }, controller.signal),
    ])
      .then(([critRes, vulnRes]) => {
        if (!active) return;
        setAllCrit(critRes.data ?? []);
        setAllVuln(vulnRes.data ?? []);
        setError(null);
        setLoading(false);
        onDataRefreshed?.(new Date());
      })
      .catch((err: unknown) => {
        if (!active || (err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load executive telemetry.");
        setLoading(false);
      });

    const secondaryTasks: Array<Promise<unknown>> = [
      sccsApi.getNetworkGraph({ include_scores: true }, controller.signal),
    ];

    if (externalSummary === undefined) {
      secondaryTasks.push(sccsApi.getNetworkSummary(controller.signal));
    }

    void Promise.allSettled(secondaryTasks).then((settled) => {
      if (!active) return;

      const [graphSettled, sumSettled] = settled as [
        PromiseSettledResult<{
          data: {
            nodes: GraphNodeItem[];
            edges: GraphEdgeItem[];
            total_graph_nodes: number;
            total_graph_edges: number;
          } | null;
        }>,
        PromiseSettledResult<{ data: NetworkSummaryData | null }> | undefined,
      ];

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

      if (sumSettled && sumSettled.status === "fulfilled" && sumSettled.value.data) {
        setInternalSummary(sumSettled.value.data);
      }
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshTick, externalSummary, onDataRefreshed]);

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
  }, [resilienceTargetId, refreshTick]);

  useEffect(() => {
    if (!graphExpanded || typeof window === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setGraphExpanded(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [graphExpanded]);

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

  const renderGraphControls = (idPrefix: string) => (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1A335C] bg-[#061020] px-3 py-2">
      <div className="flex flex-1 flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search
            size={14}
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#879AB8]"
          />
          <label htmlFor={`${idPrefix}-search`} className="sr-only">
            Search companies in network graph
          </label>
          <input
            id={`${idPrefix}-search`}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search companies (e.g. Nvidia, TSMC, Amazon)..."
            className="h-8 w-full rounded-md border border-[#284C85] bg-[#0B1931] pl-8 pr-2.5 text-xs text-[#F8F4EA] placeholder:text-[#7D92B2] focus:border-[#E5B84B] focus:outline-none"
          />
        </div>

        <label htmlFor={`${idPrefix}-sector`} className="sr-only">
          Filter network graph by sector
        </label>
        <select
          id={`${idPrefix}-sector`}
          value={sectorFilter}
          onChange={(e) => setSectorFilter(e.target.value)}
          className="h-8 rounded-md border border-[#284C85] bg-[#0B1931] px-2.5 text-xs text-[#F8F4EA] focus:border-[#E5B84B] focus:outline-none"
        >
          <option value="">All sectors ({sectors.length})</option>
          {sectors.map((sec) => (
            <option key={sec} value={sec}>
              {sec}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2 font-mono text-[10px] text-[#C9D3E5]">
        {highlightIds ? (
          <span className="rounded border border-[#E5B84B]/45 bg-[#E5B84B]/12 px-2 py-0.5 text-[#E5B84B]">
            {highlightIds.size} highlighted
          </span>
        ) : null}
        {selectedGraphNodeId ? (
          <button
            type="button"
            onClick={() => setSelectedGraphNodeId(null)}
            className="rounded border border-[#284C85] bg-[#0B1931] px-2 py-0.5 text-[#E5B84B] hover:border-[#E5B84B]"
          >
            Clear selection
          </button>
        ) : null}
      </div>
    </div>
  );

  const renderGraphFooter = () => (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1A335C] bg-[#061020] px-3.5 py-2.5 text-xs">
      {selectedGraphNode ? (
        <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#F8F4EA]">
                {selectedGraphNode.company_name}
              </span>
              <span className="font-mono text-[11px] text-[#E5B84B]">
                ({selectedGraphNode.company_id})
              </span>
              <span className="font-mono text-[11px] text-[#879AB8]">
                {selectedGraphNode.sector ?? "—"} · {selectedGraphNode.country ?? "—"}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap gap-3 font-mono text-[11px] text-[#C9D3E5]">
              <span className="text-sky-300">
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
              className="h-8 rounded-md border border-[#E5B84B]/55 bg-[#E5B84B]/12 px-3 text-xs font-semibold text-[#F8F4EA] hover:bg-[#E5B84B]/24"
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
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E5B84B]/80 bg-[#E5B84B] px-3 text-xs font-semibold text-[#061020] hover:bg-[#F3CA62]"
            >
              <Play size={12} aria-hidden="true" />
              <span>Simulate</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex w-full flex-wrap items-center justify-between gap-2 text-[11px] text-[#879AB8]">
          <span>
            Select any firm to highlight upstream suppliers (sky) &amp; downstream customers
            (amber).
          </span>
          <div className="flex flex-wrap gap-3 font-mono text-[10px] text-[#C9D3E5]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-rose-500" />
              Critical
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-amber-500" />
              High
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-sky-400" />
              Moderate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-emerald-500" />
              Low
            </span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-5 text-[#F8F4EA]">
      {/* SECTION C — FIVE MASTER TOPOLOGY KPI CARDS */}
      <ExecutiveKpiStrip summary={summary} graphTotals={graphTotals} />

      {/* PRIMARY DECK: Global Structural Supply Network (left) + Structural Exposure (right) */}
      <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(360px,430px)]">
        {/* GLOBAL STRUCTURAL SUPPLY NETWORK */}
        <CommandPanel
          title="Global Structural Supply Network"
          subtitle="Interactive 250-company, 445-directed-link topology canvas"
          provenance="structural"
          accent="cyan"
          theme="executive"
          icon={<Globe2 size={15} className="text-[#E5B84B]" aria-hidden="true" />}
          className="relative h-full overflow-hidden"
          headerAction={
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[11px] tabular-nums text-sky-300">
                {graphTotals
                  ? `${graphTotals.nodes} companies · ${graphTotals.edges} directed links`
                  : `${graphNodes.length} companies · ${graphEdges.length} links`}
              </span>
              <button
                type="button"
                onClick={() => setGraphExpanded(true)}
                aria-label="Expand network graph modal"
                title="Expand network graph"
                className="grid h-7 w-7 place-items-center rounded-md border border-[#284C85] bg-[#061020] text-[#E5B84B] transition-colors hover:border-[#E5B84B] hover:bg-[#E5B84B]/10"
              >
                <Maximize2 size={13} aria-hidden="true" />
              </button>
            </div>
          }
        >
          {/* Full-panel subtle network artwork background clipped inside card frame */}
          <div
            aria-hidden="true"
            data-testid="global-network-panel-bg"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `url(${SUPPLYSIGHT_ASSETS.network.globalBackground})`,
              backgroundSize: "cover",
              backgroundPosition: "center center",
              backgroundRepeat: "no-repeat",
              opacity: 0.34,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(6,15,31,0.84) 0%, rgba(5,12,24,0.68) 52%, rgba(4,10,21,0.90) 100%)",
            }}
          />

          <div className="relative z-10 flex flex-1 flex-col gap-3">
            {renderGraphControls("exec-graph")}

            {graphError && graphNodes.length === 0 ? (
              <div className="flex min-h-[450px] flex-col items-center justify-center gap-2 rounded-lg border border-amber-500/30 bg-[#061020]/90 p-6 text-center text-xs text-amber-200">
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
                height={450}
                variant="executive"
                transparentBackground
              />
            )}

            {renderGraphFooter()}
          </div>
        </CommandPanel>

        {/* STRUCTURAL EXPOSURE */}
        <CommandPanel
          title="Structural Exposure"
          subtitle={
            resilienceFocus
              ? `Cascade audit for ${resilienceFocus.target_name} (${resilienceFocus.target_id})`
              : "BFS downstream exposure & top critical suppliers"
          }
          provenance="structural"
          accent="subtle"
          theme="executive"
          icon={<BarChart3 size={15} className="text-[#E5B84B]" aria-hidden="true" />}
          className="h-full justify-between"
        >
          <div className="flex flex-col gap-3.5">
            {/* Properly proportioned resilience banner image below header, above KPIs */}
            <div className="relative h-32 w-full overflow-hidden rounded-lg border border-[#1A335C] bg-[#061020] sm:h-36">
              <img
                src={SUPPLYSIGHT_ASSETS.analytics.resilienceAnalysis}
                alt="Structural cascade resilience and risk containment analysis"
                className="h-full w-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050C18]/90 via-[#050C18]/30 to-[#050C18]/15"
              />
              <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#E5B84B]">
                  Structural Cascade Audit
                </span>
                <span className="truncate font-mono text-[11px] text-[#E2E8F0]">
                  {resilienceFocus ? resilienceFocus.target_name : "Unweighted BFS audit"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-[#1A335C] bg-[#061020] p-3">
                <div className="text-[11px] font-medium text-[#879AB8]">Critical Suppliers</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-rose-400">
                  {criticalCount60}
                </div>
                <div className="mt-0.5 text-[11px] text-[#879AB8]">Score &ge; 60.0</div>
              </div>

              <div className="rounded-lg border border-[#1A335C] bg-[#061020] p-3">
                <div className="text-[11px] font-medium text-[#879AB8]">Resilience Rate</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-400">
                  {resilienceFocus
                    ? `${resilienceFocus.structural_resilience_percentage.toFixed(1)}%`
                    : "—"}
                </div>
                <div className="mt-0.5 text-[11px] text-[#879AB8]">
                  {resilienceFocus
                    ? `${resilienceFocus.companies_with_unaffected_suppliers} buffered · ${resilienceFocus.companies_without_unaffected_suppliers} unbuffered`
                    : "Awaiting audit"}
                </div>
              </div>

              <div className="rounded-lg border border-[#1A335C] bg-[#061020] p-3">
                <div className="text-[11px] font-medium text-[#879AB8]">Downstream Reach</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-amber-300">
                  {resilienceFocus ? resilienceFocus.total_downstream_reachable : "—"}
                </div>
                <div className="mt-0.5 text-[11px] text-[#879AB8]">
                  {resilienceFocus
                    ? `${resilienceFocus.pct_network_exposed.toFixed(1)}% of network`
                    : "—"}
                </div>
              </div>

              <div className="rounded-lg border border-[#1A335C] bg-[#061020] p-3">
                <div className="text-[11px] font-medium text-[#879AB8]">Cascade Depth</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#E5B84B]">
                  {resilienceFocus ? `${resilienceFocus.maximum_cascade_depth} tiers` : "—"}
                </div>
                <div className="mt-0.5 text-[11px] text-[#879AB8]">
                  {resilienceFocus
                    ? `${resilienceFocus.total_direct_customers} direct · ${resilienceFocus.total_indirect_companies} indirect`
                    : "—"}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#C9D3E5]">
                  Top 3 Critical Suppliers
                </span>
                <span className="text-[11px] text-[#E5B84B]">Click to inspect</span>
              </div>

              <div className="flex flex-col divide-y divide-[#1A335C] rounded-lg border border-[#1A335C] bg-[#061020]">
                {topThreeCritical.map((item) => (
                  <button
                    key={item.company_id}
                    type="button"
                    onClick={() => {
                      setSelectedGraphNodeId(item.company_id);
                      onInspectCompany(item.company_id);
                    }}
                    className="flex w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-sky-400/[0.06]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-[#F8F4EA]">
                        {item.criticality_rank}. {item.company_name}
                      </div>
                      <div className="text-[11px] text-[#879AB8]">
                        {item.downstream_reachable_count} reachable ·{" "}
                        {item.non_resilient_downstream_count} unbuffered
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#F8F4EA]">
                        {item.supplier_criticality_score.toFixed(1)}
                      </span>
                      <StatusBadge label={item.criticality_category} showIcon={false} />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CommandPanel>
      </div>

      {/* LOWER ANALYTICAL ROW: Full-width compact Risk Landscape */}
      <CommandPanel
        title="Risk Landscape"
        subtitle="Criticality vs. Structural Vulnerability Across 250 Companies"
        provenance="structural"
        accent="subtle"
        theme="executive"
        icon={<TrendingUp size={15} className="text-[#E5B84B]" aria-hidden="true" />}
      >
        <ScatterRiskChart
          title="Criticality vs. structural vulnerability landscape"
          xLabel="Supplier criticality score [0–100]"
          yLabel="Structural vulnerability score [0–100]"
          points={scatterPoints}
          onSelect={(pt) => onInspectCompany(pt.id)}
          variant="executive"
        />
      </CommandPanel>

      {/* EXPANDED NETWORK GRAPH MODAL */}
      {graphExpanded ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded Global Structural Supply Network"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#020710]/85 p-4 backdrop-blur-md"
        >
          <div className="executive-panel executive-panel-gold flex max-h-[92vh] w-full max-w-6xl flex-col gap-3 rounded-xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 border-b border-[#1A335C] pb-3">
              <div className="flex items-center gap-2">
                <Globe2 size={16} className="text-[#E5B84B]" aria-hidden="true" />
                <h2 className="m-0 text-sm font-semibold text-[#F8F4EA] sm:text-base">
                  Global Structural Supply Network — Expanded View
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGraphExpanded(false)}
                aria-label="Close expanded network graph"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#284C85] bg-[#061020] px-2.5 text-xs font-medium text-[#F8F4EA] hover:border-[#E5B84B]"
              >
                <Minimize2 size={13} aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>

            {renderGraphControls("exec-graph-modal")}

            <NetworkGraphCanvas
              nodes={graphNodes}
              edges={graphEdges}
              selectedCompanyId={selectedGraphNodeId}
              onSelectCompany={(id) => setSelectedGraphNodeId(id)}
              highlightIds={highlightIds}
              height={540}
              variant="executive"
            />

            {renderGraphFooter()}
          </div>
        </div>
      ) : null}
    </div>
  );
}
