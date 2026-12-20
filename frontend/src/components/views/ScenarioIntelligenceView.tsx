import { useEffect, useState } from "react";
import { AlertTriangle, BarChart3, ClipboardCheck, Filter, GitFork, Layers } from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  RecommendedScenarioItem,
  ScenarioRiskComparisonItem,
} from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { MetricReadout } from "../common/KpiCard";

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
    <div className="flex flex-col gap-5 text-[var(--ink)]">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricReadout
          label="Curated scenarios"
          value={recommended.length}
          hint="Deduplicated multi-supplier benchmarks"
          icon={<ClipboardCheck size={18} strokeWidth={1.9} aria-hidden="true" />}
          accentColor="gold"
        />
        <MetricReadout
          label="Compared scenarios"
          value={comparison.length}
          hint={typeFilter === "all" ? "All scenarios" : "Multi-supplier scenarios"}
          icon={<Layers size={18} strokeWidth={1.9} aria-hidden="true" />}
          accentColor="gold"
        />
        <MetricReadout
          label="Peak unique exposure"
          value={maxExposure}
          hint="Downstream firms in widest scenario"
          tone="crimson"
          icon={<AlertTriangle size={18} strokeWidth={1.9} aria-hidden="true" />}
          accentColor="crimson"
        />
        <MetricReadout
          label="Peak multi-source overlap"
          value={maxOverlap}
          hint="Companies reached simultaneously by >=2 targets"
          icon={<GitFork size={18} strokeWidth={1.9} aria-hidden="true" />}
          accentColor="gold"
        />
      </section>

      {error ? (
        <ErrorState title="Scenario intelligence unavailable" message={error} />
      ) : loading ? (
        <LoadingSkeleton rows={4} label="Loading scenario comparison benchmarks..." />
      ) : (
        <>
          <section className="nb-panel px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Filter size={15} className="mt-1 shrink-0 text-[var(--ink)]" aria-hidden="true" />
                <div>
                  <h3 className="m-0 font-[family-name:var(--font-display)] text-sm font-bold tracking-[-0.02em] text-[var(--ink)] sm:text-base">
                    Scenario Comparison Filter
                  </h3>
                  <p className="mt-0.5 mb-0 text-xs text-[var(--ink-soft)]">
                    View all compared scenarios or focus on multi-supplier disruption combinations
                  </p>
                </div>
              </div>
              <div
                className="flex gap-1.5"
                role="group"
                aria-label="Scenario type filter"
              >
                <button
                  type="button"
                  aria-pressed={typeFilter === "all"}
                  onClick={() => setTypeFilter("all")}
                  className={`nb-button h-8 px-3.5 text-xs ${
                    typeFilter === "all"
                      ? ""
                      : "!bg-[var(--surface)] !font-medium hover:!bg-[var(--accent)]"
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  aria-pressed={typeFilter === "multi"}
                  onClick={() => setTypeFilter("multi")}
                  className={`nb-button inline-flex h-8 items-center gap-1.5 px-3.5 text-xs ${
                    typeFilter === "multi"
                      ? ""
                      : "!bg-[var(--surface)] !font-medium hover:!bg-[var(--accent)]"
                  }`}
                >
                  <Layers size={13} strokeWidth={1.75} aria-hidden="true" />
                  <span>Multi</span>
                </button>
              </div>
            </div>
          </section>

          <HorizontalBarChart
            title="Unique combined exposure vs. overlapping exposure"
            subtitle="Primary bar = unique exposed firms; violet bar = multi-target overlap · Select any scenario to open Simulation Workbench"
            variant="executive"
            icon={<BarChart3 size={16} strokeWidth={1.9} aria-hidden="true" />}
            items={comparison.map((s) => ({
              id: s.scenario_id,
              label: `${s.target_supplier_names} (${s.scenario_type})`,
              subLabel: `Individual sum ${s.sum_of_individual_exposures} · Double-counting avoided ${s.double_counting_avoided} · Resilience ${s.structural_resilience_pct.toFixed(1)}%`,
              value: s.unique_exposed_companies,
              secondaryValue: s.overlapping_exposed_companies,
              category: `${s.network_exposure_pct.toFixed(1)}% net`,
              color: "var(--risk-low)",
            }))}
            secondaryLabel="Overlapping exposed"
            onSelect={(item) => handleSelectScenario(item.id)}
          />
        </>
      )}
    </div>
  );
}
