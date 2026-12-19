import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { sccsApi } from "../../api/client";
import { SUPPLYSIGHT_ASSETS } from "../../constants/assets";
import type {
  IndustryType,
  OperationalCompanyItem,
  OperationalOverviewData,
} from "../../types/operational";
import type { ConsoleTab } from "../../types/sccs";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { DataTable, FilterBar, type DataTableColumn } from "../common/DataTable";
import { MetricReadout } from "../common/KpiCard";
import {
  EvidenceStatusBadge,
  IndustryBadge,
  MeasurementStatusBadge,
} from "../common/OperationalBadges";
import { ProvenancePanel, ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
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

  const industryColumns: DataTableColumn<IndustryTableRow>[] = [
    {
      key: "industry",
      header: "Industry",
      render: (r) => <IndustryBadge industry={r.industry} />,
    },
    {
      key: "companies",
      header: "Pilot Firms",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">
          {r.actualCompanies} / {r.targetCompanies}
        </span>
      ),
    },
    {
      key: "products",
      header: "Products",
      align: "right",
      render: (r) => <span className="font-mono tabular-nums">{r.products}</span>,
    },
    {
      key: "components",
      header: "Components",
      align: "right",
      render: (r) => <span className="font-mono tabular-nums">{r.components}</span>,
    },
  ];

  const companyColumns: DataTableColumn<OperationalCompanyItem>[] = [
    {
      key: "name",
      header: "Company",
      render: (r) => (
        <div>
          <div className="font-medium text-slate-100">{r.official_name}</div>
          <div className="font-mono text-[11px] text-slate-400">
            {r.company_id} · {r.country}
          </div>
        </div>
      ),
    },
    {
      key: "industry",
      header: "Industry",
      render: (r) => <IndustryBadge industry={r.industry} />,
    },
    {
      key: "mapping",
      header: "Structural Link",
      render: (r) =>
        r.structural_company_id ? (
          <StatusBadge label={`Matched: ${r.structural_company_id}`} variant="emerald" />
        ) : (
          <StatusBadge label="Operational Only" variant="neutral" />
        ),
    },
    {
      key: "facilities",
      header: "Facilities (Mfg / HQ / Dist)",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">
          <span className="text-emerald-300">{r.manufacturing_facility_count} mfg</span>
          {" · "}
          <span className="text-slate-300">{r.headquarters_facility_count} HQ</span>
          {r.distribution_facility_count > 0 ? ` · ${r.distribution_facility_count} dist` : ""}
        </span>
      ),
    },
    {
      key: "rels",
      header: "Real Links (Disc / Cand)",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">
          {r.disclosed_outgoing_relationships} disc · {r.candidate_outgoing_relationships} cand
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Header status & refresh strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label={`Phase ${data.phase} Operational Engine`} variant="teal" />
          <StatusBadge
            label={`Scenario validation: ${data.scenario_consistency.validation_status}`}
            variant={data.scenario_consistency.is_valid ? "emerald" : "crimson"}
          />
          <StatusBadge
            label={`Quality check: ${data.data_quality.overall_status}`}
            variant={
              data.data_quality.total_scenario_contamination_errors === 0 ? "emerald" : "crimson"
            }
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onNavigateTab ? (
            <button
              type="button"
              onClick={() => onNavigateTab("op_relationships")}
              className="inline-flex h-8 items-center rounded-lg border border-seam-strong bg-carbon px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-[#F5B841]"
            >
              Explore supply relationships
            </button>
          ) : null}
          <button
            type="button"
            disabled={refreshing}
            onClick={() => handleRefresh(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-seam-strong bg-basalt px-3 text-xs font-medium text-slate-200 transition-colors hover:border-[#D99B38] disabled:opacity-60"
          >
            <RefreshCw
              size={13}
              strokeWidth={1.5}
              aria-hidden="true"
              className={refreshing ? "animate-spin text-[#F5B841]" : "text-slate-400"}
            />
            <span>{refreshing ? "Refreshing..." : "Refresh overview"}</span>
          </button>
        </div>
      </div>

      <ScenarioWarningBanner
        title="Operational Evidence vs. Scenario Boundary"
        message="Real disclosed, verified, and candidate supply records remain strictly separated from scenario-only stress-test inputs. Missing physical inventory, capacity, and buyer demand measurements stay explicitly marked unavailable rather than being defaulted to zero."
        compact
      />

      {/* Core Coverage KPIs */}
      <section aria-label="Operational Coverage Metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricReadout
          label="Pilot Companies"
          value={`${data.pilot_company_count} / ${data.target_pilot_company_count}`}
          tone="teal"
          hint={`Across ${data.supported_industries.length} target industries`}
        />
        <MetricReadout
          label="Product Coverage"
          value={data.product_coverage.total_products}
          tone="emerald"
          hint={`${data.product_coverage.verified_count} verified · ${data.product_coverage.disclosed_count} disclosed`}
        />
        <MetricReadout
          label="Components & BOM Items"
          value={data.component_coverage.total_components}
          hint={`${data.component_coverage.manufacturing_procurement_boms} procurement BOM · ${data.component_coverage.formulation_composition_boms} formulation BOM`}
        />
        <MetricReadout
          label="Facility Coverage"
          value={data.facility_coverage.total_facilities}
          tone="amber"
          hint={`${data.facility_coverage.manufacturing_or_processing_facilities} mfg · ${data.facility_coverage.headquarters_legal_facilities} HQ · ${data.facility_coverage.distribution_facilities} dist`}
        />
      </section>

      {/* Industry Coverage Matrix & Provenance / Facility Summary */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-xl border border-[#1A335C] bg-[#0B1931] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="m-0 font-display text-sm font-medium text-[#F8F4EA]">
                Four-Industry Pilot Coverage
              </h2>
              <p className="mt-1 mb-0 text-xs text-[#879AB8]">
                Actual pilot company, finished product, and component counts per industry
              </p>
            </div>
            <img
              src={SUPPLYSIGHT_ASSETS.manufacturing.semiconductor}
              alt="Semiconductor and four-industry manufacturing"
              className="hidden h-10 w-16 shrink-0 rounded-md border border-[#284C85] object-cover sm:block"
            />
          </div>
          <DataTable
            caption="Industry Coverage Summary"
            columns={industryColumns}
            rows={industryRows}
            rowKey={(r) => r.industry}
          />
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#1A335C] bg-[#0B1931] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="m-0 font-display text-sm font-medium text-[#F8F4EA]">
                Relationship Provenance &amp; Facility Audit
              </h2>
              <p className="mt-1 mb-0 text-xs text-[#879AB8]">
                {data.relationship_evidence_counts.evidence_backed_total} real evidence-backed links
                kept distinct from {data.relationship_evidence_counts.scenario_only_count} scenario-only pathway
              </p>
            </div>
            <img
              src={SUPPLYSIGHT_ASSETS.logistics.smartWarehousing}
              alt="Smart warehousing and inventory verification posture"
              className="hidden h-10 w-16 shrink-0 rounded-md border border-[#284C85] object-cover sm:block"
            />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-lg border border-seam bg-basalt px-3.5 py-2.5">
              <EvidenceStatusBadge status="disclosed" />
              <span className="font-mono text-base font-medium tabular-nums text-[#F5B841]">
                {data.relationship_evidence_counts.disclosed_count}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-seam bg-basalt px-3.5 py-2.5">
              <EvidenceStatusBadge status="verified" />
              <span className="font-mono text-base font-medium tabular-nums text-emerald-300">
                {data.relationship_evidence_counts.verified_count}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-seam bg-basalt px-3.5 py-2.5">
              <EvidenceStatusBadge status="candidate" />
              <span className="font-mono text-base font-medium tabular-nums text-amber-300">
                {data.relationship_evidence_counts.candidate_count}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-amber-400/25 bg-amber-400/[0.06] px-3.5 py-2.5">
              <EvidenceStatusBadge status="scenario-only" />
              <span className="font-mono text-base font-medium tabular-nums text-amber-300">
                {data.relationship_evidence_counts.scenario_only_count}
              </span>
            </div>
          </div>

          <div className="grid gap-2.5 rounded-lg border border-seam bg-basalt p-3.5 text-xs sm:grid-cols-3">
            <div>
              <div className="text-slate-400">Manufacturing sites</div>
              <div className="mt-0.5 font-mono text-sm font-medium text-emerald-300 tabular-nums">
                {data.facility_coverage.manufacturing_or_processing_facilities}
              </div>
            </div>
            <div>
              <div className="text-slate-400">HQ / legal addresses</div>
              <div className="mt-0.5 font-mono text-sm font-medium text-slate-200 tabular-nums">
                {data.facility_coverage.headquarters_legal_facilities}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Unknown facility capacity</div>
              <div className="mt-0.5 font-mono text-sm font-medium text-amber-300 tabular-nums">
                {data.facility_coverage.facilities_with_unknown_capacity} / {data.facility_coverage.total_facilities}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Integrated Pilot Company & Facility Directory (consolidated from standalone Company & Facility Explorer) */}
      <section
        aria-label="Pilot Company & Facility Directory"
        className="flex flex-col gap-3 rounded-lg border border-seam bg-carbon p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="m-0 font-display text-sm font-medium text-slate-100">
              Pilot Company &amp; Facility Registry
            </h2>
            <p className="mt-1 mb-0 text-xs text-slate-400">
              Separates verified manufacturing capacity locations from legal headquarters across the pilot cohort
            </p>
          </div>
        </div>

        <FilterBar
          searchValue={companySearch}
          onSearchChange={(val) => {
            setCompanySearch(val);
            setCompanyPage(1);
          }}
          searchPlaceholder="Company ID, name, or country..."
          selects={[
            {
              id: "op-co-ind",
              label: "Industry",
              value: companyIndustry,
              onChange: (val) => {
                setCompanyIndustry(val);
                setCompanyPage(1);
              },
              options: INDUSTRY_FILTER_OPTIONS,
            },
          ]}
        />

        {companiesLoading ? (
          <LoadingSkeleton rows={3} label="Loading pilot companies..." />
        ) : (
          <>
            <DataTable
              caption="Operational Pilot Companies"
              columns={companyColumns}
              rows={pagedCompanies}
              rowKey={(r) => r.company_id}
              emptyTitle="No matching pilot companies"
              emptyMessage="Adjust industry or search filter to inspect pilot firm facility separation."
            />
            <TablePagination
              page={safeCompanyPage}
              pageSize={10}
              totalItems={filteredCompanies.length}
              onPageChange={setCompanyPage}
              entityLabel="companies"
            />
          </>
        )}
      </section>

      {/* Real Operational Measurement Availability & Scenario Validation */}
      <ProvenancePanel
        title="Real Operational Measurement Availability & Scenario Validation"
        subtitle={`Scenario validation: ${data.scenario_consistency.valid_pathway_count} valid pathway(s), ${data.scenario_consistency.invalid_pathway_count} invalid pathway(s), ${data.scenario_consistency.error_count} error(s)`}
        rows={[
          {
            label: "Physical Component Inventory",
            detail: `${data.physical_inventory_availability.note} Real usable rows: ${data.physical_inventory_availability.real_usable_record_count}; Non-physical / USD excluded rows: ${data.physical_inventory_availability.real_non_physical_or_unknown_count}; Scenario rows: ${data.physical_inventory_availability.scenario_only_record_count}.`,
            statusNode: (
              <MeasurementStatusBadge
                status={data.physical_inventory_availability.availability_status}
              />
            ),
          },
          {
            label: "Supplier Quantitative Capacity",
            detail: `${data.supplier_capacity_availability.note} Known real records: ${data.supplier_capacity_availability.real_usable_record_count}; Unknown capability rows: ${data.supplier_capacity_availability.real_non_physical_or_unknown_count}; Scenario rows: ${data.supplier_capacity_availability.scenario_only_record_count}.`,
            statusNode: (
              <MeasurementStatusBadge
                status={data.supplier_capacity_availability.availability_status}
              />
            ),
          },
          {
            label: "Buyer Component Unit Demand",
            detail: `${data.buyer_demand_availability.note} Disclosed real schedules: ${data.buyer_demand_availability.real_usable_record_count}; Scenario demand rows: ${data.buyer_demand_availability.scenario_only_record_count}.`,
            statusNode: (
              <MeasurementStatusBadge status={data.buyer_demand_availability.availability_status} />
            ),
          },
          {
            label: "Scenario Consistency Validation",
            detail: `Validation status '${data.scenario_consistency.validation_status}' across ${data.scenario_consistency.pathway_count} total scenario pathway(s) (${data.scenario_consistency.warning_count} warning(s), ${data.data_quality.total_scenario_contamination_errors} contamination errors).`,
            statusNode: (
              <StatusBadge
                label={data.scenario_consistency.is_valid ? "Consistent" : "Invalid Pathways"}
                variant={data.scenario_consistency.is_valid ? "emerald" : "crimson"}
              />
            ),
          },
        ]}
        warnings={data.data_quality.warnings}
      />
    </div>
  );
}
