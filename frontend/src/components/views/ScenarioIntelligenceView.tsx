import { useEffect, useState } from "react";
import { sccsApi } from "../../api/client";
import type {
  RecommendedScenarioItem,
  ScenarioRiskComparisonItem,
} from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { MetricReadout } from "../common/KpiCard";
import { ScientificDisclaimer } from "../common/ScientificDisclaimer";

interface ScenarioIntelligenceViewProps {
  onRunRecommendedScenario: (targetIds: string[], scenarioId: string) => void;
}

export function ScenarioIntelligenceView({
  onRunRecommendedScenario,
}: ScenarioIntelligenceViewProps) {
  const [recommended, setRecommended] = useState<RecommendedScenarioItem[]>([]);
  const [comparison, setComparison] = useState<ScenarioRiskComparisonItem[]>([]);
  const [typeFilter, setTypeFilter] = useState<"all" | "multi">("all");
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

  const handleSelectScenario = (scenarioId: string) => {
    const matched = comparison.find((item) => item.scenario_id === scenarioId);
    if (!matched) return;
    const targetIds = matched.target_supplier_ids
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    if (targetIds.length > 0) {
      onRunRecommendedScenario(targetIds, matched.scenario_id);
    }
  };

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
          hint={typeFilter === "all" ? "All scenarios" : "Multi-supplier scenarios"}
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
          className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          {error}
        </div>
      ) : loading ? (
        <div className="h-60 animate-pulse rounded-lg border border-seam bg-carbon" />
      ) : (
        <>
          <section className="rounded-lg border border-seam bg-carbon px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-medium text-slate-100">
                  Scenario comparison filter
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  View all compared scenarios or focus on multi-supplier disruption combinations
                </p>
              </div>
              <div
                className="flex gap-1.5 rounded-lg border border-seam bg-basalt p-1"
                role="group"
                aria-label="Scenario type filter"
              >
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "multi", label: "Multi" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={typeFilter === t.id}
                    onClick={() => setTypeFilter(t.id)}
                    className={`h-8 rounded-md px-3 text-xs font-medium transition-colors ${
                      typeFilter === t.id
                        ? "bg-[#D99B38] text-[#120D08]"
                        : "text-[#CBB897] hover:text-slate-100"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <HorizontalBarChart
            title="Unique combined exposure vs. overlapping exposure"
            subtitle="Primary bar = unique exposed firms; slate bar = multi-target overlap · Select any scenario to open Simulation Workbench"
            items={comparison.map((s) => ({
              id: s.scenario_id,
              label: `${s.target_supplier_names} (${s.scenario_type})`,
              subLabel: `Individual sum ${s.sum_of_individual_exposures} · Double-counting avoided ${s.double_counting_avoided} · Resilience ${s.structural_resilience_pct.toFixed(1)}%`,
              value: s.unique_exposed_companies,
              secondaryValue: s.overlapping_exposed_companies,
              category: `${s.network_exposure_pct.toFixed(1)}% net`,
              color: s.scenario_type === "multi" ? "#F59E0B" : "#38BDF8",
            }))}
            secondaryLabel="Overlapping exposed"
            onSelect={(item) => handleSelectScenario(item.id)}
          />
        </>
      )}
    </div>
  );
}
