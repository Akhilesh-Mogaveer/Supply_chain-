import { useEffect, useMemo, useState } from "react";
import { Globe2, Maximize2, Minimize2, ShieldCheck } from "lucide-react";
import { sccsApi } from "../../api/client";
import { SUPPLYSIGHT_ASSETS } from "../../constants/assets";
import type {
  CompanySummaryItem,
  GraphEdgeItem,
  GraphNodeItem,
  MultiSimulationData,
  RecommendedScenarioItem,
  SingleSimulationData,
} from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { StatusBadge } from "../common/StatusBadge";
import { TablePagination } from "../common/TablePagination";
import {
  NetworkGraphCanvas,
  type SimulationOverlay,
} from "../network/NetworkGraphCanvas";
import { SimulationConfigPanel } from "../simulation/SimulationConfigPanel";
import { SimulationKpiCards } from "../simulation/SimulationKpiCards";

interface SimulationWorkbenchViewProps {
  initialTargets: string[];
  initialScenarioId?: string;
  onInspectCompany: (companyId: string) => void;
  refreshTick?: number;
  onDataRefreshed?: (ts: Date) => void;
}

export function SimulationWorkbenchView({
  initialTargets,
  initialScenarioId,
  onInspectCompany,
  refreshTick = 0,
  onDataRefreshed,
}: SimulationWorkbenchViewProps) {
  const [mode, setMode] = useState<"single" | "multiple">(
    initialTargets.length > 1 ? "multiple" : "single"
  );
  const [singleTarget, setSingleTarget] = useState<string>(initialTargets[0] ?? "nvda");
  const [multiTargets, setMultiTargets] = useState<string[]>(
    initialTargets.length > 1 ? initialTargets : ["amzn", "msft"]
  );
  const [addCandidate, setAddCandidate] = useState<string>("nvda");
  const [scenarioId, setScenarioId] = useState<string>(initialScenarioId ?? "");

  const [companies, setCompanies] = useState<CompanySummaryItem[]>([]);
  const [nodes, setNodes] = useState<GraphNodeItem[]>([]);
  const [edges, setEdges] = useState<GraphEdgeItem[]>([]);
  const [recommended, setRecommended] = useState<RecommendedScenarioItem[]>([]);

  const [singleResult, setSingleResult] = useState<SingleSimulationData | null>(null);
  const [multiResult, setMultiResult] = useState<MultiSimulationData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [exposedPage, setExposedPage] = useState(1);
  const [topologyExpanded, setTopologyExpanded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      sccsApi.getCompanies({ page: 1, page_size: 250, sort_by: "company_name" }, controller.signal),
      sccsApi.getNetworkGraph({ include_scores: true }, controller.signal),
      sccsApi.getRecommendedScenarios(controller.signal),
    ])
      .then(([compRes, graphRes, recRes]) => {
        setCompanies(compRes.data ?? []);
        const g = graphRes.data;
        setNodes(g?.nodes ?? []);
        setEdges(g?.edges ?? []);
        setRecommended(recRes.data ?? []);
        onDataRefreshed?.(new Date());
      })
      .catch(() => {});

    return () => controller.abort();
  }, [refreshTick, onDataRefreshed]);

  useEffect(() => {
    if (initialTargets.length === 0) return;
    let active = true;
    const targetIds = [...initialTargets];
    const req =
      targetIds.length === 1
        ? sccsApi
            .runSingleSimulation({
              target_company_id: targetIds[0],
              scenario_id: initialScenarioId?.trim() || undefined,
            })
            .then((res) => {
              if (!active) return;
              setSingleResult(res.data);
              setMultiResult(null);
              setExposedPage(1);
              setSelectedNodeId(res.data?.target_company_id ?? null);
              setError(null);
              onDataRefreshed?.(new Date());
            })
        : sccsApi
            .runMultiSimulation({
              target_company_ids: targetIds,
              scenario_id: initialScenarioId?.trim() || undefined,
            })
            .then((res) => {
              if (!active) return;
              setMultiResult(res.data);
              setSingleResult(null);
              setExposedPage(1);
              setSelectedNodeId(res.data?.target_company_ids[0] ?? null);
              setError(null);
              onDataRefreshed?.(new Date());
            });

    req.catch((err: unknown) => {
      if (!active) return;
      setError(err instanceof Error ? err.message : "Disruption simulation failed.");
    });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!topologyExpanded || typeof window === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setTopologyExpanded(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [topologyExpanded]);

  const companyNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of companies) {
      map.set(c.company_id, c.company_name);
    }
    return map;
  }, [companies]);

  async function executeSingle(targetId: string, scenId?: string) {
    setLoading(true);
    setError(null);
    setMultiResult(null);
    try {
      const res = await sccsApi.runSingleSimulation({
        target_company_id: targetId,
        scenario_id: scenId?.trim() || undefined,
      });
      setSingleResult(res.data);
      setExposedPage(1);
      setSelectedNodeId(res.data?.target_company_id ?? null);
      onDataRefreshed?.(new Date());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Single disruption simulation failed.");
    } finally {
      setLoading(false);
    }
  }

  async function executeMulti(targetIds: string[], scenId?: string) {
    if (targetIds.length === 0) {
      setError("Select at least one supplier to disrupt.");
      return;
    }
    setLoading(true);
    setError(null);
    setSingleResult(null);
    try {
      const res = await sccsApi.runMultiSimulation({
        target_company_ids: targetIds,
        scenario_id: scenId?.trim() || undefined,
      });
      setMultiResult(res.data);
      setExposedPage(1);
      setSelectedNodeId(res.data?.target_company_ids[0] ?? null);
      onDataRefreshed?.(new Date());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Multi-supplier simulation failed.");
    } finally {
      setLoading(false);
    }
  }

  const simulationOverlay: SimulationOverlay | null = useMemo(() => {
    if (singleResult) {
      const directIds = new Set(singleResult.directly_exposed_companies.map((c) => c.company_id));
      const indirectIds = new Set(
        singleResult.indirectly_exposed_companies.map((c) => c.company_id)
      );
      const unbufferedIds = new Set(
        [...singleResult.directly_exposed_companies, ...singleResult.indirectly_exposed_companies]
          .filter((c) => !c.has_unaffected_recorded_supplier)
          .map((c) => c.company_id)
      );
      return {
        targetIds: new Set([singleResult.target_company_id]),
        directIds,
        indirectIds,
        unbufferedIds,
      };
    }
    if (multiResult) {
      const directIds = new Set(multiResult.direct_exposed_companies.map((c) => c.company_id));
      const indirectIds = new Set(
        multiResult.indirect_exposed_companies.map((c) => c.company_id)
      );
      const unbufferedIds = new Set(
        [...multiResult.direct_exposed_companies, ...multiResult.indirect_exposed_companies]
          .filter((c) => !c.has_unaffected_recorded_supplier)
          .map((c) => c.company_id)
      );
      return {
        targetIds: new Set(multiResult.target_company_ids),
        directIds,
        indirectIds,
        unbufferedIds,
      };
    }
    return null;
  }, [singleResult, multiResult]);

  const activeTierItems = useMemo(() => {
    const active = singleResult ?? multiResult;
    if (!active) return [];
    return Object.entries(active.tier_distribution).map(([tier, count]) => {
      const unbuffered = active.tier_without_unaffected_distribution[tier] ?? 0;
      return {
        id: `tier-${tier}`,
        label: `Cascade Tier ${tier}`,
        subLabel: `${unbuffered} without unaffected recorded supplier`,
        value: count,
        secondaryValue: unbuffered,
        color: Number(tier) === 1 ? "#F59E0B" : "#38BDF8",
      };
    });
  }, [singleResult, multiResult]);

  const singleExposedRows = useMemo(
    () =>
      singleResult
        ? [
            ...singleResult.directly_exposed_companies,
            ...singleResult.indirectly_exposed_companies,
          ]
        : [],
    [singleResult]
  );

  const multiExposedRows = useMemo(
    () =>
      multiResult
        ? [
            ...multiResult.direct_exposed_companies,
            ...multiResult.indirect_exposed_companies,
          ]
        : [],
    [multiResult]
  );

  const exposedTotal = singleResult ? singleExposedRows.length : multiExposedRows.length;
  const exposedTotalPages = Math.max(1, Math.ceil(exposedTotal / 10));
  const safeExposedPage = Math.min(Math.max(1, exposedPage), exposedTotalPages);
  const pagedSingleExposed = singleExposedRows.slice(
    (safeExposedPage - 1) * 10,
    safeExposedPage * 10
  );
  const pagedMultiExposed = multiExposedRows.slice(
    (safeExposedPage - 1) * 10,
    safeExposedPage * 10
  );

  const selectedExposedDetail = useMemo(() => {
    if (!selectedNodeId) return null;
    if (singleResult) {
      const found = singleExposedRows.find((r) => r.company_id === selectedNodeId);
      if (!found) return null;
      return {
        name: found.company_name,
        id: found.company_id,
        path: found.propagation_path,
        unaffectedList: found.unaffected_suppliers_list,
      };
    }
    if (multiResult) {
      const found = multiExposedRows.find((r) => r.company_id === selectedNodeId);
      if (!found) return null;
      return {
        name: found.company_name,
        id: found.company_id,
        path: found.shortest_propagation_path,
        unaffectedList: found.unaffected_suppliers_list,
      };
    }
    return null;
  }, [selectedNodeId, singleResult, multiResult, singleExposedRows, multiExposedRows]);

  const activeTargetSummaryLabel = singleResult
    ? `${singleResult.target_company_name} (${singleResult.target_company_id})`
    : multiResult
    ? `${multiResult.num_disrupted_suppliers} targets (${multiResult.target_company_names.join(", ")})`
    : null;

  const renderCascadeLegend = () => (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5B84B]/25 pt-3 text-xs text-[#879AB8]">
      <div className="flex flex-wrap gap-4">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
          Target (Disrupted)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
          Tier 1 (Direct)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
          Tier 2+ (Indirect)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          Buffered / Unaffected Supplier Present
        </span>
      </div>

      {activeTargetSummaryLabel ? (
        <span className="font-mono text-[11px] text-rose-300">{activeTargetSummaryLabel}</span>
      ) : null}
    </div>
  );

  return (
    <div className="flex flex-col gap-4 text-[#F8F4EA]">
      {/* DISRUPTION SCENARIO CONFIGURATION */}
      <SimulationConfigPanel
        mode={mode}
        onModeChange={setMode}
        singleTarget={singleTarget}
        onSingleTargetChange={setSingleTarget}
        multiTargets={multiTargets}
        onAddMultiTarget={(id) => {
          if (!multiTargets.includes(id)) {
            setMultiTargets((prev) => [...prev, id]);
          }
        }}
        onRemoveMultiTarget={(id) =>
          setMultiTargets((prev) => prev.filter((item) => item !== id))
        }
        addCandidate={addCandidate}
        onAddCandidateChange={setAddCandidate}
        scenarioId={scenarioId}
        onScenarioIdChange={setScenarioId}
        companies={companies}
        companyNameMap={companyNameMap}
        recommended={recommended}
        loading={loading}
        onExecuteSingle={() => void executeSingle(singleTarget, scenarioId)}
        onExecuteMulti={() => void executeMulti(multiTargets, scenarioId)}
        onRunPreset={(tids, presetId) => {
          setMultiTargets(tids);
          setScenarioId(presetId);
          void executeMulti(tids, presetId);
        }}
      />

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs text-rose-200"
        >
          {error}
        </div>
      ) : null}

      {/* SECTION 7 — FOUR SIMULATION KPI CARDS */}
      <SimulationKpiCards singleResult={singleResult} multiResult={multiResult} />

      {singleResult || multiResult ? (
        <>
          {/* SECTIONS 8 & 9 — CASCADE TOPOLOGY + TIER BREAKDOWN */}
          <div className="grid items-stretch gap-4 lg:grid-cols-[1.45fr_1fr]">
            {/* CASCADE PROPAGATION TOPOLOGY */}
            <section
              aria-label="Cascade Propagation Graph Overlay"
              className="executive-panel executive-panel-gold-bright relative flex flex-col justify-between gap-3 overflow-hidden rounded-xl p-4 sm:p-5"
            >
              <div
                aria-hidden="true"
                data-testid="cascade-topology-panel-bg"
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
                    "linear-gradient(180deg, rgba(6,15,31,0.82) 0%, rgba(5,12,24,0.68) 52%, rgba(4,10,21,0.88) 100%)",
                }}
              />

              <header className="relative z-10 flex flex-wrap items-start justify-between gap-3 border-b border-[#E5B84B]/25 pb-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Globe2 size={15} className="shrink-0 text-[#E5B84B]" aria-hidden="true" />
                    <h2 className="font-industrial m-0 text-sm font-semibold tracking-[0.02em] text-[#F8F4EA] sm:text-base">
                      Cascade Propagation Topology
                    </h2>
                  </div>
                  <p className="mt-1 mb-0 text-xs text-[#879AB8]">
                    Crimson target(s), amber Tier 1 direct, teal Tier 2+ indirect
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setTopologyExpanded(true)}
                  aria-label="Expand cascade propagation topology modal"
                  title="Expand cascade topology"
                  className="executive-control-gold grid h-8 w-8 shrink-0 place-items-center rounded-md text-[#E5B84B] hover:text-[#F5D77F]"
                >
                  <Maximize2 size={14} aria-hidden="true" />
                </button>
              </header>

              <div className="relative z-10">
                <NetworkGraphCanvas
                  nodes={nodes}
                  edges={edges}
                  selectedCompanyId={selectedNodeId}
                  onSelectCompany={(id) => {
                    setSelectedNodeId(id);
                    onInspectCompany(id);
                  }}
                  simulationOverlay={simulationOverlay}
                  height={420}
                  variant="executive"
                  transparentBackground
                />
              </div>

              <div className="relative z-10">{renderCascadeLegend()}</div>
            </section>

            {/* CASCADE TIER & REDUNDANCY BREAKDOWN */}
            <div className="flex flex-col gap-3">
              <HorizontalBarChart
                title="Cascade Tier & Redundancy Breakdown"
                subtitle="Primary bar = total exposed; darker secondary bar = zero unaffected recorded suppliers"
                items={activeTierItems}
                secondaryLabel="No unaffected supplier"
                variant="executive"
              />

              <div className="executive-panel executive-panel-gold flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs">
                <div className="flex min-w-0 items-center gap-2.5">
                  <img
                    src={SUPPLYSIGHT_ASSETS.analytics.resilienceAnalysis}
                    alt="Structural resilience visual"
                    className="h-9 w-14 shrink-0 rounded border border-[#E5B84B]/40 object-cover"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-medium text-[#F8F4EA]">
                      <ShieldCheck size={13} className="shrink-0 text-emerald-400" aria-hidden="true" />
                      <span>Topological Redundancy Note</span>
                    </div>
                    <p className="m-0 truncate text-[11px] text-[#879AB8]">
                      Scenarios measure structural reachability, not physical stock shortages.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 10 — EXPOSED DOWNSTREAM COMPANIES TABLE */}
          <section
            aria-label="Exposed Downstream Companies"
            className="executive-panel executive-panel-gold-bright flex flex-col gap-3 rounded-xl p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5B84B]/25 pb-3">
              <div>
                <h2 className="font-industrial m-0 text-sm font-semibold tracking-[0.02em] text-[#F8F4EA] sm:text-base">
                  Exposed Downstream Companies
                </h2>
                <p className="mt-1 mb-0 text-xs text-[#879AB8]">
                  Select any company to inspect recorded upstream suppliers and cascade path
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#F5D77F]">
                {exposedTotal} exposed firms
              </span>
            </div>

            {selectedExposedDetail ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5B84B]/45 bg-[#061020] px-3.5 py-2 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-[#E5B84B]">
                    Cascade Path ({selectedExposedDetail.name}):
                  </span>{" "}
                  <span className="font-mono text-[11px] text-[#DDE6F3]">
                    {selectedExposedDetail.path}
                  </span>
                </div>
                <div className="font-mono text-[11px] text-[#879AB8]">
                  Unaffected suppliers:{" "}
                  <span className="text-emerald-300">
                    {selectedExposedDetail.unaffectedList || "None recorded"}
                  </span>
                </div>
              </div>
            ) : null}

            <div className="overflow-x-auto rounded-lg border border-[#E5B84B]/25 bg-[#050C18]/85 shadow-[inset_0_1px_0_rgba(245,215,127,0.10)]">
              {singleResult ? (
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E5B84B]/25 bg-[#071326] text-[11px] font-semibold tracking-wide text-[#F5D77F]">
                      <th className="px-3.5 py-2.5">Company</th>
                      <th className="px-3.5 py-2.5">Depth</th>
                      <th className="px-3.5 py-2.5">Immediate Cascade Supplier</th>
                      <th className="px-3.5 py-2.5 text-right">Recorded / Unaffected</th>
                      <th className="px-3.5 py-2.5">Resilience Classification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A335C]/75">
                    {pagedSingleExposed.map((row) => {
                      const isSelected = selectedNodeId === row.company_id;
                      return (
                        <tr
                          key={row.company_id}
                          className={
                            isSelected
                              ? "bg-[#E5B84B]/14"
                              : "transition-colors hover:bg-[#E5B84B]/[0.06]"
                          }
                        >
                          <td className="px-3.5 py-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedNodeId(row.company_id);
                                onInspectCompany(row.company_id);
                              }}
                              className="font-medium text-[#F8F4EA] underline decoration-[#284C85] underline-offset-4 transition-colors hover:text-[#E5B84B] hover:decoration-[#E5B84B]"
                            >
                              {row.company_name}
                            </button>
                          </td>
                          <td className="px-3.5 py-2.5 font-mono tabular-nums text-[#C9D3E5]">
                            Tier {row.cascade_depth}
                          </td>
                          <td className="px-3.5 py-2.5 text-[#DDE6F3]">
                            {row.immediate_supplier_in_cascade}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#F8F4EA]">
                            {row.total_recorded_suppliers} / {row.unaffected_suppliers_count}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <StatusBadge label={row.resilience_classification} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : multiResult ? (
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E5B84B]/25 bg-[#071326] text-[11px] font-semibold tracking-wide text-[#F5D77F]">
                      <th className="px-3.5 py-2.5">Company</th>
                      <th className="px-3.5 py-2.5">Min Depth</th>
                      <th className="px-3.5 py-2.5">Disrupting Sources</th>
                      <th className="px-3.5 py-2.5">Closest Source</th>
                      <th className="px-3.5 py-2.5 text-right">Recorded / Unaffected</th>
                      <th className="px-3.5 py-2.5">Resilience Classification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A335C]/75">
                    {pagedMultiExposed.map((row) => {
                      const isSelected = selectedNodeId === row.company_id;
                      return (
                        <tr
                          key={row.company_id}
                          className={
                            isSelected
                              ? "bg-[#E5B84B]/14"
                              : "transition-colors hover:bg-[#E5B84B]/[0.06]"
                          }
                        >
                          <td className="px-3.5 py-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedNodeId(row.company_id);
                                onInspectCompany(row.company_id);
                              }}
                              className="font-medium text-[#F8F4EA] underline decoration-[#284C85] underline-offset-4 transition-colors hover:text-[#E5B84B] hover:decoration-[#E5B84B]"
                            >
                              {row.company_name}
                            </button>
                          </td>
                          <td className="px-3.5 py-2.5 font-mono tabular-nums text-[#C9D3E5]">
                            Tier {row.min_cascade_depth}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <span className="font-mono text-[#F8F4EA]">
                              {row.disrupting_sources_count}
                            </span>
                            <span className="ml-2 text-[#879AB8]">{row.disrupting_sources_list}</span>
                          </td>
                          <td className="px-3.5 py-2.5 text-[#DDE6F3]">
                            {row.closest_disrupted_supplier}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#F8F4EA]">
                            {row.total_recorded_suppliers} / {row.unaffected_suppliers_count}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <StatusBadge label={row.resilience_classification} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : null}
            </div>

            <TablePagination
              page={safeExposedPage}
              pageSize={10}
              totalItems={exposedTotal}
              onPageChange={setExposedPage}
              entityLabel="companies"
              variant="executive"
            />
          </section>

          {/* EXPANDED CASCADE TOPOLOGY MODAL */}
          {topologyExpanded ? (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Expanded Cascade Propagation Topology"
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#020710]/85 p-4 backdrop-blur-md"
            >
              <div className="executive-panel executive-panel-gold-bright flex max-h-[92vh] w-full max-w-6xl flex-col gap-3 rounded-xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3 border-b border-[#E5B84B]/25 pb-3">
                  <div className="flex items-center gap-2">
                    <Globe2 size={16} className="text-[#E5B84B]" aria-hidden="true" />
                    <h2 className="font-industrial m-0 text-sm font-semibold text-[#F8F4EA] sm:text-base">
                      Cascade Propagation Topology — Expanded View
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTopologyExpanded(false)}
                    aria-label="Close expanded cascade topology modal"
                    className="executive-control-gold inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[#F8F4EA] hover:text-[#F5D77F]"
                  >
                    <Minimize2 size={13} aria-hidden="true" />
                    <span>Close</span>
                  </button>
                </div>

                <NetworkGraphCanvas
                  nodes={nodes}
                  edges={edges}
                  selectedCompanyId={selectedNodeId}
                  onSelectCompany={(id) => {
                    setSelectedNodeId(id);
                    onInspectCompany(id);
                  }}
                  simulationOverlay={simulationOverlay}
                  height={560}
                  variant="executive"
                />

                {renderCascadeLegend()}
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
