import { useEffect, useState } from "react";
import { AlertTriangle, BarChart3, ClipboardCheck, Filter, GitFork, Layers } from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  RecommendedScenarioItem,
  ScenarioRiskComparisonItem,
} from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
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
    <div className="flex flex-col gap-5 text-[#F8F4EA]">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricReadout
          label="Curated scenarios"
          value={recommended.length}
          hint="Deduplicated multi-supplier benchmarks"
          icon={<ClipboardCheck size={18} strokeWidth={1.65} aria-hidden="true" />}
          accentColor="gold"
        />
        <MetricReadout
          label="Compared scenarios"
          value={comparison.length}
          hint={typeFilter === "all" ? "All scenarios" : "Multi-supplier scenarios"}
          icon={<Layers size={18} strokeWidth={1.65} aria-hidden="true" />}
          accentColor="gold"
        />
        <MetricReadout
          label="Peak unique exposure"
          value={maxExposure}
          hint="Downstream firms in widest scenario"
          tone="crimson"
          icon={<AlertTriangle size={18} strokeWidth={1.65} aria-hidden="true" />}
          accentColor="crimson"
        />
        <MetricReadout
          label="Peak multi-source overlap"
          value={maxOverlap}
          hint="Companies reached simultaneously by >=2 targets"
          icon={<GitFork size={18} strokeWidth={1.65} aria-hidden="true" />}
          accentColor="gold"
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
        <div className="h-60 animate-pulse rounded-xl border border-[#E5B84B]/25 bg-[#081326]" />
      ) : (
        <>
          <section className="executive-panel executive-panel-gold-bright rounded-xl px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Filter size={15} className="mt-1 shrink-0 text-[#E5B84B]" aria-hidden="true" />
                <div>
                  <h3 className="font-industrial m-0 text-sm font-semibold tracking-[0.02em] text-[#F8F4EA] sm:text-base">
                    Scenario Comparison Filter
                  </h3>
                  <p className="mt-0.5 mb-0 text-xs text-[#879AB8]">
                    View all compared scenarios or focus on multi-supplier disruption combinations
                  </p>
                </div>
              </div>
              <div
                className="flex gap-1.5 rounded-lg border border-[#E5B84B]/35 bg-[#061020] p-1"
                role="group"
                aria-label="Scenario type filter"
              >
                <button
                  type="button"
                  aria-pressed={typeFilter === "all"}
                  onClick={() => setTypeFilter("all")}
                  className={`h-8 rounded-md px-3.5 text-xs font-semibold transition-all ${
                    typeFilter === "all"
                      ? "bg-[#E5B84B] text-[#061020] shadow-[0_0_12px_rgba(229,184,75,0.3)]"
                      : "text-[#B8C7DD] hover:text-[#F5D77F]"
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  aria-pressed={typeFilter === "multi"}
                  onClick={() => setTypeFilter("multi")}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3.5 text-xs font-semibold transition-all ${
                    typeFilter === "multi"
                      ? "bg-[#E5B84B] text-[#061020] shadow-[0_0_12px_rgba(229,184,75,0.3)]"
                      : "text-[#B8C7DD] hover:text-[#F5D77F]"
                  }`}
                >
                  <Layers size={13} strokeWidth={1.6} aria-hidden="true" />
                  <span>Multi</span>
                </button>
              </div>
            </div>
          </section>

          <HorizontalBarChart
            title="Unique combined exposure vs. overlapping exposure"
            subtitle="Primary bar = unique exposed firms; slate bar = multi-target overlap · Select any scenario to open Simulation Workbench"
            variant="executive"
            icon={<BarChart3 size={16} strokeWidth={1.7} aria-hidden="true" />}
            glowBars
            items={comparison.map((s) => ({
              id: s.scenario_id,
              label: `${s.target_supplier_names} (${s.scenario_type})`,
              subLabel: `Individual sum ${s.sum_of_individual_exposures} · Double-counting avoided ${s.double_counting_avoided} · Resilience ${s.structural_resilience_pct.toFixed(1)}%`,
              value: s.unique_exposed_companies,
              secondaryValue: s.overlapping_exposed_companies,
              category: `${s.network_exposure_pct.toFixed(1)}% net`,
              color: "#10B981",
            }))}
            secondaryLabel="Overlapping exposed"
            onSelect={(item) => handleSelectScenario(item.id)}
          />
        </>
      )}
    </div>
  );
}
