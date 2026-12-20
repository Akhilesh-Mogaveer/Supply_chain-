import { useEffect, useState } from "react";
import { BarChart3, Database, GitFork, Layers, ShieldCheck, Target } from "lucide-react";
import { sccsApi } from "../../api/client";
import type { CompanySummaryItem, ResilienceSummaryData } from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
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
          color: total > 0 ? "var(--risk-low)" : "var(--risk-critical)",
        };
      })
    : [];

  const exposedCompanies = data?.exposed_companies ?? [];
  const totalExposed = exposedCompanies.length;
  const totalPages = Math.max(1, Math.ceil(totalExposed / 10));
  const safeAuditPage = Math.min(Math.max(1, auditPage), totalPages);
  const pagedExposed = exposedCompanies.slice((safeAuditPage - 1) * 10, safeAuditPage * 10);

  return (
    <div className="flex flex-col gap-5 text-[var(--ink)]">
      <ScientificDisclaimer note="Phase 3 Structural Resilience separates topological exposure from supplier redundancy against the complete affected set (target S union all downstream exposed firms). Having an unaffected recorded supplier does not guarantee sufficient capacity." />

      <section
        aria-label="Target Supplier Selector"
        className="nb-panel px-5 py-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--ink-soft)]">Phase 3 benchmarks</span>
            {BENCHMARKS.map((b) => (
              <button
                key={b.id}
                type="button"
                aria-pressed={targetId === b.id}
                onClick={() => {
                  setTargetId(b.id);
                  setAuditPage(1);
                }}
                className={`nb-button h-8 px-3.5 text-xs ${
                  targetId === b.id
                    ? ""
                    : "!bg-[var(--surface)] !font-medium hover:!bg-[var(--accent)]"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <label htmlFor="res-company-select" className="text-xs font-semibold text-[var(--ink-soft)]">
              Company
            </label>
            <select
              id="res-company-select"
              value={targetId}
              onChange={(e) => {
                setTargetId(e.target.value);
                setAuditPage(1);
              }}
              className="nb-input h-9 w-full px-3 text-xs text-[var(--ink)] sm:w-auto sm:min-w-60"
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
            <article className="nb-panel flex items-center gap-3.5 border-t-[6px] border-t-[var(--accent)] px-4 py-3.5 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)]">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--accent)] text-[var(--ink)]">
                <Target size={18} strokeWidth={1.9} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-mono text-2xl font-bold leading-none tracking-tight text-[var(--ink)]">
                  {data.target_name}
                </div>
                <div className="mt-1 text-[12px] font-semibold text-[var(--ink-soft)]">
                  Target supplier
                </div>
                <div className="mt-1 truncate text-[11px] text-[var(--ink-muted)]">
                  {data.sector ?? "Unknown"} · {data.source_mode}
                </div>
              </div>
            </article>

            <article className="nb-panel flex items-center gap-3.5 border-t-[6px] border-t-[var(--risk-moderate)] px-4 py-3.5 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)]">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--risk-moderate)] text-[var(--ink)]">
                <Layers size={18} strokeWidth={1.9} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-mono text-2xl font-bold leading-none tracking-tight tabular-nums text-[var(--ink)]">
                  {data.total_downstream_reachable}
                </div>
                <div className="mt-1 text-[12px] font-semibold text-[var(--ink-soft)]">
                  Total downstream exposed
                </div>
                <div className="mt-1 text-[11px] text-[var(--ink-muted)]">
                  Direct Tier 1 {data.total_direct_customers} · Indirect Tier 2+ {data.total_indirect_companies}
                </div>
              </div>
            </article>

            <article className="nb-panel flex items-center gap-3.5 border-t-[6px] border-t-[var(--risk-high)] px-4 py-3.5 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)]">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--risk-high)] text-[var(--ink)]">
                <GitFork size={18} strokeWidth={1.9} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-mono text-2xl font-bold leading-none tracking-tight tabular-nums text-[var(--ink)]">
                  Tier {data.maximum_cascade_depth}
                </div>
                <div className="mt-1 text-[12px] font-semibold text-[var(--ink-soft)]">
                  Max cascade depth
                </div>
                <div className="mt-1 text-[11px] text-[var(--ink-muted)]">
                  {data.pct_network_exposed}% of master network reached
                </div>
              </div>
            </article>

            <article className="nb-panel flex items-center gap-3.5 border-t-[6px] border-t-[var(--risk-low)] px-4 py-3.5 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)]">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--risk-low)] text-[var(--ink)]">
                <ShieldCheck size={18} strokeWidth={1.9} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-mono text-2xl font-bold leading-none tracking-tight tabular-nums text-[var(--ink)]">
                  {data.structural_resilience_percentage}%
                </div>
                <div className="mt-1 text-[12px] font-semibold text-[var(--ink-soft)]">
                  Structural resilience
                </div>
                <div className="mt-1 text-[11px] text-[var(--ink-muted)]">
                  {data.companies_with_unaffected_suppliers} buffered · {data.companies_without_unaffected_suppliers} unbuffered
                </div>
              </div>
            </article>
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
            className="nb-panel flex flex-col gap-3 p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] pb-3">
              <div className="flex items-center gap-2">
                <Database size={15} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
                <h3 className="m-0 font-[family-name:var(--font-display)] text-sm font-bold tracking-[-0.02em] text-[var(--ink)] sm:text-base">
                  Exposed companies &amp; unaffected supplier audit
                </h3>
              </div>
              <span className="font-mono text-xs font-bold tabular-nums text-[var(--ink)]">
                {totalExposed} recorded downstream
              </span>
            </div>
            {totalExposed === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">
                No downstream customers recorded for {data.target_name} (downstream sink node)
              </p>
            ) : (
              <>
                <div className="nb-panel overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <caption className="sr-only">Exposed companies and unaffected supplier audit</caption>
                    <thead>
                      <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold tracking-wide text-[var(--ink)] uppercase">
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
                    <tbody className="divide-y divide-[var(--ink)]/20">
                      {pagedExposed.map((row) => (
                        <tr key={row.company_id} className="transition-colors hover:bg-[var(--surface-alt)]">
                          <td className="px-3.5 py-2.5">
                            <button
                              type="button"
                              onClick={() => onInspectCompany(row.company_id)}
                              className="text-left font-semibold text-[var(--ink)] underline decoration-[var(--accent-2)] decoration-2 underline-offset-4 transition-colors hover:bg-[var(--accent)]"
                            >
                              {row.company_name}
                            </button>
                          </td>
                          <td className="px-3.5 py-2.5 font-mono tabular-nums text-[var(--ink-soft)] whitespace-nowrap">
                            Tier {row.cascade_depth}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--ink)] whitespace-nowrap">
                            {row.total_recorded_suppliers} / {row.suppliers_in_affected_set_count} /{" "}
                            <span className="font-bold text-[var(--ink)]">
                              {row.unaffected_suppliers_count}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5">
                            <StatusBadge label={row.resilience_classification} />
                          </td>
                          <td className="max-w-xs px-3.5 py-2.5 text-[var(--ink-soft)]">
                            {row.unaffected_suppliers_list || "—"}
                          </td>
                          <td className="max-w-xs px-3.5 py-2.5 font-mono text-[11px] text-[var(--ink-muted)]">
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
