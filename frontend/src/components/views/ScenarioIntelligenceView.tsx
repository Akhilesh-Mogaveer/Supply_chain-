import { useEffect, useState } from "react";
import { Layers, Zap } from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  RecommendedScenarioItem,
  ScenarioRiskComparisonItem,
} from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { MetricReadout } from "../common/KpiCard";
import { ScientificDisclaimer } from "../common/ScientificDisclaimer";
import { StatusBadge } from "../common/StatusBadge";

interface ScenarioIntelligenceViewProps {
  onRunRecommendedScenario: (targetIds: string[], scenarioId: string) => void;
}

export function ScenarioIntelligenceView({
  onRunRecommendedScenario,
}: ScenarioIntelligenceViewProps) {
  const [recommended, setRecommended] = useState<RecommendedScenarioItem[]>([]);
  const [comparison, setComparison] = useState<ScenarioRiskComparisonItem[]>([]);
  const [typeFilter, setTypeFilter] = useState<"all" | "single" | "multi">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    Promise.all([
      sccsApi.getRecommendedScenarios(controller.signal),
      sccsApi.compareScenarios(
        typeFilter === "all" ? {} : { scenario_type: typeFilter },
        controller.signal
      ),
    ])
      .then(([recRes, cmpRes]) => {
        if (!active) return;
        setRecommended(recRes.data ?? []);
        setComparison(cmpRes.data ?? []);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active || (err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load scenario intelligence.");
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [typeFilter]);

  const maxExposure = comparison.reduce(
    (max, item) => Math.max(max, item.unique_exposed_companies),
    0
  );
  const maxOverlap = comparison.reduce(
    (max, item) => Math.max(max, item.overlapping_exposed_companies),
    0
  );

  return (
    <div className="flex flex-col gap-5">
      <ScientificDisclaimer note="Combined scenario exposure uses union reachability excluding disrupted target nodes themselves, keeping unique exposed counts distinct from naive individual exposure sums." />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricReadout
          label="Curated Scenarios"
          value={recommended.length}
          hint="Deduplicated multi-supplier benchmarks"
          icon={<Layers size={16} />}
          tone="teal"
        />
        <MetricReadout
          label="Compared Scenarios"
          value={comparison.length}
          hint={`Filter: ${typeFilter === "all" ? "Single & Multi" : typeFilter}`}
          tone="amber"
        />
        <MetricReadout
          label="Peak Unique Exposure"
          value={maxExposure}
          hint="Downstream firms in widest scenario"
          tone="crimson"
        />
        <MetricReadout
          label="Peak Multi-Source Overlap"
          value={maxOverlap}
          hint="Companies hit simultaneously by >=2 targets"
          tone="iris"
        />
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs text-rose-200"
        >
          {error}
        </div>
      ) : loading ? (
        <div className="h-60 animate-pulse rounded-xl border border-seam bg-carbon" />
      ) : (
        <>
          <section className="rounded-xl border border-seam bg-carbon p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Scenario Comparison Filter
                </h3>
                <p className="mt-0.5 text-xs text-[#8B9BB4]">
                  Switch between single-supplier baselines and multi-supplier disruption strategies.
                </p>
              </div>
              <div className="flex gap-2" role="group" aria-label="Scenario type filter">
                {(["all", "single", "multi"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={typeFilter === t}
                    onClick={() => setTypeFilter(t)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-semibold capitalize ${
                      typeFilter === t
                        ? "border-teal-400/50 bg-teal-400 text-abyss"
                        : "border-seam-strong bg-basalt text-slate-200"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <HorizontalBarChart
            title="Unique Combined Exposure vs. Overlapping Exposure"
            subtitle="Primary bar = unique exposed firms; iris bar = firms hit simultaneously by multiple disrupted targets."
            items={comparison.map((s) => ({
              id: s.scenario_id,
              label: `${s.target_supplier_names} (${s.scenario_type})`,
              subLabel: `Sum of singles: ${s.sum_of_individual_exposures} • Double-counting avoided: ${s.double_counting_avoided}`,
              value: s.unique_exposed_companies,
              secondaryValue: s.overlapping_exposed_companies,
              color: s.scenario_type === "multi" ? "#F59E0B" : "#2DD4BF",
            }))}
            secondaryLabel="Overlapping Exposed"
          />

          <section className="rounded-xl border border-seam bg-carbon p-4">
            <div className="mb-3">
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Recommended Compound Scenarios &amp; Launchpad
              </h3>
              <p className="mt-0.5 text-xs text-[#8B9BB4]">
                Launch any curated scenario directly in the Disruption Simulation Workbench.
              </p>
            </div>
            <div className="overflow-x-auto rounded-lg border border-seam">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-seam bg-basalt text-[11px] uppercase tracking-wider text-[#8B9BB4]">
                    <th className="px-3 py-2">Rank</th>
                    <th className="px-3 py-2">Strategy</th>
                    <th className="px-3 py-2">Target Suppliers</th>
                    <th className="px-3 py-2">Unique Exposed</th>
                    <th className="px-3 py-2">Overlap</th>
                    <th className="px-3 py-2">Max Depth</th>
                    <th className="px-3 py-2">Resilience %</th>
                    <th className="px-3 py-2">Workbench</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-seam/60">
                  {recommended.map((rec) => {
                    const tids = rec.target_supplier_ids
                      .split(";")
                      .map((s) => s.trim())
                      .filter(Boolean);
                    return (
                      <tr key={rec.scenario_id} className="hover:bg-teal-400/[0.04]">
                        <td className="px-3 py-2 font-mono">#{rec.recommendation_rank}</td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-100">{rec.selection_strategy}</div>
                          <div className="text-[11px] text-[#8B9BB4]">{rec.recommendation_reason}</div>
                        </td>
                        <td className="px-3 py-2 text-slate-200">{rec.target_supplier_names}</td>
                        <td className="px-3 py-2 font-mono font-bold text-teal-300">
                          {rec.total_unique_exposed}
                        </td>
                        <td className="px-3 py-2 font-mono text-indigo-300">
                          {rec.overlapping_exposed_count}
                        </td>
                        <td className="px-3 py-2 font-mono">Tier {rec.maximum_cascade_depth}</td>
                        <td className="px-3 py-2 font-mono">
                          {rec.structural_resilience_pct.toFixed(2)}%
                        </td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => onRunRecommendedScenario(tids, rec.scenario_id)}
                            className="inline-flex items-center gap-1 rounded-md bg-teal-400 px-2.5 py-1 text-xs font-semibold text-abyss hover:bg-teal-300"
                          >
                            <Zap size={12} aria-hidden="true" />
                            <span>Simulate</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-xl border border-seam bg-carbon p-4">
            <div className="mb-3">
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Full Scenario Comparison Ledger
              </h3>
            </div>
            <div className="overflow-x-auto rounded-lg border border-seam">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-seam bg-basalt text-[11px] uppercase tracking-wider text-[#8B9BB4]">
                    <th className="px-3 py-2">Scenario ID</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Targets</th>
                    <th className="px-3 py-2">Unique</th>
                    <th className="px-3 py-2">Individual Sum</th>
                    <th className="px-3 py-2">Avoided Double-Count</th>
                    <th className="px-3 py-2">Network %</th>
                    <th className="px-3 py-2">Resilience %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-seam/60">
                  {comparison.map((s) => (
                    <tr key={s.scenario_id} className="hover:bg-teal-400/[0.04]">
                      <td className="px-3 py-2 font-mono text-teal-300">{s.scenario_id}</td>
                      <td className="px-3 py-2">
                        <StatusBadge label={s.scenario_type} showIcon={false} />
                      </td>
                      <td className="px-3 py-2 text-slate-200">{s.target_supplier_names}</td>
                      <td className="px-3 py-2 font-mono font-bold text-slate-100">
                        {s.unique_exposed_companies}
                      </td>
                      <td className="px-3 py-2 font-mono">{s.sum_of_individual_exposures}</td>
                      <td className="px-3 py-2 font-mono text-indigo-300">
                        {s.double_counting_avoided}
                      </td>
                      <td className="px-3 py-2 font-mono">{s.network_exposure_pct.toFixed(2)}%</td>
                      <td className="px-3 py-2 font-mono">
                        {s.structural_resilience_pct.toFixed(2)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
