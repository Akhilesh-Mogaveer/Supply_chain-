import { useEffect, useMemo, useState } from "react";
import { Layers, Play, Plus, Trash2, Zap } from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  CompanySummaryItem,
  GraphEdgeItem,
  GraphNodeItem,
  MultiSimulationData,
  RecommendedScenarioItem,
  SingleSimulationData,
} from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { MetricReadout } from "../common/KpiCard";
import { ScientificDisclaimer } from "../common/ScientificDisclaimer";
import { StatusBadge } from "../common/StatusBadge";
import { TablePagination } from "../common/TablePagination";
import {
  NetworkGraphCanvas,
  type SimulationOverlay,
} from "../network/NetworkGraphCanvas";

interface SimulationWorkbenchViewProps {
  initialTargets: string[];
  initialScenarioId?: string;
  onInspectCompany: (companyId: string) => void;
}

export function SimulationWorkbenchView({
  initialTargets,
  initialScenarioId,
  onInspectCompany,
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

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      sccsApi.getCompanies({ page: 1, page_size: 250, sort_by: "company_name" }, controller.signal),
      sccsApi.getNetworkGraph({ include_scores: true }, controller.signal),
      sccsApi.getRecommendedScenarios(controller.signal),
    ])
      .then(([compRes, graphRes, recRes]) => {
        setCompanies(compRes.data ?? []);
        setNodes(graphRes.data?.nodes ?? []);
        setEdges(graphRes.data?.edges ?? []);
        setRecommended(recRes.data ?? []);
      })
      .catch(() => {});

    return () => controller.abort();
  }, []);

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

  return (
    <div className="flex flex-col gap-5">
      <ScientificDisclaimer note="Simulations clone the read-only master graph (250 nodes, 445 edges), remove selected supplier(s), trace BFS cascade tiers, and evaluate unaffected recorded suppliers outside the full affected set." />

      <section
        aria-label="Disruption Simulation Controls"
        className="flex flex-col gap-4 rounded-lg border border-seam bg-carbon p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-medium text-slate-100">
              Disruption scenario configuration
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Single-supplier BFS traversal or simultaneous multi-supplier cascade removal
            </p>
          </div>
          <div className="flex gap-1.5 rounded-lg border border-seam bg-basalt p-1" role="group" aria-label="Simulation mode selector">
            <button
              type="button"
              aria-pressed={mode === "single"}
              onClick={() => setMode("single")}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                mode === "single"
                  ? "bg-[#D99B38] text-[#120D08]"
                  : "text-[#CBB897] hover:text-slate-100"
              }`}
            >
              <Zap size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Single supplier</span>
            </button>
            <button
              type="button"
              aria-pressed={mode === "multiple"}
              onClick={() => setMode("multiple")}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                mode === "multiple"
                  ? "bg-[#D99B38] text-[#120D08]"
                  : "text-[#CBB897] hover:text-slate-100"
              }`}
            >
              <Layers size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Multi-supplier</span>
            </button>
          </div>
        </div>

        {mode === "single" ? (
          <form
            className="flex flex-wrap items-center gap-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              void executeSingle(singleTarget, scenarioId);
            }}
          >
            <label htmlFor="sim-single-target" className="sr-only">
              Select target supplier
            </label>
            <select
              id="sim-single-target"
              value={singleTarget}
              onChange={(e) => setSingleTarget(e.target.value)}
              className="h-9 w-full rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 sm:w-auto sm:min-w-64"
            >
              {companies.length === 0 ? (
                <option value="nvda">Nvidia (nvda)</option>
              ) : (
                companies.map((c) => (
                  <option key={c.company_id} value={c.company_id}>
                    {c.company_name} ({c.company_id}) — Out: {c.out_degree}
                  </option>
                ))
              )}
            </select>

            <label htmlFor="sim-scen-id" className="sr-only">
              Optional scenario identifier
            </label>
            <input
              id="sim-scen-id"
              placeholder="Scenario ID (optional)"
              value={scenarioId}
              onChange={(e) => setScenarioId(e.target.value)}
              className="h-9 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 placeholder:text-slate-400"
            />

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#D99B38] px-4 text-xs font-medium text-slate-950 transition-colors hover:bg-[#F5B841] disabled:opacity-50"
            >
              <Play size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>{loading ? "Simulating" : "Execute single BFS"}</span>
            </button>
          </form>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <label htmlFor="sim-multi-add" className="sr-only">
                Add supplier to simultaneous disruption set
              </label>
              <select
                id="sim-multi-add"
                value={addCandidate}
                onChange={(e) => setAddCandidate(e.target.value)}
                className="h-9 w-full rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 sm:w-auto sm:min-w-64"
              >
                {companies.map((c) => (
                  <option key={c.company_id} value={c.company_id}>
                    {c.company_name} ({c.company_id}) — Out: {c.out_degree}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  if (!multiTargets.includes(addCandidate)) {
                    setMultiTargets((prev) => [...prev, addCandidate]);
                  }
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-seam-strong bg-basalt px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25"
              >
                <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Add target</span>
              </button>

              <input
                aria-label="Multi-scenario identifier"
                placeholder="Scenario ID (optional)"
                value={scenarioId}
                onChange={(e) => setScenarioId(e.target.value)}
                className="h-9 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 placeholder:text-slate-400"
              />

              <button
                type="button"
                disabled={loading || multiTargets.length === 0}
                onClick={() => void executeMulti(multiTargets, scenarioId)}
                className="ml-auto inline-flex h-9 items-center gap-2 rounded-lg bg-rose-500 px-4 text-xs font-medium text-white transition-colors hover:bg-rose-400 disabled:opacity-50"
              >
                <Play size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>{loading ? "Simulating" : "Run simultaneous removal"}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400">
                Active disruption set ({multiTargets.length})
              </span>
              {multiTargets.map((tid) => (
                <span
                  key={tid}
                  className="inline-flex items-center gap-2 rounded-md border border-rose-500/30 bg-rose-500/12 px-2.5 py-1 text-xs font-medium text-rose-200"
                >
                  <span>
                    {companyNameMap.get(tid) ?? tid} ({tid})
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${tid}`}
                    onClick={() => setMultiTargets((prev) => prev.filter((item) => item !== tid))}
                    className="rounded p-0.5 hover:bg-rose-500/25"
                  >
                    <Trash2 size={12} strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>

            {recommended.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 border-t border-seam pt-3">
                <span className="text-xs text-slate-400">Phase 5 presets</span>
                {recommended.slice(0, 5).map((rec) => {
                  const tids = rec.target_supplier_ids
                    .split(";")
                    .map((s) => s.trim())
                    .filter(Boolean);
    return (
                    <button
                      key={rec.scenario_id}
                      type="button"
                      onClick={() => {
                        setMultiTargets(tids);
                        setScenarioId(rec.scenario_id);
                        void executeMulti(tids, rec.scenario_id);
                      }}
                      className="rounded-md border border-seam-strong bg-basalt px-2.5 py-1 text-xs text-[#CBB897] transition-colors hover:border-white/25 hover:text-slate-100"
                    >
                      {rec.target_supplier_names}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        )}
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs text-rose-200"
        >
          {error}
        </div>
      ) : null}

      {singleResult ? (
        <section aria-label="Single Disruption Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricReadout
            label="Disrupted supplier"
            value={singleResult.target_company_name}
            hint={`${singleResult.target_company_id} · Isolated removal ${singleResult.scenario_graph_removed_target ? "Yes" : "No"}`}
            tone="crimson"
          />
          <MetricReadout
            label="Downstream exposed firms"
            value={singleResult.total_downstream_reachable}
            hint={`Direct Tier 1 ${singleResult.total_direct_customers} · Indirect Tier 2+ ${singleResult.total_indirect_companies}`}
          />
          <MetricReadout
            label="Max cascade depth"
            value={`Tier ${singleResult.maximum_cascade_depth}`}
            hint={`${singleResult.percentage_of_network_exposed}% of ${singleResult.master_graph_nodes_after}-firm network`}
          />
          <MetricReadout
            label="Structural resilience"
            value={`${singleResult.structural_resilience_percentage}%`}
            hint={`${singleResult.companies_with_unaffected_suppliers} buffered · ${singleResult.companies_without_unaffected_suppliers} unbuffered`}
            tone="emerald"
          />
        </section>
      ) : null}

      {multiResult ? (
        <section aria-label="Multi-Disruption Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricReadout
            label="Unique combined exposed"
            value={multiResult.total_unique_exposed}
            hint={`Direct ${multiResult.total_direct_customers} · Indirect ${multiResult.total_indirect_companies} (${multiResult.percentage_of_network_exposed}%)`}
            tone="crimson"
          />
          <MetricReadout
            label="Overlapping exposure"
            value={`${multiResult.overlapping_exposed_companies_count} (${multiResult.overlap_percentage_of_exposed}%)`}
            hint={`Individual sum ${multiResult.sum_of_individual_exposures} · ${multiResult.double_counting_avoided} double-counts avoided`}
          />
          <MetricReadout
            label="Max minimum depth"
            value={`Tier ${multiResult.maximum_cascade_depth}`}
            hint={`Master invariant ${multiResult.master_graph_nodes_after} nodes · ${multiResult.master_graph_edges_after} edges`}
          />
          <MetricReadout
            label="Structural resilience"
            value={`${multiResult.structural_resilience_percentage}%`}
            hint={`${multiResult.companies_with_unaffected_suppliers} buffered · ${multiResult.companies_without_unaffected_suppliers} unbuffered`}
            tone="emerald"
          />
        </section>
      ) : null}

      {(singleResult || multiResult) ? (
        <>
          <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
            <section
              aria-label="Cascade Propagation Graph Overlay"
              className="flex flex-col gap-3 rounded-lg border border-seam bg-carbon p-5"
            >
              <div>
                <h3 className="font-display text-sm font-medium text-slate-100">
                  Cascade propagation topology
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Crimson target(s), amber Tier 1 direct, teal Tier 2+ indirect
                </p>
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
                height={420}
              />
            </section>

            <HorizontalBarChart
              title="Cascade tier & redundancy breakdown"
              subtitle="Primary bar = total exposed; slate bar = zero unaffected recorded suppliers"
              items={activeTierItems}
              secondaryLabel="No unaffected supplier"
            />
          </div>

          <section
            aria-label="Exposed Downstream Companies"
            className="flex flex-col gap-3 rounded-lg border border-seam bg-carbon p-5"
          >
            <div>
              <h3 className="font-display text-sm font-medium text-slate-100">
                Exposed downstream companies
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Select any company to inspect recorded upstream suppliers and cascade path
              </p>
            </div>

            <div className="overflow-x-auto rounded-lg border border-seam">
              {singleResult ? (
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-seam bg-basalt text-xs text-slate-400">
                      <th className="px-3 py-2.5 font-medium">Company</th>
                      <th className="px-3 py-2.5 font-medium">Depth</th>
                      <th className="px-3 py-2.5 font-medium">Immediate cascade supplier</th>
                      <th className="px-3 py-2.5 font-medium">Recorded / Unaffected</th>
                      <th className="px-3 py-2.5 font-medium">Resilience classification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-seam/60">
                    {pagedSingleExposed.map((row) => (
                      <tr key={row.company_id} className="hover:bg-white/[0.02]">
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => onInspectCompany(row.company_id)}
                            className="font-medium text-slate-100 underline decoration-white/20 underline-offset-4 transition-colors hover:text-[#F5B841] hover:decoration-[#D99B38]"
                          >
                            {row.company_name}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-[#CBB897]">
                          Tier {row.cascade_depth}
                        </td>
                        <td className="px-3 py-2.5 text-[#CBB897]">
                          {row.immediate_supplier_in_cascade}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-slate-200">
                          {row.total_recorded_suppliers} / {row.unaffected_suppliers_count}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge label={row.resilience_classification} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : multiResult ? (
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-seam bg-basalt text-xs text-slate-400">
                      <th className="px-3 py-2.5 font-medium">Company</th>
                      <th className="px-3 py-2.5 font-medium">Min depth</th>
                      <th className="px-3 py-2.5 font-medium">Disrupting sources</th>
                      <th className="px-3 py-2.5 font-medium">Closest source</th>
                      <th className="px-3 py-2.5 font-medium">Recorded / Unaffected</th>
                      <th className="px-3 py-2.5 font-medium">Resilience classification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-seam/60">
                    {pagedMultiExposed.map((row) => (
                      <tr key={row.company_id} className="hover:bg-white/[0.02]">
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => onInspectCompany(row.company_id)}
                            className="font-medium text-slate-100 underline decoration-white/20 underline-offset-4 transition-colors hover:text-[#F5B841] hover:decoration-[#D99B38]"
                          >
                            {row.company_name}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-[#CBB897]">
                          Tier {row.min_cascade_depth}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="font-mono text-slate-200">{row.disrupting_sources_count}</span>
                          <span className="ml-2 text-slate-400">{row.disrupting_sources_list}</span>
                        </td>
                        <td className="px-3 py-2.5 text-[#CBB897]">{row.closest_disrupted_supplier}</td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-slate-200">
                          {row.total_recorded_suppliers} / {row.unaffected_suppliers_count}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge label={row.resilience_classification} />
                        </td>
                      </tr>
                    ))}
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
            />
          </section>
        </>
      ) : null}
    </div>
  );
}
