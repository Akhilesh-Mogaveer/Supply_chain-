import { useEffect, useState } from "react";
import { GitBranch, ShieldCheck } from "lucide-react";
import { sccsApi } from "../../api/client";
import type { CompanySummaryItem, ResilienceSummaryData } from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { MetricReadout } from "../common/KpiCard";
import { ScientificDisclaimer } from "../common/ScientificDisclaimer";
import { StatusBadge } from "../common/StatusBadge";

interface ResilienceAnalysisViewProps {
  onInspectCompany: (companyId: string) => void;
}

const BENCHMARKS = [
  { id: "amzn", label: "Amazon" },
  { id: "msft", label: "Microsoft" },
  { id: "nvda", label: "Nvidia" },
  { id: "intc", label: "Intel" },
];

export function ResilienceAnalysisView({ onInspectCompany }: ResilienceAnalysisViewProps) {
  const [targetId, setTargetId] = useState("nvda");
  const [companies, setCompanies] = useState<CompanySummaryItem[]>([]);
  const [data, setData] = useState<ResilienceSummaryData | null>(null);
  const [loadedId, setLoadedId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    sccsApi
      .getCompanies({ page: 1, page_size: 250, sort_by: "company_name" }, controller.signal)
      .then((res) => setCompanies(res.data ?? []))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    sccsApi
      .getCompanyResilience(targetId, controller.signal)
      .then((res) => {
        if (!active) return;
        setData(res.data);
        setLoadedId(targetId);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active || (err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load resilience analysis.");
        setLoadedId(targetId);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [targetId]);

  const isLoading = loadedId !== targetId && !error;

  const tierBars = data
    ? Object.entries(data.tier_distribution).map(([tier, total]) => {
        const noUnaff = data.tier_without_unaffected_distribution[tier] ?? 0;
        const withUnaff = data.tier_with_unaffected_distribution[tier] ?? 0;
        return {
          id: `res-tier-${tier}`,
          label: `Tier ${tier}`,
          subLabel: `${withUnaff} buffered • ${noUnaff} without unaffected recorded supplier`,
          value: withUnaff,
          secondaryValue: noUnaff,
          color: total > 0 ? "#10B981" : "#64748B",
        };
      })
    : [];

  return (
    <div className="flex flex-col gap-5">
      <ScientificDisclaimer note="Phase 3 Structural Resilience separates topological exposure from supplier redundancy against the complete affected set (target S union all downstream exposed firms). Having an unaffected recorded supplier does not guarantee sufficient capacity." />

      <section aria-label="Target Supplier Selector" className="rounded-xl border border-seam bg-carbon p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#8B9BB4]">Phase 3 Benchmarks:</span>
            {BENCHMARKS.map((b) => (
              <button
                key={b.id}
                type="button"
                aria-pressed={targetId === b.id}
                onClick={() => setTargetId(b.id)}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                  targetId === b.id
                    ? "border-teal-400/50 bg-teal-400 text-abyss"
                    : "border-seam-strong bg-basalt text-slate-200 hover:border-teal-400/40"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="res-company-select" className="text-xs text-[#8B9BB4]">
              Or any company:
            </label>
            <select
              id="res-company-select"
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="min-h-9 min-w-56 rounded-md border border-seam-strong bg-basalt px-3 text-xs text-slate-100"
            >
              {companies.map((c) => (
                <option key={c.company_id} value={c.company_id}>
                  {c.company_name} ({c.company_id}) — Out: {c.out_degree}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs text-rose-200"
        >
          {error}
        </div>
      ) : isLoading || !data ? (
        <div className="h-56 animate-pulse rounded-xl border border-seam bg-carbon" />
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricReadout
              label="Target Supplier"
              value={data.target_name}
              hint={`${data.sector ?? "Unknown"} • Source: ${data.source_mode}`}
              icon={<GitBranch size={16} />}
              tone="teal"
            />
            <MetricReadout
              label="Total Downstream Exposed"
              value={data.total_downstream_reachable}
              hint={`Direct Tier 1: ${data.total_direct_customers} • Indirect Tier 2+: ${data.total_indirect_companies}`}
              tone="amber"
            />
            <MetricReadout
              label="Max Cascade Depth"
              value={`Tier ${data.maximum_cascade_depth}`}
              hint={`${data.pct_network_exposed}% of master network reached`}
              tone="crimson"
            />
            <MetricReadout
              label="Structural Resilience"
              value={`${data.structural_resilience_percentage}%`}
              hint={`${data.companies_with_unaffected_suppliers} with unaffected / ${data.companies_without_unaffected_suppliers} without`}
              icon={<ShieldCheck size={16} />}
              tone="emerald"
            />
          </section>

          <HorizontalBarChart
            title={`Resilience by Cascade Tier: ${data.target_name}`}
            subtitle="Emerald bar = companies with unaffected recorded supplier(s); iris bar = companies with zero unaffected recorded suppliers."
            items={tierBars}
            secondaryLabel="No Unaffected Supplier"
          />

          <section className="rounded-xl border border-seam bg-carbon p-4">
            <div className="mb-3">
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Exposed Companies &amp; Unaffected Recorded Supplier Audit ({data.exposed_companies.length})
              </h3>
            </div>
            {data.exposed_companies.length === 0 ? (
              <p className="text-xs text-[#8B9BB4]">
                No downstream customers recorded for {data.target_name} (downstream sink node).
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-seam">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-seam bg-basalt text-[11px] uppercase tracking-wider text-[#8B9BB4]">
                      <th className="px-3 py-2">Company</th>
                      <th className="px-3 py-2">Depth</th>
                      <th className="px-3 py-2">Recorded / Affected / Unaffected</th>
                      <th className="px-3 py-2">Classification</th>
                      <th className="px-3 py-2">Unaffected Suppliers List</th>
                      <th className="px-3 py-2">Propagation Path</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-seam/60">
                    {data.exposed_companies.map((row) => (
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
                        <td className="px-3 py-2 font-mono tabular-nums text-slate-200">
                          {row.total_recorded_suppliers} / {row.suppliers_in_affected_set_count} /{" "}
                          <span className="text-emerald-300">{row.unaffected_suppliers_count}</span>
                        </td>
                        <td className="px-3 py-2">
                          <StatusBadge label={row.resilience_classification} />
                        </td>
                        <td className="max-w-xs px-3 py-2 text-slate-300">
                          {row.unaffected_suppliers_list}
                        </td>
                        <td className="max-w-xs px-3 py-2 font-mono text-[11px] text-[#8B9BB4]">
                          {row.propagation_path}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
