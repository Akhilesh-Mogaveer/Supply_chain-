import { useEffect, useState } from "react";
import { Zap } from "lucide-react";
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
          label="Curated scenarios"
          value={recommended.length}
          hint="Deduplicated multi-supplier benchmarks"
        />
        <MetricReadout
          label="Compared scenarios"
          value={comparison.length}
          hint={`Filter ${typeFilter === "all" ? "Single and multi" : typeFilter}`}
        />
        <MetricReadout
          label="Peak unique exposure"
          value={maxExposure}
          hint="Downstream firms in widest scenario"
          tone="crimson"
        />
        <MetricReadout
          label="Peak multi-source overlap"
          value={maxOverlap}
          hint="Companies reached simultaneously by >=2 targets"
        />
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          {error}
        </div>
      ) : loading ? (
        <div className="h-60 animate-pulse rounded-xl border border-seam bg-carbon" />
      ) : (
        <>
          <section className="rounded-xl border border-seam bg-carbon px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-medium text-slate-100">
                  Scenario comparison filter
                </h3>
                <p className="mt-1 text-xs text-[#7C8CA4]">
                  Switch between single-supplier baselines and multi-supplier disruption strategies
                </p>
              </div>
              <div className="flex gap-1.5 rounded-lg border border-seam bg-basalt p-1" role="group" aria-label="Scenario type filter">
                {(["all", "single", "multi"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={typeFilter === t}
                    onClick={() => setTypeFilter(t)}
                    className={`h-8 rounded-md px-3 text-xs font-medium capitalize transition-colors ${
                      typeFilter === t
                        ? "bg-teal-400 text-abyss"
                        : "text-[#A8B5C8] hover:text-slate-100"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <HorizontalBarChart
            title="Unique combined exposure vs. overlapping exposure"
            subtitle="Primary bar = unique exposed firms; iris bar = firms hit simultaneously by multiple disrupted targets"
            items={comparison.map((s) => ({
              id: s.scenario_id,
              label: `${s.target_supplier_names} (${s.scenario_type})`,
              subLabel: `Sum of singles ${s.sum_of_individual_exposures} · Double-counting avoided ${s.double_counting_avoided}`,
              value: s.unique_exposed_companies,
              secondaryValue: s.overlapping_exposed_companies,
              color: s.scenario_type === "multi" ? "#E5A03D" : "#2DD4BF",
            }))}
            secondaryLabel="Overlapping exposed"
          />

          <section className="rounded-xl border border-seam bg-carbon p-5">
            <div className="mb-3">
              <h3 className="font-display text-sm font-medium text-slate-100">
                Recommended compound scenarios
              </h3>
              <p className="mt-1 text-xs text-[#7C8CA4]">
                Launch any curated scenario directly in the Disruption Simulation Workbench
              </p>
            </div>
            <div className="overflow-x-auto rounded-lg border border-seam">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-seam bg-basalt text-xs text-[#7C8CA4]">
                    <th className="px-3 py-2.5 font-medium">Rank</th>
                    <th className="px-3 py-2.5 font-medium">Strategy</th>
                    <th className="px-3 py-2.5 font-medium">Target suppliers</th>
                    <th className="px-3 py-2.5 font-medium">Unique exposed</th>
                    <th className="px-3 py-2.5 font-medium">Overlap</th>
                    <th className="px-3 py-2.5 font-medium">Max depth</th>
                    <th className="px-3 py-2.5 font-medium">Resilience</th>
                    <th className="px-3 py-2.5 font-medium">Workbench</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-seam/60">
                  {recommended.map((rec) => {
                    const tids = rec.target_supplier_ids
                      .split(";")
                      .map((s) => s.trim())
                      .filter(Boolean);
                    return (
                      <tr key={rec.scenario_id} className="hover:bg-white/[0.02]">
                        <td className="px-3 py-2.5 font-mono tabular-nums text-[#7C8CA4]">
                          #{rec.recommendation_rank}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-100">{rec.selection_strategy}</div>
                          <div className="text-xs text-[#7C8CA4]">{rec.recommendation_reason}</div>
                        </td>
                        <td className="px-3 py-2.5 text-[#A8B5C8]">{rec.target_supplier_names}</td>
                        <td className="px-3 py-2.5 font-mono font-medium tabular-nums text-slate-100">
                          {rec.total_unique_exposed}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-[#A8B5C8]">
                          {rec.overlapping_exposed_count}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-[#A8B5C8]">
                          Tier {rec.maximum_cascade_depth}
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-[#A8B5C8]">
                          {rec.structural_resilience_pct.toFixed(2)}%
                        </td>
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => onRunRecommendedScenario(tids, rec.scenario_id)}
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-teal-400 px-2.5 text-xs font-medium text-abyss transition-colors hover:bg-teal-300"
                          >
                            <Zap size={12} strokeWidth={1.5} aria-hidden="true" />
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

          <section className="rounded-xl border border-seam bg-carbon p-5">
            <div className="mb-3">
              <h3 className="font-display text-sm font-medium text-slate-100">
                Full Scenario Comparison Ledger
              </h3>
            </div>
            <div className="overflow-x-auto rounded-lg border border-seam">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-seam bg-basalt text-xs text-[#7C8CA4]">
                    <th className="px-3 py-2.5 font-medium">Scenario ID</th>
                    <th className="px-3 py-2.5 font-medium">Type</th>
                    <th className="px-3 py-2.5 font-medium">Targets</th>
                    <th className="px-3 py-2.5 font-medium">Unique</th>
                    <th className="px-3 py-2.5 font-medium">Individual sum</th>
                    <th className="px-3 py-2.5 font-medium">Avoided double-count</th>
                    <th className="px-3 py-2.5 font-medium">Network share</th>
                    <th className="px-3 py-2.5 font-medium">Resilience</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-seam/60">
                  {comparison.map((s) => (
                    <tr key={s.scenario_id} className="hover:bg-white/[0.02]">
                      <td className="px-3 py-2.5 font-mono text-[#7C8CA4]">{s.scenario_id}</td>
                      <td className="px-3 py-2.5">
                        <StatusBadge label={s.scenario_type} showIcon={false} />
                      </td>
                      <td className="px-3 py-2.5 text-[#A8B5C8]">{s.target_supplier_names}</td>
                      <td className="px-3 py-2.5 font-mono font-medium tabular-nums text-slate-100">
                        {s.unique_exposed_companies}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums">{s.sum_of_individual_exposures}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-[#A8B5C8]">
                        {s.double_counting_avoided}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums">{s.network_exposure_pct.toFixed(2)}%</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums">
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
