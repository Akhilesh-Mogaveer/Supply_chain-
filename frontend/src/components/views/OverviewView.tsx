import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  GitBranch,
  Layers,
  Network,
  ShieldAlert,
  Zap,
} from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  ConsoleTab,
  CriticalityItem,
  NetworkSummaryData,
  RecommendedScenarioItem,
  VulnerabilityItem,
} from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { ScatterRiskChart } from "../charts/ScatterRiskChart";
import { MetricReadout } from "../common/KpiCard";
import { ScientificDisclaimer } from "../common/ScientificDisclaimer";
import { StatusBadge } from "../common/StatusBadge";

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
  const [summary, setSummary] = useState<NetworkSummaryData | null>(null);
  const [topCrit, setTopCrit] = useState<CriticalityItem[]>([]);
  const [topVuln, setTopVuln] = useState<VulnerabilityItem[]>([]);
  const [allCrit, setAllCrit] = useState<CriticalityItem[]>([]);
  const [allVuln, setAllVuln] = useState<VulnerabilityItem[]>([]);
  const [recommended, setRecommended] = useState<RecommendedScenarioItem[]>([]);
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

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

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

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-28 animate-pulse rounded-xl border border-seam bg-carbon" />
          ))}
        </div>
        <div className="h-60 animate-pulse rounded-xl border border-seam bg-carbon" />
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-4 rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs text-rose-200"
      >
        <div>
          <strong>Backend connection error:</strong> {error}
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-md border border-seam-strong bg-basalt px-3 py-1.5 font-semibold text-slate-100"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <ScientificDisclaimer />

      <section aria-label="Master Network KPIs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricReadout
          label="Recorded Companies"
          value={summary?.total_nodes ?? "—"}
          hint={`${summary?.number_of_source_nodes ?? 0} sources • ${summary?.number_of_sink_nodes ?? 0} sinks • ${summary?.number_of_isolated_companies ?? 0} isolated`}
          icon={<Network size={18} />}
          tone="teal"
        />
        <MetricReadout
          label="Directed Supply Links"
          value={summary?.total_edges ?? "—"}
          hint={`Density ${(summary?.network_density ?? 0).toFixed(4)} • Avg degree ${(summary?.average_out_degree ?? 0).toFixed(2)}`}
          icon={<GitBranch size={18} />}
          tone="emerald"
        />
        <MetricReadout
          label="Component Structure"
          value={`${summary?.number_of_weakly_connected_components ?? "—"} WCC`}
          hint={`Largest WCC: ${summary?.size_of_largest_weakly_connected_component ?? 0} firms • ${summary?.is_dag ? "Strict DAG" : "Cyclic"}`}
          icon={<Layers size={18} />}
          tone="amber"
        />
        <MetricReadout
          label="Critical Suppliers (>=60)"
          value={allCrit.filter((c) => c.supplier_criticality_score >= 60).length}
          hint={`Lead: ${topCrit[0]?.company_name ?? "—"} (${topCrit[0]?.supplier_criticality_score.toFixed(1) ?? "0"})`}
          icon={<ShieldAlert size={18} />}
          tone="crimson"
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <HorizontalBarChart
          title="Top 10 Critical Suppliers (Structural Index)"
          subtitle="Weighted downstream reach, unbuffered exposure, reverse PageRank, betweenness, and depth."
          items={topCrit.map((c) => ({
            id: c.company_id,
            label: `${c.criticality_rank}. ${c.company_name}`,
            subLabel: `${c.downstream_reachable_count} reachable • ${c.non_resilient_downstream_count} without unaffected supplier`,
            value: c.supplier_criticality_score,
            category: c.criticality_category,
            color: categoryColor(c.criticality_category),
          }))}
          maxValue={100}
          onSelect={(item) => onInspectCompany(item.id)}
        />

        <ScatterRiskChart
          title="Criticality vs. Structural Vulnerability Landscape"
          subtitle="All 250 companies plotted by systemic downstream impact (X) vs. upstream concentration (Y)."
          xLabel="Supplier Criticality Score [0–100]"
          yLabel="Structural Vulnerability Score [0–100]"
          points={scatterPoints}
          onSelect={(pt) => onInspectCompany(pt.id)}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <section
          aria-label="Phase 5 Recommended Compound Scenarios"
          className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Curated Multi-Disruption Scenarios
              </h3>
              <p className="mt-0.5 text-xs text-[#8B9BB4]">
                Deduplicated high-impact combinations evaluated via union reachability.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab("scenarios")}
                className="rounded-md border border-seam-strong bg-basalt px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-teal-400/50"
              >
                Scenario Matrix
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab("simulator")}
                className="inline-flex items-center gap-1.5 rounded-md border border-seam-strong bg-graphite px-3 py-1.5 text-xs font-semibold text-teal-300 hover:border-teal-400/50"
              >
                <Zap size={13} aria-hidden="true" />
                <span>Workbench</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-seam">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-seam bg-basalt text-[11px] uppercase tracking-wider text-[#8B9BB4]">
                  <th className="px-3 py-2">Strategy</th>
                  <th className="px-3 py-2">Targets</th>
                  <th className="px-3 py-2">Unique</th>
                  <th className="px-3 py-2">Overlap</th>
                  <th className="px-3 py-2">Resilience</th>
                  <th className="px-3 py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-seam/60">
                {recommended.map((rec) => {
                  const targetIds = rec.target_supplier_ids
                    .split(";")
                    .map((s) => s.trim())
                    .filter(Boolean);
                  return (
                    <tr key={rec.scenario_id} className="hover:bg-teal-400/[0.04]">
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-100">{rec.selection_strategy}</div>
                        <div className="text-[11px] text-[#8B9BB4]">{rec.recommendation_reason}</div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-200">{rec.target_supplier_names}</td>
                      <td className="px-3 py-2.5 font-mono font-semibold tabular-nums text-teal-300">
                        {rec.total_unique_exposed}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-indigo-300">
                        {rec.overlapping_exposed_count}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-slate-200">
                        {rec.structural_resilience_pct.toFixed(1)}%
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => onRunRecommendedScenario(targetIds, rec.scenario_id)}
                          className="rounded-md bg-teal-400 px-2.5 py-1 text-xs font-semibold text-abyss hover:bg-teal-300"
                        >
                          Run
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section
          aria-label="Most Structurally Vulnerable Companies"
          className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Most Structurally Vulnerable
              </h3>
              <p className="mt-0.5 text-xs text-[#8B9BB4]">
                Repeated unbuffered exposure paired with single-supplier concentration.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("risk")}
              className="inline-flex items-center gap-1.5 rounded-md border border-seam-strong bg-basalt px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-teal-400/50"
            >
              <Activity size={13} aria-hidden="true" />
              <span>Risk Center</span>
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {topVuln.slice(0, 7).map((v) => (
              <button
                key={v.company_id}
                type="button"
                onClick={() => onInspectCompany(v.company_id)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-seam bg-basalt px-3 py-2 text-left transition-colors hover:border-teal-400/40"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-slate-100">
                    #{v.vulnerability_rank} {v.company_name}
                  </div>
                  <div className="text-[11px] text-[#8B9BB4]">
                    Suppliers: {v.in_degree} • Unbuffered exposures: {v.unbuffered_exposure_count}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono text-xs font-bold tabular-nums text-slate-100">
                    {v.structural_vulnerability_score.toFixed(2)}
                  </span>
                  <StatusBadge label={v.vulnerability_category} showIcon={false} />
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
