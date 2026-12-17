import { useEffect, useState } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  RankStabilityItem,
  SensitivitySchemeItem,
  ValidationSummaryData,
} from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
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
    return <div className="h-60 animate-pulse rounded-xl border border-seam bg-carbon" />;
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs text-rose-200"
      >
        {error}
      </div>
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
          label="Weighting Schemes"
          value={sensitivity.length}
          hint="Baseline, equal, reach, unbuffered, centrality, depth-heavy"
          icon={<ShieldCheck size={16} />}
          tone="teal"
        />
        <MetricReadout
          label="Synthetic Topology Suite"
          value={`${synthSummary?.passed_cases ?? 0} / ${synthSummary?.total_cases ?? 0}`}
          hint={synthSummary?.all_passed ? "All controlled synthetic checks passed" : "Check details"}
          icon={<CheckCircle2 size={16} />}
          tone="emerald"
        />
        <MetricReadout
          label="Consistently Top-10"
          value={highlights?.consistently_top_10_across_all_6_schemes?.length ?? 0}
          hint="Suppliers remaining Top-10 across all 6 schemes"
          tone="amber"
        />
        <MetricReadout
          label="Consistently Top-20"
          value={highlights?.consistently_top_20_across_all_6_schemes?.length ?? 0}
          hint="Suppliers remaining Top-20 across all 6 schemes"
          tone="iris"
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <HorizontalBarChart
          title="Criticality Weight Sensitivity: Spearman Rank Correlation"
          subtitle="Spearman rho against baseline across active suppliers (higher = stronger rank stability)."
          items={sensitivity.map((s) => ({
            id: s.weighting_scheme,
            label: s.weighting_scheme,
            subLabel: `Top-10 overlap ${s.top_10_overlap_pct.toFixed(0)}% • Top-20 overlap ${s.top_20_overlap_pct.toFixed(0)}%`,
            value: s.spearman_rho_active_suppliers,
            color: s.weighting_scheme === "baseline" ? "#10B981" : "#2DD4BF",
          }))}
          maxValue={1}
        />

        <section className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-4">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Weighting Configuration Summary
            </h3>
            <p className="mt-0.5 text-xs text-[#8B9BB4]">
              Top-k overlap, max absolute rank shift, and category transitions vs. baseline.
            </p>
          </div>
          <div className="overflow-x-auto rounded-lg border border-seam">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-seam bg-basalt text-[11px] uppercase tracking-wider text-[#8B9BB4]">
                  <th className="px-3 py-2">Scheme</th>
                  <th className="px-3 py-2">Rho</th>
                  <th className="px-3 py-2">Top-10</th>
                  <th className="px-3 py-2">Top-20</th>
                  <th className="px-3 py-2">Max Shift</th>
                  <th className="px-3 py-2">Flips</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-seam/60">
                {sensitivity.map((s) => (
                  <tr key={s.weighting_scheme} className="hover:bg-teal-400/[0.04]">
                    <td className="px-3 py-2 font-mono font-semibold text-slate-100">
                      {s.weighting_scheme}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums">
                      {s.spearman_rho_active_suppliers.toFixed(4)}
                    </td>
                    <td className="px-3 py-2 font-mono">{s.top_10_overlap_pct.toFixed(0)}%</td>
                    <td className="px-3 py-2 font-mono">{s.top_20_overlap_pct.toFixed(0)}%</td>
                    <td className="px-3 py-2 font-mono">{s.max_abs_rank_shift_all}</td>
                    <td className="px-3 py-2 font-mono">{s.category_changes_vs_baseline}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Per-Company Rank Stability Across Weight Perturbations
            </h3>
            <p className="mt-0.5 text-xs text-[#8B9BB4]">
              Min/max rank span and diagnostic explanation across all six weighting schemes.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <label className="inline-flex items-center gap-2 text-xs text-slate-300">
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
              className="rounded-md border border-seam-strong bg-basalt px-2.5 py-1 text-xs font-medium text-slate-200 disabled:opacity-45"
            >
              Prev
            </button>
            <span className="font-mono text-xs text-[#8B9BB4]">
              {page}/{totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-md border border-seam-strong bg-basalt px-2.5 py-1 text-xs font-medium text-slate-200 disabled:opacity-45"
            >
              Next
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-seam">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-seam bg-basalt text-[11px] uppercase tracking-wider text-[#8B9BB4]">
                <th className="px-3 py-2">Company</th>
                <th className="px-3 py-2">Baseline</th>
                <th className="px-3 py-2">Rank Span</th>
                <th className="px-3 py-2">Range</th>
                <th className="px-3 py-2">Score Span</th>
                <th className="px-3 py-2">Consistency</th>
                <th className="px-3 py-2">Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-seam/60">
              {stability.map((row) => (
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
                  <td className="px-3 py-2 font-mono">
                    #{row.baseline_rank} ({row.baseline_score.toFixed(1)})
                  </td>
                  <td className="px-3 py-2 font-mono">
                    #{row.min_rank} – #{row.max_rank}
                  </td>
                  <td className="px-3 py-2 font-mono">{row.rank_range}</td>
                  <td className="px-3 py-2 font-mono">
                    {row.min_score.toFixed(1)}–{row.max_score.toFixed(1)}
                  </td>
                  <td className="px-3 py-2">
                    {row.consistently_top_10 ? (
                      <StatusBadge label="Top-10 Stable" variant="emerald" />
                    ) : row.consistently_top_20 ? (
                      <StatusBadge label="Top-20 Stable" variant="teal" />
                    ) : (
                      <StatusBadge label="Variable" variant="neutral" showIcon={false} />
                    )}
                  </td>
                  <td className="max-w-xs px-3 py-2 text-slate-300">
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
