import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box,
  CheckCircle2,
  Database,
  Factory,
  FileText,
  FlaskConical,
  Layers,
  Link2,
  RefreshCw,
  Search,
  Share2,
  TrendingUp,
  Users,
  Warehouse,
} from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  IndustryType,
  OperationalCompanyItem,
  OperationalOverviewData,
} from "../../types/operational";
import type { ConsoleTab } from "../../types/sccs";
import { EmptyState, ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { MetricReadout } from "../common/KpiCard";
import { EvidenceStatusBadge, IndustryBadge } from "../common/OperationalBadges";
import { StatusBadge } from "../common/StatusBadge";
import { TablePagination } from "../common/TablePagination";

interface OperationalOverviewViewProps {
  onNavigateTab?: (tab: ConsoleTab) => void;
}

interface IndustryTableRow {
  industry: string;
  targetCompanies: number;
  actualCompanies: number;
  products: number;
  components: number;
}

const INDUSTRY_FILTER_OPTIONS = [
  { label: "All 4 industries", value: "" },
  { label: "Electronics", value: "electronics" },
  { label: "Automotive", value: "automotive" },
  { label: "Pharmaceuticals", value: "pharmaceuticals" },
  { label: "Food & Agriculture", value: "food_agriculture" },
];

export function OperationalOverviewView({ onNavigateTab }: OperationalOverviewViewProps) {
  const [data, setData] = useState<OperationalOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Integrated Pilot Company & Facility Directory state
  const [companies, setCompanies] = useState<OperationalCompanyItem[]>([]);
  const [companiesLoading, setCompaniesLoading] = useState(true);
  const [companySearch, setCompanySearch] = useState("");
  const [companyIndustry, setCompanyIndustry] = useState("");
  const [companyPage, setCompanyPage] = useState(1);

  const fetchOverview = useCallback((forceRefresh: boolean, signal?: AbortSignal) => {
    return sccsApi
      .getOperationalOverview({ refresh: forceRefresh }, signal)
      .then((res) => {
        if (res.data) {
          setData(res.data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError((err as Error)?.message ?? "Failed to load operational overview");
      })
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, []);

  const fetchCompanies = useCallback((signal?: AbortSignal) => {
    return sccsApi
      .getOperationalCompanies({ limit: 250, offset: 0 }, signal)
      .then((res) => {
        const items = res.data?.items;
        setCompanies(Array.isArray(items) ? items : []);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setCompanies([]);
      })
      .finally(() => setCompaniesLoading(false));
  }, []);

  const handleRefresh = (forceRefresh = true) => {
    if (forceRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    void fetchOverview(forceRefresh);
    void fetchCompanies();
  };

  useEffect(() => {
    const controller = new AbortController();
    void fetchOverview(false, controller.signal);
    void fetchCompanies(controller.signal);
    return () => controller.abort();
  }, [fetchOverview, fetchCompanies]);

  const filteredCompanies = useMemo(() => {
    const q = companySearch.trim().toLowerCase();
    return companies.filter((c) => {
      if (companyIndustry && c.industry !== (companyIndustry as IndustryType)) return false;
      if (q) {
        const hay = `${c.company_id} ${c.official_name} ${c.country} ${c.business_role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [companies, companyIndustry, companySearch]);

  const companyTotalPages = Math.max(1, Math.ceil(filteredCompanies.length / 10));
  const safeCompanyPage = Math.min(Math.max(1, companyPage), companyTotalPages);
  const pagedCompanies = filteredCompanies.slice(
    (safeCompanyPage - 1) * 10,
    safeCompanyPage * 10
  );

  if (loading && !data) {
    return <LoadingSkeleton rows={4} label="Loading Phase O4 operational overview..." />;
  }

  if (error && !data) {
    return (
      <ErrorState
        title="Operational overview unavailable"
        message={error}
        onRetry={() => handleRefresh(false)}
      />
    );
  }

  if (!data) {
    return null;
  }

  const industryRows: IndustryTableRow[] = data.supported_industries.map((ind) => ({
    industry: ind,
    targetCompanies: data.company_counts_by_industry[ind]?.target ?? 0,
    actualCompanies: data.company_counts_by_industry[ind]?.actual ?? 0,
    products: data.product_coverage.by_industry[ind] ?? 0,
    components: data.component_coverage.by_industry[ind] ?? 0,
  }));

  const qualityClean = data.data_quality.total_scenario_contamination_errors === 0;

  return (
    <div className="flex flex-col gap-5 text-[var(--ink)]">
      {/* Top Status Badges & Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusBadge label={`Phase ${data.phase} Operational Engine`} variant="teal" />
          <StatusBadge
            label={`Scenario validation: ${data.scenario_consistency.validation_status}`}
            variant={data.scenario_consistency.is_valid ? "emerald" : "crimson"}
          />
          <StatusBadge
            label={`Quality check: ${data.data_quality.overall_status}`}
            variant={qualityClean ? "emerald" : "crimson"}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onNavigateTab ? (
            <button
              type="button"
              onClick={() => onNavigateTab("op_relationships")}
              className="nb-button inline-flex h-9 items-center gap-2 !bg-[var(--surface)] px-3.5 text-xs hover:!bg-[var(--accent)]"
            >
              <Link2 size={14} strokeWidth={1.8} aria-hidden="true" className="text-[var(--ink)]" />
              <span>Explore supply relationships</span>
            </button>
          ) : null}
          <button
            type="button"
            disabled={refreshing}
            onClick={() => handleRefresh(true)}
            className="nb-button inline-flex h-9 items-center gap-2 !bg-[var(--surface)] px-3.5 text-xs hover:!bg-[var(--accent)] disabled:opacity-60"
          >
            <RefreshCw
              size={14}
              strokeWidth={1.8}
              aria-hidden="true"
              className={refreshing ? "animate-spin text-[var(--ink)]" : "text-[var(--ink)]"}
            />
            <span>{refreshing ? "Refreshing..." : "Refresh overview"}</span>
          </button>
        </div>
      </div>

      {/* Four KPI Cards */}
      <section aria-label="Operational Coverage Metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricReadout
          label="Pilot Companies"
          value={`${data.pilot_company_count} / ${data.target_pilot_company_count}`}
          tone="teal"
          accentColor="gold"
          iconSize="lg"
          layout="label-top"
          hint={`Across ${data.supported_industries.length} target industries`}
          icon={<Factory size={22} strokeWidth={1.7} aria-hidden="true" />}
        />
        <MetricReadout
          label="Product Coverage"
          value={data.product_coverage.total_products}
          tone="emerald"
          accentColor="emerald"
          iconSize="lg"
          layout="label-top"
          hint={`${data.product_coverage.verified_count} verified · ${data.product_coverage.disclosed_count} disclosed`}
          icon={<Layers size={22} strokeWidth={1.7} aria-hidden="true" />}
        />
        <MetricReadout
          label="Components & BOM Items"
          value={data.component_coverage.total_components}
          tone="amber"
          accentColor="cyan"
          iconSize="lg"
          layout="label-top"
          hint={`${data.component_coverage.manufacturing_procurement_boms} procurement BOM · ${data.component_coverage.formulation_composition_boms} formulation BOM`}
          icon={<Box size={22} strokeWidth={1.7} aria-hidden="true" />}
        />
        <MetricReadout
          label="Facility Coverage"
          value={data.facility_coverage.total_facilities}
          tone="amber"
          accentColor="magenta"
          iconSize="lg"
          layout="label-top"
          hint={`${data.facility_coverage.manufacturing_or_processing_facilities} mfg · ${data.facility_coverage.headquarters_legal_facilities} HQ · ${data.facility_coverage.distribution_facilities} dist`}
          icon={<Warehouse size={22} strokeWidth={1.7} aria-hidden="true" />}
        />
      </section>

      {/* Two Side-by-Side Panels */}
      <section className="grid gap-5 lg:grid-cols-2">
        {/* Left Panel: Four-Industry Pilot Coverage */}
        <div className="nb-panel p-5">
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-2.5 border-b-2 border-[var(--ink)] pb-3">
              <TrendingUp
                size={18}
                strokeWidth={1.8}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[var(--ink)]"
              />
              <div>
                <h2 className="font-display m-0 text-sm font-bold tracking-wider text-[var(--ink)] uppercase">
                  Four-Industry Pilot Coverage
                </h2>
                <p className="mt-1 mb-0 text-xs text-[var(--ink-soft)]">
                  Actual pilot company, finished product, and component counts per industry
                </p>
              </div>
            </div>

            <div className="nb-well overflow-x-auto">
              {industryRows.length === 0 ? (
                <EmptyState title="No industry coverage rows" message="No pilot industry summaries returned." />
              ) : (
                <table className="w-full border-collapse text-left text-xs">
                  <caption className="sr-only">Industry Coverage Summary</caption>
                  <thead>
                    <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold uppercase tracking-wide text-[var(--ink)]">
                      <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                        Industry
                      </th>
                      <th scope="col" className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        Pilot Firms
                      </th>
                      <th scope="col" className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        Products
                      </th>
                      <th scope="col" className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        Components
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ink)]/20 bg-[var(--surface)]">
                    {industryRows.map((row) => (
                      <tr key={row.industry} className="transition-colors hover:bg-[var(--surface-alt)]">
                        <td className="px-3.5 py-2.5 align-middle">
                          <IndustryBadge industry={row.industry} />
                        </td>
                        <td className="px-3.5 py-2.5 text-right align-middle font-mono font-bold text-[var(--ink)] tabular-nums">
                          {row.actualCompanies} / {row.targetCompanies}
                        </td>
                        <td className="px-3.5 py-2.5 text-right align-middle font-mono font-bold text-[var(--ink)] tabular-nums">
                          {row.products}
                        </td>
                        <td className="px-3.5 py-2.5 text-right align-middle font-mono font-bold text-[var(--ink)] tabular-nums">
                          {row.components}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>

        {/* Right Panel: Relationship Provenance & Facility Audit */}
        <div className="nb-panel p-5">
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="flex items-start gap-2.5 border-b-2 border-[var(--ink)] pb-3">
              <Share2
                size={18}
                strokeWidth={1.8}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[var(--ink)]"
              />
              <div>
                <h2 className="font-display m-0 text-sm font-bold tracking-wider text-[var(--ink)] uppercase">
                  Relationship Provenance &amp; Facility Audit
                </h2>
                <p className="mt-1 mb-0 text-xs text-[var(--ink-soft)]">
                  {data.relationship_evidence_counts.evidence_backed_total} real evidence-backed links
                  kept distinct from {data.relationship_evidence_counts.scenario_only_count} scenario-only pathway
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="nb-tile flex items-center justify-between px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <FileText size={15} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
                  <EvidenceStatusBadge status="disclosed" />
                </div>
                <span className="border-b-[3px] border-[var(--risk-moderate)] font-mono text-lg font-bold tabular-nums text-[var(--ink)]">
                  {data.relationship_evidence_counts.disclosed_count}
                </span>
              </div>

              <div className="nb-tile flex items-center justify-between px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={15} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
                  <EvidenceStatusBadge status="verified" />
                </div>
                <span className="border-b-[3px] border-[var(--risk-low)] font-mono text-lg font-bold tabular-nums text-[var(--ink)]">
                  {data.relationship_evidence_counts.verified_count}
                </span>
              </div>

              <div className="nb-tile flex items-center justify-between px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <Users size={15} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
                  <EvidenceStatusBadge status="candidate" />
                </div>
                <span className="border-b-[3px] border-[var(--risk-high)] font-mono text-lg font-bold tabular-nums text-[var(--ink)]">
                  {data.relationship_evidence_counts.candidate_count}
                </span>
              </div>

              <div className="nb-tile flex items-center justify-between px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <FlaskConical size={15} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
                  <EvidenceStatusBadge status="scenario-only" />
                </div>
                <span className="border-b-[3px] border-[var(--accent-2)] font-mono text-lg font-bold tabular-nums text-[var(--ink)]">
                  {data.relationship_evidence_counts.scenario_only_count}
                </span>
              </div>
            </div>

            <div className="nb-well grid divide-y divide-[var(--ink)]/20 text-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="px-4 py-3">
                <div className="font-semibold text-[var(--ink-muted)]">Manufacturing sites</div>
                <div className="mt-1 font-mono text-base font-bold text-[var(--ink)] tabular-nums">
                  {data.facility_coverage.manufacturing_or_processing_facilities}
                </div>
              </div>
              <div className="px-4 py-3">
                <div className="font-semibold text-[var(--ink-muted)]">HQ / legal addresses</div>
                <div className="mt-1 font-mono text-base font-bold text-[var(--ink)] tabular-nums">
                  {data.facility_coverage.headquarters_legal_facilities}
                </div>
              </div>
              <div className="px-4 py-3">
                <div className="font-semibold text-[var(--ink-muted)]">Unknown facility capacity</div>
                <div className="mt-1 font-mono text-base font-bold text-[var(--ink)] tabular-nums">
                  {data.facility_coverage.facilities_with_unknown_capacity} /{" "}
                  {data.facility_coverage.total_facilities}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width Pilot Company & Facility Registry */}
      <section
        aria-label="Pilot Company & Facility Directory"
        className="nb-panel flex flex-col gap-4 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--ink)] pb-3">
          <div className="flex items-start gap-2.5">
            <Database
              size={18}
              strokeWidth={1.8}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-[var(--ink)]"
            />
            <div>
              <h2 className="font-display m-0 text-sm font-bold tracking-wider text-[var(--ink)] uppercase">
                Pilot Company &amp; Facility Registry
              </h2>
              <p className="mt-1 mb-0 text-xs text-[var(--ink-soft)]">
                Separates verified manufacturing capacity locations from legal headquarters across the pilot cohort
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <label htmlFor="op-co-search" className="sr-only">
                Search
              </label>
              <Search
                size={14}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <input
                id="op-co-search"
                type="search"
                value={companySearch}
                onChange={(e) => {
                  setCompanySearch(e.target.value);
                  setCompanyPage(1);
                }}
                placeholder="Company ID, name, or country..."
                className="nb-input h-9 w-full min-w-[235px] max-w-[270px] pr-3 pl-8 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
              />
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="op-co-ind" className="text-xs font-semibold text-[var(--ink-soft)]">
                Industry
              </label>
              <select
                id="op-co-ind"
                value={companyIndustry}
                onChange={(e) => {
                  setCompanyIndustry(e.target.value);
                  setCompanyPage(1);
                }}
                className="nb-input h-9 px-3 text-xs text-[var(--ink)]"
              >
                {INDUSTRY_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {companiesLoading ? (
          <LoadingSkeleton rows={3} label="Loading pilot companies..." />
        ) : (
          <>
            <div className="nb-well overflow-x-auto">
              {pagedCompanies.length === 0 ? (
                <EmptyState
                  title="No matching pilot companies"
                  message="Adjust industry or search filter to inspect pilot firm facility separation."
                />
              ) : (
                <table className="w-full border-collapse text-left text-xs">
                  <caption className="sr-only">Operational Pilot Companies</caption>
                  <thead>
                    <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold uppercase tracking-wide text-[var(--ink)]">
                      <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                        Company
                      </th>
                      <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                        Industry
                      </th>
                      <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                        Structural Link
                      </th>
                      <th scope="col" className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        Facilities (Mfg / HQ / Dist)
                      </th>
                      <th scope="col" className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        Real Links (Disc / Cand)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ink)]/20 bg-[var(--surface)]">
                    {pagedCompanies.map((r) => (
                      <tr key={r.company_id} className="transition-colors hover:bg-[var(--surface-alt)]">
                        <td className="px-3.5 py-2.5 align-middle">
                          <div className="font-bold text-[var(--ink)]">{r.official_name}</div>
                          <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                            {r.company_id} · {r.country}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 align-middle">
                          <IndustryBadge industry={r.industry} />
                        </td>
                        <td className="px-3.5 py-2.5 align-middle">
                          {r.structural_company_id ? (
                            <StatusBadge label={`Matched: ${r.structural_company_id}`} variant="emerald" />
                          ) : (
                            <StatusBadge label="Operational Only" variant="neutral" />
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right align-middle font-mono tabular-nums text-[var(--ink)]">
                          <span className="font-bold text-[var(--ink)]">
                            {r.manufacturing_facility_count} mfg
                          </span>
                          <span className="text-[var(--ink-muted)]"> · </span>
                          <span>{r.headquarters_facility_count} HQ</span>
                          {r.distribution_facility_count > 0 ? (
                            <span className="text-[var(--ink-muted)]">
                              {` · ${r.distribution_facility_count} dist`}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3.5 py-2.5 text-right align-middle font-mono font-semibold text-[var(--ink)] tabular-nums">
                          {r.disclosed_outgoing_relationships} disc ·{" "}
                          {r.candidate_outgoing_relationships} cand
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <TablePagination
              page={safeCompanyPage}
              pageSize={10}
              totalItems={filteredCompanies.length}
              onPageChange={setCompanyPage}
              entityLabel="companies"
              variant="executive"
            />
          </>
        )}
      </section>
    </div>
  );
}
