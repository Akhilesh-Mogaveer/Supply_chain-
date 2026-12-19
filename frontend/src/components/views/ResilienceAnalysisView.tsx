import { useEffect, useState } from "react";
import { BarChart3, Database, GitFork, Layers, ShieldCheck, Target } from "lucide-react";
import { sccsApi } from "../../api/client";
import type { CompanySummaryItem, ResilienceSummaryData } from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { MetricReadout } from "../common/KpiCard";
import { ScientificDisclaimer } from "../common/ScientificDisclaimer";
import { StatusBadge } from "../common/StatusBadge";
import { TablePagination } from "../common/TablePagination";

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
  const [auditPage, setAuditPage] = useState(1);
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
          subLabel: `${withUnaff} buffered · ${noUnaff} without unaffected recorded supplier`,
          value: withUnaff,
          secondaryValue: noUnaff,
          color: total > 0 ? "#10B981" : "#64748B",
        };
      })
    : [];

  const exposedCompanies = data?.exposed_companies ?? [];
  const totalExposed = exposedCompanies.length;
  const totalPages = Math.max(1, Math.ceil(totalExposed / 10));
  const safeAuditPage = Math.min(Math.max(1, auditPage), totalPages);
  const pagedExposed = exposedCompanies.slice((safeAuditPage - 1) * 10, safeAuditPage * 10);

  return (
    <div className="flex flex-col gap-5 text-[#F8F4EA]">
      <ScientificDisclaimer note="Phase 3 Structural Resilience separates topological exposure from supplier redundancy against the complete affected set (target S union all downstream exposed firms). Having an unaffected recorded supplier does not guarantee sufficient capacity." />

      <section
        aria-label="Target Supplier Selector"
        className="executive-panel executive-panel-gold-bright rounded-xl px-5 py-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#9EB0CC]">Phase 3 benchmarks</span>
            {BENCHMARKS.map((b) => (
              <button
                key={b.id}
                type="button"
                aria-pressed={targetId === b.id}
                onClick={() => {
                  setTargetId(b.id);
                  setAuditPage(1);
                }}
                className={`h-8 rounded-full border px-3.5 text-xs transition-all ${
                  targetId === b.id
                    ? "border-[#F5D77F] bg-[#E5B84B] font-semibold text-[#061020] shadow-[0_0_14px_rgba(229,184,75,0.32)]"
                    : "executive-control-gold font-medium text-[#C9D3E5] hover:text-[#F5D77F]"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <label htmlFor="res-company-select" className="text-xs font-medium text-[#9EB0CC]">
              Company
            </label>
            <select
              id="res-company-select"
              value={targetId}
              onChange={(e) => {
                setTargetId(e.target.value);
                setAuditPage(1);
              }}
              className="executive-control-gold h-9 w-full rounded-lg px-3 text-xs text-[#F8F4EA] focus:outline-none sm:w-auto sm:min-w-60"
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
        <ErrorState title="Structural resilience analysis failed" message={error} />
      ) : isLoading || !data ? (
        <LoadingSkeleton rows={5} label={`Auditing resilience for ${targetId}...`} />
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricReadout
              label="Target supplier"
              value={data.target_name}
              hint={`${data.sector ?? "Unknown"} · ${data.source_mode}`}
              tone="crimson"
              icon={<Target size={18} strokeWidth={1.65} aria-hidden="true" />}
              accentColor="crimson"
            />
            <MetricReadout
              label="Total downstream exposed"
              value={data.total_downstream_reachable}
              hint={`Direct Tier 1 ${data.total_direct_customers} · Indirect Tier 2+ ${data.total_indirect_companies}`}
              icon={<Layers size={18} strokeWidth={1.65} aria-hidden="true" />}
              accentColor="gold"
            />
            <MetricReadout
              label="Max cascade depth"
              value={`Tier ${data.maximum_cascade_depth}`}
              hint={`${data.pct_network_exposed}% of master network reached`}
              tone="amber"
              icon={<GitFork size={18} strokeWidth={1.65} aria-hidden="true" />}
              accentColor="gold"
            />
            <MetricReadout
              label="Structural resilience"
              value={`${data.structural_resilience_percentage}%`}
              hint={`${data.companies_with_unaffected_suppliers} buffered · ${data.companies_without_unaffected_suppliers} unbuffered`}
              tone="emerald"
              icon={<ShieldCheck size={18} strokeWidth={1.65} aria-hidden="true" />}
              accentColor="emerald"
            />
          </section>

          <HorizontalBarChart
            title={`Resilience by Cascade Tier: ${data.target_name}`}
            subtitle="Emerald bar = unaffected recorded supplier present; slate bar = zero unaffected recorded suppliers"
            items={tierBars}
            secondaryLabel="No unaffected supplier"
            variant="executive"
            icon={<BarChart3 size={16} strokeWidth={1.7} aria-hidden="true" />}
            glowBars
          />

          <section
            aria-label="Exposed Companies & Unaffected Supplier Audit"
            className="executive-panel executive-panel-gold-bright flex flex-col gap-3 rounded-xl p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5B84B]/25 pb-3">
              <div className="flex items-center gap-2">
                <Database size={15} className="shrink-0 text-[#E5B84B]" aria-hidden="true" />
                <h3 className="font-industrial m-0 text-sm font-semibold tracking-[0.02em] text-[#F8F4EA] sm:text-base">
                  Exposed companies &amp; unaffected supplier audit
                </h3>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#F5D77F]">
                {totalExposed} recorded downstream
              </span>
            </div>
            {totalExposed === 0 ? (
              <p className="text-xs text-[#879AB8]">
                No downstream customers recorded for {data.target_name} (downstream sink node)
              </p>
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg border border-[#E5B84B]/25 bg-[#050C18]/85 shadow-[inset_0_1px_0_rgba(245,215,127,0.10)]">
                  <table className="w-full border-collapse text-left text-xs">
                    <caption className="sr-only">Exposed companies and unaffected supplier audit</caption>
                    <thead>
                      <tr className="border-b border-[#E5B84B]/25 bg-[#071326] text-[11px] font-semibold tracking-wide text-[#F5D77F]">
                        <th className="px-3.5 py-2.5">Company</th>
                        <th className="px-3.5 py-2.5">Depth</th>
                        <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          Rec / Aff / Unaff
                        </th>
                        <th className="px-3.5 py-2.5">Classification</th>
                        <th className="px-3.5 py-2.5">Unaffected suppliers</th>
                        <th className="px-3.5 py-2.5">Propagation path</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1A335C]/75">
                      {pagedExposed.map((row) => (
                        <tr key={row.company_id} className="transition-colors hover:bg-[#E5B84B]/[0.06]">
                          <td className="px-3.5 py-2.5">
                            <button
                              type="button"
                              onClick={() => onInspectCompany(row.company_id)}
                              className="text-left font-medium text-[#F8F4EA] underline decoration-[#284C85] underline-offset-4 transition-colors hover:text-[#E5B84B] hover:decoration-[#E5B84B]"
                            >
                              {row.company_name}
                            </button>
                          </td>
                          <td className="px-3.5 py-2.5 font-mono tabular-nums text-[#C9D3E5] whitespace-nowrap">
                            Tier {row.cascade_depth}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#F8F4EA] whitespace-nowrap">
                            {row.total_recorded_suppliers} / {row.suppliers_in_affected_set_count} /{" "}
                            <span className="font-semibold text-emerald-300">
                              {row.unaffected_suppliers_count}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5">
                            <StatusBadge label={row.resilience_classification} />
                          </td>
                          <td className="max-w-xs px-3.5 py-2.5 text-[#C9D3E5]">
                            {row.unaffected_suppliers_list || "—"}
                          </td>
                          <td className="max-w-xs px-3.5 py-2.5 font-mono text-[11px] text-[#879AB8]">
                            {row.propagation_path}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <TablePagination
                  page={safeAuditPage}
                  pageSize={10}
                  totalItems={totalExposed}
                  onPageChange={setAuditPage}
                  entityLabel="companies"
                  variant="executive"
                />
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
