import { useEffect, useState } from "react";
import { sccsApi } from "../../api/client";
import type {
  RankStabilityItem,
  SensitivitySchemeItem,
  ValidationSummaryData,
} from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { MetricReadout } from "../common/KpiCard";
import { ScientificDisclaimer } from "../common/ScientificDisclaimer";
import { StatusBadge } from "../common/StatusBadge";

interface ValidationViewProps {
  onInspectCompany: (companyId: string) => void;
}

export function ValidationView({ onInspectCompany }: ValidationViewProps) {
  const [summary, setSummary] = useState<ValidationSummaryData | null>(null);
  const [sensitivity, setSensitivity] = useState<SensitivitySchemeItem[]>([]);
  const [stability, setStability] = useState<RankStabilityItem[]>([]);
  const [top10Only, setTop10Only] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    Promise.all([
      sccsApi.getValidationSummary(controller.signal),
      sccsApi.getSensitivity(controller.signal),
      sccsApi.getRankStability(
        {
          consistently_top_10: top10Only ? true : undefined,
          page,
          page_size: 20,
        },
        controller.signal
      ),
    ])
      .then(([sumRes, sensRes, stabRes]) => {
        if (!active) return;
        setSummary(sumRes.data);
        setSensitivity(sensRes.data ?? []);
        setStability(stabRes.data ?? []);
        setTotalPages(stabRes.meta.pagination?.total_pages ?? 1);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active || (err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load Phase 6 validation data.");
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [top10Only, page]);

  if (loading && !summary) {
    return <LoadingSkeleton rows={5} label="Loading Phase 6 validation robustness metrics..." />;
  }

  if (error) {
    return (
      <ErrorState
        title="Model validation telemetry unavailable"
        message={error}
        onRetry={() => window.location.reload()}
      />
    );
  }

  const synthSummary = summary?.synthetic_robustness_summary as
    | { total_cases?: number; passed_cases?: number; all_passed?: boolean }
    | undefined;
  const highlights = summary?.ranking_stability_highlights as
    | {
        consistently_top_10_across_all_6_schemes?: string[];
        consistently_top_20_across_all_6_schemes?: string[];
      }
    | undefined;

  return (
    <div className="flex flex-col gap-5">
      <ScientificDisclaimer note="Phase 6 validation checks verify mathematical robustness under weight perturbations and controlled synthetic topologies; ranking stability does not constitute real-world predictive accuracy." />

      <section aria-label="Validation Summary Metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricReadout
          label="Weighting schemes"
          value={sensitivity.length}
          hint="Baseline, equal, reach, unbuffered, centrality, depth-heavy"
        />
        <MetricReadout
          label="Synthetic topology suite"
          value={`${synthSummary?.passed_cases ?? 0} / ${synthSummary?.total_cases ?? 0}`}
          hint={synthSummary?.all_passed ? "All controlled synthetic checks passed" : "Check details"}
          tone="emerald"
        />
        <MetricReadout
          label="Consistently top-10"
          value={highlights?.consistently_top_10_across_all_6_schemes?.length ?? 0}
          hint="Suppliers remaining Top-10 across all 6 schemes"
        />
        <MetricReadout
          label="Consistently top-20"
          value={highlights?.consistently_top_20_across_all_6_schemes?.length ?? 0}
          hint="Suppliers remaining Top-20 across all 6 schemes"
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <HorizontalBarChart
          title="Criticality weight sensitivity: Spearman rank correlation"
          subtitle="Spearman rho against baseline across active suppliers"
          items={sensitivity.map((s) => ({
            id: s.weighting_scheme,
            label: s.weighting_scheme,
            subLabel: `Top-10 overlap ${s.top_10_overlap_pct.toFixed(0)}% · Top-20 overlap ${s.top_20_overlap_pct.toFixed(0)}%`,
            value: s.spearman_rho_active_suppliers,
            color: s.weighting_scheme === "baseline" ? "#3DD68C" : "#2DD4BF",
          }))}
          maxValue={1}
        />

        <section className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-5">
          <div>
            <h3 className="font-display text-sm font-medium text-slate-100">
              Weighting configuration summary
            </h3>
            <p className="mt-1 text-xs text-[#7C8CA4]">
              Top-k overlap, max absolute rank shift, and category transitions vs. baseline
            </p>
          </div>
          <div className="overflow-x-auto rounded-lg border border-seam">
            <table className="w-full border-collapse text-left text-xs">
              <caption className="sr-only">Weighting configuration sensitivity summary</caption>
              <thead>
                <tr className="border-b border-seam bg-basalt text-xs text-[#8B9BB4]">
                  <th className="px-3.5 py-2.5 font-medium">Scheme</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Rho</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Top-10</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Top-20</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Max shift</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Flips</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-seam/60">
                {sensitivity.map((s) => (
                  <tr key={s.weighting_scheme} className="transition-colors hover:bg-white/[0.025]">
                    <td className="px-3.5 py-2.5 font-mono font-medium text-slate-100">
                      {s.weighting_scheme}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                      {s.spearman_rho_active_suppliers.toFixed(4)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                      {s.top_10_overlap_pct.toFixed(0)}%
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                      {s.top_20_overlap_pct.toFixed(0)}%
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                      {s.max_abs_rank_shift_all}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                      {s.category_changes_vs_baseline}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-medium text-slate-100">
              Per-company rank stability across weight perturbations
            </h3>
            <p className="mt-1 text-xs text-[#7C8CA4]">
              Min/max rank span and diagnostic explanation across all six weighting schemes
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <label className="inline-flex items-center gap-2 text-xs text-[#A8B5C8]">
              <input
                type="checkbox"
                checked={top10Only}
                onChange={(e) => {
                  setTop10Only(e.target.checked);
                  setPage(1);
                }}
              />
              Consistently Top-10 only
            </label>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 rounded-lg border border-seam-strong bg-basalt px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 disabled:opacity-45"
            >
              Prev
            </button>
            <span className="font-mono text-xs tabular-nums text-[#7C8CA4]">
              {page}/{totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 rounded-lg border border-seam-strong bg-basalt px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 disabled:opacity-45"
            >
              Next
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-seam">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-seam bg-basalt text-xs text-[#7C8CA4]">
                <th className="px-3 py-2.5 font-medium">Company</th>
                <th className="px-3 py-2.5 font-medium">Baseline</th>
                <th className="px-3 py-2.5 font-medium">Rank span</th>
                <th className="px-3 py-2.5 font-medium">Range</th>
                <th className="px-3 py-2.5 font-medium">Score span</th>
                <th className="px-3 py-2.5 font-medium">Consistency</th>
                <th className="px-3 py-2.5 font-medium">Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-seam/60">
              {stability.map((row) => (
                <tr key={row.company_id} className="hover:bg-white/[0.02]">
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => onInspectCompany(row.company_id)}
                      className="font-medium text-slate-100 underline decoration-white/20 underline-offset-4 transition-colors hover:text-teal-300 hover:decoration-teal-400/50"
                    >
                      {row.company_name}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums">
                    #{row.baseline_rank} ({row.baseline_score.toFixed(1)})
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums">
                    #{row.min_rank} – #{row.max_rank}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums">{row.rank_range}</td>
                  <td className="px-3 py-2.5 font-mono tabular-nums">
                    {row.min_score.toFixed(1)}–{row.max_score.toFixed(1)}
                  </td>
                  <td className="px-3 py-2.5">
                    {row.consistently_top_10 ? (
                      <StatusBadge label="Top-10 Stable" variant="emerald" />
                    ) : row.consistently_top_20 ? (
                      <StatusBadge label="Top-20 Stable" variant="teal" />
                    ) : (
                      <StatusBadge label="Variable" variant="neutral" showIcon={false} />
                    )}
                  </td>
                  <td className="max-w-xs px-3 py-2.5 text-[#A8B5C8]">
                    {row.rank_shift_explanation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
