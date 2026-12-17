import { useEffect, useMemo, useState } from "react";
import { Layers, Play, Plus, ShieldAlert, Trash2, Zap } from "lucide-react";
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
        color: Number(tier) === 1 ? "#F59E0B" : "#2DD4BF",
      };
    });
  }, [singleResult, multiResult]);

  return (
    <div className="flex flex-col gap-5">
      <ScientificDisclaimer note="Simulations clone the read-only master graph (250 nodes, 445 edges), remove selected supplier(s), trace BFS cascade tiers, and evaluate unaffected recorded suppliers outside the full affected set." />

      <section
        aria-label="Disruption Simulation Controls"
        className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Disruption Simulation Workbench
            </h3>
            <p className="mt-0.5 text-xs text-[#8B9BB4]">
              Configure single-supplier BFS or simultaneous multi-supplier disruption experiments.
            </p>
          </div>
          <div className="flex gap-2" role="group" aria-label="Simulation mode selector">
            <button
              type="button"
              aria-pressed={mode === "single"}
              onClick={() => setMode("single")}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold ${
                mode === "single"
                  ? "border-teal-400/50 bg-teal-400 text-abyss"
                  : "border-seam-strong bg-basalt text-slate-200 hover:border-teal-400/40"
              }`}
            >
              <Zap size={13} aria-hidden="true" />
              <span>Single Supplier</span>
            </button>
            <button
              type="button"
              aria-pressed={mode === "multiple"}
              onClick={() => setMode("multiple")}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold ${
                mode === "multiple"
                  ? "border-teal-400/50 bg-teal-400 text-abyss"
                  : "border-seam-strong bg-basalt text-slate-200 hover:border-teal-400/40"
              }`}
            >
              <Layers size={13} aria-hidden="true" />
              <span>Multi-Supplier</span>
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
              className="min-h-9 min-w-64 rounded-md border border-seam-strong bg-basalt px-3 text-xs text-slate-100"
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
              placeholder="Optional scenario ID..."
              value={scenarioId}
              onChange={(e) => setScenarioId(e.target.value)}
              className="min-h-9 rounded-md border border-seam-strong bg-basalt px-3 text-xs text-slate-100 placeholder:text-[#8B9BB4]"
            />

            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-9 items-center gap-2 rounded-md bg-teal-400 px-4 py-1.5 text-xs font-semibold text-abyss hover:bg-teal-300 disabled:opacity-50"
            >
              <Play size={13} aria-hidden="true" />
              <span>{loading ? "Simulating..." : "Execute Single BFS"}</span>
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
                className="min-h-9 min-w-64 rounded-md border border-seam-strong bg-basalt px-3 text-xs text-slate-100"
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
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-seam-strong bg-basalt px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-teal-400/50"
              >
                <Plus size={13} aria-hidden="true" />
                <span>Add Target</span>
              </button>

              <input
                aria-label="Multi-scenario identifier"
                placeholder="Optional scenario ID..."
                value={scenarioId}
                onChange={(e) => setScenarioId(e.target.value)}
                className="min-h-9 rounded-md border border-seam-strong bg-basalt px-3 text-xs text-slate-100 placeholder:text-[#8B9BB4]"
              />

              <button
                type="button"
                disabled={loading || multiTargets.length === 0}
                onClick={() => void executeMulti(multiTargets, scenarioId)}
                className="ml-auto inline-flex min-h-9 items-center gap-2 rounded-md bg-rose-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
              >
                <Play size={13} aria-hidden="true" />
                <span>{loading ? "Simulating..." : "Run Simultaneous Removal"}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#8B9BB4]">
                Active Disruption Set ({multiTargets.length}):
              </span>
              {multiTargets.map((tid) => (
                <span
                  key={tid}
                  className="inline-flex items-center gap-2 rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-xs font-medium text-rose-200"
                >
                  <span>
                    {companyNameMap.get(tid) ?? tid} ({tid})
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${tid}`}
                    onClick={() => setMultiTargets((prev) => prev.filter((item) => item !== tid))}
                    className="rounded p-0.5 hover:bg-rose-500/30"
                  >
                    <Trash2 size={12} aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>

            {recommended.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 border-t border-seam pt-3">
                <span className="text-xs text-[#8B9BB4]">Phase 5 Presets:</span>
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
                      className="rounded-md border border-seam-strong bg-basalt px-2.5 py-1 text-xs text-slate-200 hover:border-teal-400/50 hover:text-teal-200"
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
          className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs text-rose-200"
        >
          {error}
        </div>
      ) : null}

      {singleResult ? (
        <section aria-label="Single Disruption Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricReadout
            label="Disrupted Supplier"
            value={singleResult.target_company_name}
            hint={`${singleResult.target_company_id} • Isolated removal: ${singleResult.scenario_graph_removed_target ? "Yes" : "No"}`}
            icon={<ShieldAlert size={16} />}
            tone="crimson"
          />
          <MetricReadout
            label="Downstream Exposed Firms"
            value={singleResult.total_downstream_reachable}
            hint={`Direct Tier 1: ${singleResult.total_direct_customers} • Indirect Tier 2+: ${singleResult.total_indirect_companies}`}
            tone="amber"
          />
          <MetricReadout
            label="Max Cascade Depth"
            value={`Tier ${singleResult.maximum_cascade_depth}`}
            hint={`${singleResult.percentage_of_network_exposed}% of ${singleResult.master_graph_nodes_after}-company network`}
            tone="teal"
          />
          <MetricReadout
            label="Structural Resilience"
            value={`${singleResult.structural_resilience_percentage}%`}
            hint={`${singleResult.companies_with_unaffected_suppliers} buffered / ${singleResult.companies_without_unaffected_suppliers} without unaffected supplier`}
            tone="emerald"
          />
        </section>
      ) : null}

      {multiResult ? (
        <section aria-label="Multi-Disruption Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricReadout
            label="Unique Combined Exposed"
            value={multiResult.total_unique_exposed}
            hint={`Direct: ${multiResult.total_direct_customers} • Indirect: ${multiResult.total_indirect_companies} (${multiResult.percentage_of_network_exposed}% network)`}
            icon={<ShieldAlert size={16} />}
            tone="crimson"
          />
          <MetricReadout
            label="Overlapping Exposure"
            value={`${multiResult.overlapping_exposed_companies_count} (${multiResult.overlap_percentage_of_exposed}%)`}
            hint={`Individual sum ${multiResult.sum_of_individual_exposures} -> ${multiResult.double_counting_avoided} double-counts avoided`}
            tone="iris"
          />
          <MetricReadout
            label="Max Minimum Depth"
            value={`Tier ${multiResult.maximum_cascade_depth}`}
            hint={`Master invariant: ${multiResult.master_graph_nodes_after} nodes / ${multiResult.master_graph_edges_after} edges`}
            tone="teal"
          />
          <MetricReadout
            label="Structural Resilience"
            value={`${multiResult.structural_resilience_percentage}%`}
            hint={`${multiResult.companies_with_unaffected_suppliers} buffered / ${multiResult.companies_without_unaffected_suppliers} unbuffered`}
            tone="emerald"
          />
        </section>
      ) : null}

      {(singleResult || multiResult) ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <section
              aria-label="Cascade Propagation Graph Overlay"
              className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-4"
            >
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Cascade Propagation Topology
                </h3>
                <p className="mt-0.5 text-xs text-[#8B9BB4]">
                  Crimson = disrupted target(s), Amber = Tier 1 direct, Teal = Tier 2+ indirect.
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
              title="Cascade Tier & Redundancy Breakdown"
              subtitle="Primary bar = total exposed companies; iris bar = lacking unaffected recorded suppliers."
              items={activeTierItems}
              secondaryLabel="No Unaffected Supplier"
            />
          </div>

          <section
            aria-label="Exposed Downstream Companies"
            className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-4"
          >
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Exposed Downstream Companies
              </h3>
              <p className="mt-0.5 text-xs text-[#8B9BB4]">
                Click any firm to open full supplier/customer trace inside the Company Inspector.
              </p>
            </div>

            <div className="overflow-x-auto rounded-lg border border-seam">
              {singleResult ? (
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-seam bg-basalt text-[11px] uppercase tracking-wider text-[#8B9BB4]">
                      <th className="px-3 py-2">Company</th>
                      <th className="px-3 py-2">Depth</th>
                      <th className="px-3 py-2">Immediate Cascade Supplier</th>
                      <th className="px-3 py-2">Recorded / Unaffected</th>
                      <th className="px-3 py-2">Resilience Classification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-seam/60">
                    {[
                      ...singleResult.directly_exposed_companies,
                      ...singleResult.indirectly_exposed_companies,
                    ].map((row) => (
                      <tr key={row.company_id} className="hover:bg-teal-400/[0.04]">
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => onInspectCompany(row.company_id)}
                            className="rounded border border-seam-strong bg-basalt px-2 py-0.5 font-semibold text-slate-100 hover:border-teal-400/50"
                          >
                            {row.company_name}
                          </button>
                        </td>
                        <td className="px-3 py-2 font-mono text-amber-300">
                          Tier {row.cascade_depth}
                        </td>
                        <td className="px-3 py-2 text-slate-300">
                          {row.immediate_supplier_in_cascade}
                        </td>
                        <td className="px-3 py-2 font-mono tabular-nums text-slate-200">
                          {row.total_recorded_suppliers} / {row.unaffected_suppliers_count}
                        </td>
                        <td className="px-3 py-2">
                          <StatusBadge label={row.resilience_classification} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : multiResult ? (
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-seam bg-basalt text-[11px] uppercase tracking-wider text-[#8B9BB4]">
                      <th className="px-3 py-2">Company</th>
                      <th className="px-3 py-2">Min Depth</th>
                      <th className="px-3 py-2">Disrupting Sources</th>
                      <th className="px-3 py-2">Closest Source</th>
                      <th className="px-3 py-2">Recorded / Unaffected</th>
                      <th className="px-3 py-2">Resilience Classification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-seam/60">
                    {[
                      ...multiResult.direct_exposed_companies,
                      ...multiResult.indirect_exposed_companies,
                    ].map((row) => (
                      <tr key={row.company_id} className="hover:bg-teal-400/[0.04]">
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => onInspectCompany(row.company_id)}
                            className="rounded border border-seam-strong bg-basalt px-2 py-0.5 font-semibold text-slate-100 hover:border-teal-400/50"
                          >
                            {row.company_name}
                          </button>
                        </td>
                        <td className="px-3 py-2 font-mono text-amber-300">
                          Tier {row.min_cascade_depth}
                        </td>
                        <td className="px-3 py-2">
                          <StatusBadge
                            label={`${row.disrupting_sources_count} source(s)`}
                            variant={row.is_overlapping_exposure ? "iris" : "teal"}
                            showIcon={false}
                          />{" "}
                          <span className="ml-1 text-[#8B9BB4]">{row.disrupting_sources_list}</span>
                        </td>
                        <td className="px-3 py-2 text-slate-300">{row.closest_disrupted_supplier}</td>
                        <td className="px-3 py-2 font-mono tabular-nums text-slate-200">
                          {row.total_recorded_suppliers} / {row.unaffected_suppliers_count}
                        </td>
                        <td className="px-3 py-2">
                          <StatusBadge label={row.resilience_classification} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
