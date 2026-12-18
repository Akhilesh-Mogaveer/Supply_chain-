import { useCallback, useEffect, useState } from "react";
import { sccsApi } from "../../api/client";
import type {
  CombinedCompanyComparison,
  ComparisonClassification,
  ComponentCombinedExposureItem,
  MappingStatus,
} from "../../types/combined";
import type {
  CatalogComponentItem,
  IndustryType,
  OperationalCompanyItem,
  OperationalScenarioValidationData,
} from "../../types/operational";
import type { CombinedTab, ConsoleTab, OperationalTab } from "../../types/sccs";
import { ErrorState, LoadingSkeleton, UnavailableState } from "../common/AsyncStates";
import { DataTable, FilterBar, type DataTableColumn } from "../common/DataTable";
import {
  ComparisonClassificationBadge,
  EvidenceStatusBadge,
  IndustryBadge,
  MappingStatusBadge,
  OperationalExposureBadge,
  StructuralExposureBadge,
} from "../common/OperationalBadges";
import { ProvenancePanel, ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { StatusBadge } from "../common/StatusBadge";

const INDUSTRY_FILTER_OPTIONS = [
  { label: "All 4 industries", value: "" },
  { label: "Electronics", value: "electronics" },
  { label: "Automotive", value: "automotive" },
  { label: "Pharmaceuticals", value: "pharmaceuticals" },
  { label: "Food & Agriculture", value: "food_agriculture" },
];

export function OperationalCompaniesFoundationView() {
  const [items, setItems] = useState<OperationalCompanyItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [industry, setIndustry] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRows = useCallback((ind: string, q: string, signal?: AbortSignal) => {
    return sccsApi
      .getOperationalCompanies(
        {
          industry: (ind || undefined) as IndustryType | undefined,
          search: q || undefined,
          limit: 50,
          offset: 0,
        },
        signal
      )
      .then((res) => {
        if (res.data) {
          setItems(res.data.items);
          setTotalCount(res.data.total_count);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError((err as Error)?.message ?? "Failed to load operational companies");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchRows(industry, search, controller.signal);
    return () => controller.abort();
  }, [industry, search, fetchRows]);

  const cols: DataTableColumn<OperationalCompanyItem>[] = [
    {
      key: "name",
      header: "Company",
      render: (r) => (
        <div>
          <div className="font-medium text-slate-100">{r.official_name}</div>
          <div className="font-mono text-[11px] text-[#7C8CA4]">{r.company_id} · {r.country}</div>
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
      header: "Facilities (Mfg / HQ)",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">
          {r.manufacturing_facility_count} mfg · {r.headquarters_facility_count} HQ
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
    <div className="flex flex-col gap-4">
      <FilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setLoading(true);
          setError(null);
          setSearch(val);
        }}
        searchPlaceholder="Company ID or name..."
        selects={[
          {
            id: "op-co-ind",
            label: "Industry",
            value: industry,
            onChange: (val) => {
              setLoading(true);
              setError(null);
              setIndustry(val);
            },
            options: INDUSTRY_FILTER_OPTIONS,
          },
        ]}
        actions={
          <span className="font-mono text-xs text-[#7C8CA4] tabular-nums">
            Showing {items.length} of {totalCount} companies
          </span>
        }
      />
      {loading ? <LoadingSkeleton rows={3} label="Loading pilot companies..." /> : null}
      {error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true);
            void fetchRows(industry, search);
          }}
        />
      ) : null}
      {!loading && !error ? (
        <DataTable caption="Operational Pilot Companies" columns={cols} rows={items} rowKey={(r) => r.company_id} />
      ) : null}
    </div>
  );
}

