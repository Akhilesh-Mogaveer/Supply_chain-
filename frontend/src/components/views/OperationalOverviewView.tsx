import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { sccsApi } from "../../api/client";
import type { OperationalOverviewData } from "../../types/operational";
import type { ConsoleTab } from "../../types/sccs";
import { HorizontalBarChart, type BarDatum } from "../charts/HorizontalBarChart";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { DataTable, type DataTableColumn } from "../common/DataTable";
import { MetricReadout } from "../common/KpiCard";
import {
  EvidenceStatusBadge,
  IndustryBadge,
  MeasurementStatusBadge,
} from "../common/OperationalBadges";
import { INDUSTRY_LABELS } from "../common/badgeLabels";
import { ProvenancePanel, ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { StatusBadge } from "../common/StatusBadge";

interface OperationalOverviewViewProps {
  onNavigateTab: (tab: ConsoleTab) => void;
}

interface IndustryTableRow {
  industry: string;
  targetCompanies: number;
  actualCompanies: number;
  products: number;
  components: number;
}

export function OperationalOverviewView({ onNavigateTab }: OperationalOverviewViewProps) {
  const [data, setData] = useState<OperationalOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const handleRefresh = (forceRefresh = true) => {
    if (forceRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    void fetchOverview(forceRefresh);
  };

  useEffect(() => {
    const controller = new AbortController();
    void fetchOverview(false, controller.signal);
    return () => controller.abort();
  }, [fetchOverview]);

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

  const industryBarItems: BarDatum[] = industryRows.map((row) => ({
    id: row.industry,
    label: INDUSTRY_LABELS[row.industry as keyof typeof INDUSTRY_LABELS] ?? row.industry,
    value: row.actualCompanies,
    secondaryValue: row.components,
    subLabel: `${row.products} product(s)`,
    color: "#2DD4BF",
  }));

  const relationshipChartItems: BarDatum[] = [
    {
      id: "disclosed",
      label: "Disclosed (SEC EDGAR)",
      value: data.relationship_evidence_counts.disclosed_count,
      color: "#2DD4BF",
    },
    {
      id: "verified",
      label: "Verified Registry",
      value: data.relationship_evidence_counts.verified_count,
      color: "#10B981",
    },
    {
      id: "candidate",
      label: "Candidate (Structural Unverified)",
      value: data.relationship_evidence_counts.candidate_count,
      color: "#F59E0B",
    },
    {
      id: "scenario-only",
      label: "Scenario-Only (Segregated)",
      value: data.relationship_evidence_counts.scenario_only_count,
      color: "#818CF8",
    },
  ];

  const columns: DataTableColumn<IndustryTableRow>[] = [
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

  return (
    <div className="flex flex-col gap-6">
      {/* Header action bar + Provenance separation notice */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            label={`Phase ${data.phase} Operational Engine`}
            variant="teal"
          />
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
          <button
            type="button"
            onClick={() => onNavigateTab("op_companies")}
            className="inline-flex h-8 items-center rounded-lg border border-seam-strong bg-carbon px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-teal-300"
          >
            Browse 30 companies
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("op_catalog")}
            className="inline-flex h-8 items-center rounded-lg border border-seam-strong bg-carbon px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-teal-300"
          >
            Inspect product &amp; component catalog
          </button>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => handleRefresh(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-seam-strong bg-basalt px-3 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/40 disabled:opacity-60"
          >
            <RefreshCw
              size={13}
              strokeWidth={1.5}
              aria-hidden="true"
              className={refreshing ? "animate-spin text-teal-300" : "text-[#7C8CA4]"}
            />
            <span>{refreshing ? "Refreshing..." : "Refresh overview"}</span>
          </button>
        </div>
      </div>

      <ScenarioWarningBanner
        title="Operational Evidence vs. Scenario Boundary"
        message="Real disclosed, verified, and candidate supply records remain strictly separated from scenario-only stress-test inputs. Missing physical inventory, capacity, and buyer demand measurements stay explicitly marked unavailable rather than being defaulted to zero."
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

      {/* Industry Coverage Matrix + Relationship Evidence Distribution */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5">
          <div>
            <h2 className="m-0 font-display text-sm font-medium text-slate-100">
              Four-Industry Pilot Coverage
            </h2>
            <p className="mt-1 mb-0 text-xs text-[#7C8CA4]">
              Actual pilot company, finished product, and component counts per industry
            </p>
          </div>
          <DataTable
            caption="Industry Coverage Summary"
            columns={columns}
            rows={industryRows}
            rowKey={(r) => r.industry}
          />
          <HorizontalBarChart
            title="Companies & Components by Industry"
            subtitle="Primary bar = actual pilot companies; secondary = components"
            items={industryBarItems}
            secondaryLabel="Components"
          />
        </div>

        <div className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5">
          <div>
            <h2 className="m-0 font-display text-sm font-medium text-slate-100">
              Supplier Relationship Evidence &amp; Facility Audit
            </h2>
            <p className="mt-1 mb-0 text-xs text-[#7C8CA4]">
              {data.relationship_evidence_counts.evidence_backed_total} real evidence-backed links
              kept distinct from {data.relationship_evidence_counts.scenario_only_count} scenario-only pathway
            </p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-lg border border-seam bg-basalt px-3.5 py-2.5">
              <EvidenceStatusBadge status="disclosed" />
              <span className="font-mono text-base font-medium tabular-nums text-teal-300">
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
            <div className="flex items-center justify-between rounded-lg border border-indigo-400/25 bg-indigo-400/[0.06] px-3.5 py-2.5">
              <EvidenceStatusBadge status="scenario-only" />
              <span className="font-mono text-base font-medium tabular-nums text-indigo-300">
                {data.relationship_evidence_counts.scenario_only_count}
              </span>
            </div>
          </div>

          <HorizontalBarChart
            title="Relationship Provenance Distribution"
            subtitle="Recorded links by provenance class"
            items={relationshipChartItems}
          />

          <div className="grid gap-2.5 rounded-lg border border-seam bg-basalt p-3.5 text-xs sm:grid-cols-3">
            <div>
              <div className="text-[#7C8CA4]">Manufacturing sites</div>
              <div className="mt-0.5 font-mono text-sm font-medium text-emerald-300 tabular-nums">
                {data.facility_coverage.manufacturing_or_processing_facilities}
              </div>
            </div>
            <div>
              <div className="text-[#7C8CA4]">HQ / legal addresses</div>
              <div className="mt-0.5 font-mono text-sm font-medium text-slate-200 tabular-nums">
                {data.facility_coverage.headquarters_legal_facilities}
              </div>
            </div>
            <div>
              <div className="text-[#7C8CA4]">Unknown facility capacity</div>
              <div className="mt-0.5 font-mono text-sm font-medium text-amber-300 tabular-nums">
                {data.facility_coverage.facilities_with_unknown_capacity} / {data.facility_coverage.total_facilities}
              </div>
            </div>
          </div>
        </div>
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