export function OperationalCatalogFoundationView() {
  const [components, setComponents] = useState<CatalogComponentItem[]>([]);
  const [counts, setCounts] = useState({ products: 0, components: 0, formBom: 0, procBom: 0 });
  const [industry, setIndustry] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRows = useCallback((ind: string, signal?: AbortSignal) => {
    return sccsApi
      .getOperationalCatalog(
        {
          industry: (ind || undefined) as IndustryType | undefined,
          include_scenario: false,
        },
        signal
      )
      .then((res) => {
        if (res.data) {
          setComponents(res.data.components);
          setCounts({
            products: res.data.product_count,
            components: res.data.component_count,
            formBom: res.data.formulation_composition_count,
            procBom: res.data.manufacturing_procurement_bom_count,
          });
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError((err as Error)?.message ?? "Failed to load catalog");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchRows(industry, controller.signal);
    return () => controller.abort();
  }, [industry, fetchRows]);

  const cols: DataTableColumn<CatalogComponentItem>[] = [
    {
      key: "name",
      header: "Component / API",
      render: (r) => (
        <div>
          <div className="font-medium text-slate-100">{r.component_name}</div>
          <div className="font-mono text-[11px] text-[#7C8CA4]">{r.component_id}</div>
        </div>
      ),
    },
    {
      key: "industry",
      header: "Industry",
      render: (r) => <IndustryBadge industry={r.industry} />,
    },
    {
      key: "category",
      header: "Category",
      render: (r) => <span className="text-xs text-[#A8B5C8]">{r.component_category}</span>,
    },
    {
      key: "unit",
      header: "Unit",
      render: (r) => <span className="font-mono text-xs">{r.unit_of_measure}</span>,
    },
    {
      key: "status",
      header: "Evidence",
      render: (r) => <EvidenceStatusBadge status={r.evidence_status} />,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <FilterBar
        selects={[
          {
            id: "op-cat-ind",
            label: "Industry",
            value: industry,
            onChange: (val) => {
              setLoading(true);
              setError(null);
              setIndustry(val);
            },
            options: INDUSTRY_FILTER_OPTIONS,
          },
        ]}
        actions={
          <span className="font-mono text-xs text-[#7C8CA4] tabular-nums">
            {counts.products} products · {counts.components} components · {counts.procBom} procurement BOM · {counts.formBom} formulation BOM
          </span>
        }
      />
      {loading ? <LoadingSkeleton rows={3} label="Loading product and component catalog..." /> : null}
      {error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true);
            void fetchRows(industry);
          }}
        />
      ) : null}
      {!loading && !error ? (
        <DataTable caption="Component Catalog" columns={cols} rows={components} rowKey={(r) => r.component_id} />
      ) : null}
    </div>
  );
}

export function OperationalQualityFoundationView() {
  const [validation, setValidation] = useState<OperationalScenarioValidationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    sccsApi
      .validateOperationalScenarios({}, controller.signal)
      .then((res) => {
        if (res.data) {
          setValidation(res.data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError((err as Error)?.message ?? "Failed to validate scenario consistency");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  if (loading) return <LoadingSkeleton rows={3} label="Auditing scenario pathways and data quality..." />;
  if (error || !validation) {
    return <ErrorState message={error ?? "Scenario validation response empty"} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <ScenarioWarningBanner />
      <ProvenancePanel
        title="Scenario Pathway Consistency Audit"
        subtitle={`${validation.valid_pathway_count} valid · ${validation.invalid_pathway_count} invalid · ${validation.component_mismatch_count} component mismatch(es) · ${validation.unit_mismatch_count} unit mismatch(es)`}
        rows={validation.pathways.map((p) => ({
          label: `${p.component_name} (${p.period})`,
          detail: `Suppliers [${p.supplier_ids.join(", ")}] -> Buyers [${p.buyer_ids.join(", ")}] · Unit: ${p.unit}`,
          statusNode: <StatusBadge label={p.provenance_label} variant="iris" />,
        }))}
        warnings={validation.warnings}
      />
    </div>
  );
}

export function CombinedExposureFoundationView({
  mode = "exposure",
}: {
  mode?: "exposure" | "mapping" | "traceability";
}) {
  const [rows, setRows] = useState<CombinedCompanyComparison[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState("");
  const [classification, setClassification] = useState("");
  const [mappingStatus, setMappingStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRows = useCallback(
    (q: string, cls: string, mStatus: string, signal?: AbortSignal) => {
      return sccsApi
        .getCombinedExposure(
          {
            search: q || undefined,
            classification: (cls || undefined) as ComparisonClassification | undefined,
            mapping_status: (mStatus || undefined) as MappingStatus | undefined,
            include_scenario: false,
            limit: 40,
            offset: 0,
          },
          signal
        )
        .then((res) => {
          if (res.data) {
            setRows(res.data.items);
            setTotalCount(res.data.total_count);
            setError(null);
          }
        })
        .catch((err: unknown) => {
          if ((err as { name?: string })?.name === "AbortError") return;
          setError((err as Error)?.message ?? "Failed to load combined exposure table");
        })
        .finally(() => setLoading(false));
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchRows(search, classification, mappingStatus, controller.signal);
    return () => controller.abort();
  }, [search, classification, mappingStatus, fetchRows]);

  const cols: DataTableColumn<CombinedCompanyComparison>[] = [
    {
      key: "entity",
      header: "Reconciled Entity",
      render: (r) => (
        <div>
          <div className="font-medium text-slate-100">{r.display_name}</div>
          <div className="font-mono text-[11px] text-[#7C8CA4]">{r.canonical_entity_id}</div>
        </div>
      ),
    },
    {
      key: "mapping",
      header: "Mapping",
      render: (r) => <MappingStatusBadge status={r.entity_mapping.mapping_status} />,
    },
    {
      key: "structural",
      header: "Structural",
      render: (r) => (
        <StructuralExposureBadge
          present={r.structural_exposure !== null}
          category={r.structural_exposure?.criticality_category}
        />
      ),
    },
    {
      key: "operational",
      header: "Operational",
      render: (r) =>
        r.operational_exposure ? (
          <OperationalExposureBadge
            hasExposure={r.operational_exposure.has_real_operational_exposure}
            tier={r.operational_exposure.relationship_evidence_tier}
          />
        ) : (
          <UnavailableState label="Outside Pilot" />
        ),
    },
    {
      key: "classification",
      header: "Classification",
      render: (r) => <ComparisonClassificationBadge classification={r.comparison_classification} />,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <FilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setLoading(true);
          setError(null);
          setSearch(val);
        }}
        searchPlaceholder="Search ID or company..."
        selects={[
          {
            id: "comb-cls",
            label: "Classification",
            value: classification,
            onChange: (val) => {
              setLoading(true);
              setError(null);
              setClassification(val);
            },
            options: [
              { label: "All classifications", value: "" },
              { label: "Structural + Operational", value: "structural_and_operational_exposure" },
              { label: "Structural Only", value: "structural_exposure_only" },
              { label: "Operational Only", value: "operational_exposure_only" },
              { label: "Insufficient Operational", value: "insufficient_operational_evidence" },
              { label: "Insufficient Structural", value: "insufficient_structural_evidence" },
              { label: "No Detected Exposure", value: "no_detected_exposure_in_available_data" },
            ],
          },
          {
            id: "comb-map",
            label: "Mapping Status",
            value: mappingStatus,
            onChange: (val) => {
              setLoading(true);
              setError(null);
              setMappingStatus(val);
            },
            options: [
              { label: "All mapping statuses", value: "" },
              { label: "Matched", value: "matched" },
              { label: "Unmatched", value: "unmatched" },
              { label: "Ambiguous", value: "ambiguous" },
              { label: "Requires Review", value: "requires_review" },
            ],
          },
        ]}
        actions={
          <span className="font-mono text-xs text-[#7C8CA4] tabular-nums">
            Mode: {mode} · {rows.length} of {totalCount} entities
          </span>
        }
      />
      {loading ? <LoadingSkeleton rows={3} label="Loading reconciled entities..." /> : null}
      {error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true);
            void fetchRows(search, classification, mappingStatus);
          }}
        />
      ) : null}
      {!loading && !error ? (
        <DataTable
          caption="Structural vs Operational Exposure"
          columns={cols}
          rows={rows}
          rowKey={(r) => r.canonical_entity_id}
        />
      ) : null}
    </div>
  );
}

export function CombinedComponentsFoundationView() {
  const [items, setItems] = useState<ComponentCombinedExposureItem[]>([]);
  const [limitedOnly, setLimitedOnly] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    sccsApi
      .getCombinedComponents({ limited_alternatives_only: limitedOnly, include_scenario: false }, controller.signal)
      .then((res) => {
        if (res.data) {
          setItems(res.data.items);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError((err as Error)?.message ?? "Failed to load component alternatives");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [limitedOnly]);

  const cols: DataTableColumn<ComponentCombinedExposureItem>[] = [
    {
      key: "component",
      header: "Component",
      render: (r) => (
        <div>
          <div className="font-medium text-slate-100">{r.component_name}</div>
          <div className="font-mono text-[11px] text-[#7C8CA4]">{r.component_id}</div>
        </div>
      ),
    },
    {
      key: "industry",
      header: "Industry",
      render: (r) => <IndustryBadge industry={r.industry} />,
    },
    {
      key: "alts",
      header: "Qualified Alternatives",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">
          {r.eligible_qualified_alternatives_count} qualified · {r.conditionally_eligible_alternatives_count} conditional
        </span>
      ),
    },
    {
      key: "reason",
      header: "Scarcity Assessment",
      render: (r) => <span className="text-xs text-[#A8B5C8]">{r.alternative_scarcity_reason}</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between rounded-xl border border-seam bg-carbon px-4 py-3 text-xs">
        <label className="inline-flex cursor-pointer items-center gap-2 text-slate-200">
          <input
            type="checkbox"
            checked={limitedOnly}
            onChange={(e) => {
              setLoading(true);
              setError(null);
              setLimitedOnly(e.target.checked);
            }}
            className="accent-teal-400"
          />
          <span>Show only components with zero verified qualified alternatives</span>
        </label>
        <span className="font-mono text-[#7C8CA4] tabular-nums">{items.length} component(s)</span>
      </div>
      {loading ? <LoadingSkeleton rows={3} label="Loading component alternatives..." /> : null}
      {error ? <ErrorState message={error} /> : null}
      {!loading && !error ? (
        <DataTable caption="Component Alternative Scarcity" columns={cols} rows={items} rowKey={(r) => r.component_id} />
      ) : null}
    </div>
  );
}

export function PhaseO7RoadmapPanel({
  title,
  description,
  backingEndpoint,
  overviewTab,
  onNavigateTab,
}: {
  tabId: OperationalTab | CombinedTab;
  title: string;
  description: string;
  backingEndpoint: string;
  overviewTab: ConsoleTab;
  onNavigateTab: (tab: ConsoleTab) => void;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <StatusBadge label="Phase O7.1 Route & API Foundation" variant="iris" />
        <span className="font-mono text-xs text-[#7C8CA4]">{backingEndpoint}</span>
      </div>
      <div>
        <h2 className="m-0 font-display text-base font-medium text-slate-100">{title}</h2>
        <p className="mt-1.5 mb-0 max-w-2xl text-xs leading-relaxed text-[#A8B5C8]">
          {description}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onNavigateTab(overviewTab)}
          className="inline-flex h-8 items-center rounded-lg bg-teal-400 px-3 text-xs font-medium text-abyss transition-colors hover:bg-teal-300"
        >
          Return to live overview
        </button>
      </div>
    </section>
  );
}
