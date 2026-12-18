import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  FilterX,
  FlaskConical,
  History,
  Info,
  ShieldAlert,
} from "lucide-react";
import { sccsApi } from "../../api/client";
import { useOperationalSimulationSession } from "../../state/operationalSimulationSession";
import type {
  CombinedCompanyComparison,
  CombinedDataQualityReport,
  ComponentCombinedExposureItem,
} from "../../types/combined";
import type {
  EvidenceStatus,
  IndustryType,
  OperationalCatalogData,
  OperationalCompanyItem,
  OperationalOverviewData,
} from "../../types/operational";
import type { ConsoleTab } from "../../types/sccs";
import { HorizontalBarChart, type BarDatum } from "../charts/HorizontalBarChart";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  UnavailableState,
} from "../common/AsyncStates";
import { DataTable, type DataTableColumn } from "../common/DataTable";
import { MetricReadout } from "../common/KpiCard";
import {
  EvidenceStatusBadge,
  IndustryBadge,
  MeasurementStatusBadge,
} from "../common/OperationalBadges";
import { ProvenancePanel, ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { StatusBadge } from "../common/StatusBadge";
import { INDUSTRY_LABELS } from "../common/badgeLabels";

interface OperationalImpactViewProps {
  onNavigateTab: (tab: ConsoleTab) => void;
}

interface DependencySummaryRow {
  relationshipId: string;
  supplierId: string;
  supplierName: string;
  buyerId: string;
  buyerName: string;
  industry: IndustryType | "cross_industry" | "unknown";
  componentId: string | null;
  componentName: string | null;
  productId: string | null;
  productName: string | null;
  evidenceStatus: EvidenceStatus;
  relationshipType: string;
  provenanceNote: string | null;
  evidenceUrl: string | null;
  evidenceDate: string | null;
  isScenarioOnly: boolean;
}

interface IndustryBreakdownRow {
  industry: IndustryType;
  companies: number;
  disclosedSuppliers: number;
  candidateSuppliers: number;
  disclosedLinks: number;
  candidateLinks: number;
  products: number;
  components: number;
  physicalQuantification: string;
}

function formatNumber(value: number): string {
  return Number.isInteger(value)
    ? value.toLocaleString()
    : value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function formatQuantityUnit(
  value: number | null | undefined,
  unit: string | null | undefined
): string {
  if (value === null || value === undefined) return "Unknown / Unavailable";
  const u = unit?.trim();
  return u ? `${formatNumber(value)} ${u}` : formatNumber(value);
}

function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return null;
}

export function OperationalImpactView({ onNavigateTab }: OperationalImpactViewProps) {
  const { activeRun, sessionRuns, selectRun } = useOperationalSimulationSession();

  const [overview, setOverview] = useState<OperationalOverviewData | null>(null);
  const [companies, setCompanies] = useState<OperationalCompanyItem[]>([]);
  const [catalog, setCatalog] = useState<OperationalCatalogData | null>(null);
  const [exposureItems, setExposureItems] = useState<CombinedCompanyComparison[]>([]);
  const [combinedComponents, setCombinedComponents] = useState<ComponentCombinedExposureItem[]>([]);
  const [combinedDataQuality, setCombinedDataQuality] =
    useState<CombinedDataQualityReport | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Interactive Filters (strictly tied to real API fields)
  const [industryFilter, setIndustryFilter] = useState<"" | IndustryType>("");
  const [companyFilter, setCompanyFilter] = useState("");
  const [evidenceFilter, setEvidenceFilter] = useState<"" | EvidenceStatus>("");
  const [productFilter, setProductFilter] = useState("");
  const [componentFilter, setComponentFilter] = useState("");
  const [includeScenario, setIncludeScenario] = useState(false);

  const loadDashboardData = useCallback((signal?: AbortSignal) => {
    return Promise.all([
      sccsApi.getOperationalOverview({ refresh: false }, signal),
      sccsApi.getOperationalCompanies({ limit: 250, offset: 0 }, signal),
      sccsApi.getOperationalCatalog({ include_scenario: true }, signal),
      sccsApi.getCombinedExposure({ include_scenario: true, limit: 250, offset: 0 }, signal),
      sccsApi.getCombinedComponents({ include_scenario: true, limit: 200, offset: 0 }, signal),
      sccsApi.getCombinedDataQuality({ refresh: false }, signal),
    ])
      .then(([ovRes, compRes, catRes, expRes, ccRes, dqRes]) => {
        setOverview(ovRes.data ?? null);
        setCompanies(compRes.data?.items ?? []);
        setCatalog(catRes.data ?? null);
        setExposureItems(expRes.data?.items ?? []);
        setCombinedComponents(ccRes.data?.items ?? []);
        setCombinedDataQuality(dqRes.data ?? null);
        setError(null);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError((err as Error)?.message ?? "Failed to load operational impact dashboard data.");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadDashboardData(controller.signal);
    return () => controller.abort();
  }, [loadDashboardData]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    void loadDashboardData();
  };

  const handleResetFilters = () => {
    setIndustryFilter("");
    setCompanyFilter("");
    setEvidenceFilter("");
    setProductFilter("");
    setComponentFilter("");
    setIncludeScenario(false);
  };

  const handleToggleScenario = (checked: boolean) => {
    setIncludeScenario(checked);
    if (!checked && evidenceFilter === "scenario-only") {
      setEvidenceFilter("");
    }
  };

  const handleIndustryFilterChange = (nextIndustry: "" | IndustryType) => {
    setIndustryFilter(nextIndustry);
    if (nextIndustry) {
      if (companyFilter) {
        const co = companies.find((c) => c.company_id === companyFilter);
        if (co && co.industry !== nextIndustry) setCompanyFilter("");
      }
      if (productFilter && catalog) {
        const pr = catalog.products.find((p) => p.product_id === productFilter);
        if (pr && pr.industry !== nextIndustry) setProductFilter("");
      }
      if (componentFilter && catalog) {
        const cp = catalog.components.find((c) => c.component_id === componentFilter);
        if (cp && cp.industry !== nextIndustry) setComponentFilter("");
      }
    }
  };

  // Deduplicated supplier-to-buyer dependency rows built from live backend exposure & scenario pathways
  const allDependencyRows = useMemo<DependencySummaryRow[]>(() => {
    const companyMap = new Map(companies.map((c) => [c.company_id, c]));
    const componentMap = new Map((catalog?.components ?? []).map((c) => [c.component_id, c]));
    const productMap = new Map((catalog?.products ?? []).map((p) => [p.product_id, p]));
    const byId = new Map<string, DependencySummaryRow>();

    for (const item of exposureItems) {
      const op = item.operational_exposure;
      if (!op) continue;
      for (const dep of op.dependencies) {
        if (byId.has(dep.relationship_id)) continue;
        const isSupSide = dep.direction === "downstream_customer";
        const supplierId = isSupSide ? op.company_id : dep.counterparty_id;
        const buyerId = isSupSide ? dep.counterparty_id : op.company_id;
        const supCo = companyMap.get(supplierId);
        const buyCo = companyMap.get(buyerId);
        const compObj = dep.component_id ? componentMap.get(dep.component_id) : undefined;
        const prodObj = dep.product_id ? productMap.get(dep.product_id) : undefined;
        const resolvedIndustry: IndustryType | "cross_industry" | "unknown" =
          compObj?.industry ??
          prodObj?.industry ??
          (supCo && buyCo
            ? supCo.industry === buyCo.industry
              ? supCo.industry
              : "cross_industry"
            : supCo?.industry ?? buyCo?.industry ?? "unknown");

        byId.set(dep.relationship_id, {
          relationshipId: dep.relationship_id,
          supplierId,
          supplierName:
            supCo?.official_name ?? (isSupSide ? op.official_name : dep.counterparty_name),
          buyerId,
          buyerName:
            buyCo?.official_name ?? (!isSupSide ? op.official_name : dep.counterparty_name),
          industry: resolvedIndustry,
          componentId: dep.component_id,
          componentName: dep.component_name ?? compObj?.component_name ?? null,
          productId: dep.product_id,
          productName: prodObj?.product_name ?? null,
          evidenceStatus: dep.evidence_status,
          relationshipType: dep.relationship_type,
          provenanceNote: dep.provenance_note,
          evidenceUrl: dep.evidence_url,
          evidenceDate: dep.evidence_date,
          isScenarioOnly: false,
        });
      }
    }

    if (includeScenario && catalog) {
      for (const pathway of catalog.scenario_pathways) {
        for (const supId of pathway.supplier_ids) {
          for (const buyId of pathway.buyer_ids) {
            const existingIds = new Set(byId.keys());
            const syntheticKey =
              pathway.relationship_ids.length > 0
                ? `${pathway.relationship_ids.join("+")}:${supId}->${buyId}`
                : `scenario:${supId}->${buyId}:${pathway.component_id}`;
            if (byId.has(syntheticKey)) continue;
            const relId = pathway.relationship_ids[0] ?? syntheticKey;
            if (existingIds.has(relId)) continue;

            const supCo = companyMap.get(supId);
            const buyCo = companyMap.get(buyId);
            byId.set(syntheticKey, {
              relationshipId: relId,
              supplierId: supId,
              supplierName: supCo?.official_name ?? supId,
              buyerId: buyId,
              buyerName: buyCo?.official_name ?? buyId,
              industry: pathway.industry,
              componentId: pathway.component_id,
              componentName: pathway.component_name,
              productId: null,
              productName: null,
              evidenceStatus: "scenario-only",
              relationshipType: "scenario_stress_pathway",
              provenanceNote: `Segregated ${pathway.provenance_label} stress pathway (${pathway.unit} · ${pathway.period}). Not real B2B evidence.`,
              evidenceUrl: null,
              evidenceDate: null,
              isScenarioOnly: true,
            });
          }
        }
      }
    }

    return Array.from(byId.values()).sort((a, b) => {
      const rank = (s: EvidenceStatus) =>
        s === "verified" ? 0 : s === "disclosed" ? 1 : s === "candidate" ? 2 : 3;
      const diff = rank(a.evidenceStatus) - rank(b.evidenceStatus);
      return diff !== 0 ? diff : a.relationshipId.localeCompare(b.relationshipId);
    });
  }, [companies, catalog, exposureItems, includeScenario]);

  const filteredDependencies = useMemo(() => {
    return allDependencyRows.filter((row) => {
      if (!includeScenario && row.isScenarioOnly) return false;
      if (industryFilter && row.industry !== industryFilter) return false;
      if (companyFilter && row.supplierId !== companyFilter && row.buyerId !== companyFilter) {
        return false;
      }
      if (evidenceFilter && row.evidenceStatus !== evidenceFilter) return false;
      if (componentFilter && row.componentId !== componentFilter) return false;
      if (productFilter && row.productId !== productFilter) return false;
      return true;
    });
  }, [
    allDependencyRows,
    includeScenario,
    industryFilter,
    companyFilter,
    evidenceFilter,
    componentFilter,
    productFilter,
  ]);

  const filteredComponents = useMemo(() => {
    const productLinkCompIds = productFilter
      ? new Set(
          (catalog?.product_component_links ?? [])
            .filter((l) => l.product_id === productFilter)
            .map((l) => l.component_id)
        )
      : null;

    return combinedComponents.filter((comp) => {
      if (industryFilter && comp.industry !== industryFilter) return false;
      if (componentFilter && comp.component_id !== componentFilter) return false;
      if (productLinkCompIds && !productLinkCompIds.has(comp.component_id)) return false;
      if (companyFilter) {
        const linked =
          comp.suppliers.some((s) => s.operational_company_id === companyFilter) ||
          comp.buyers.some((b) => b.operational_company_id === companyFilter);
        if (!linked) return false;
      }
      if (evidenceFilter) {
        if (evidenceFilter === "disclosed" && comp.disclosed_or_verified_relationships_count === 0) {
          return false;
        }
        if (evidenceFilter === "candidate" && comp.candidate_relationships_count === 0) {
          return false;
        }
        if (evidenceFilter === "verified" && comp.evidence_status !== "verified") {
          return false;
        }
        if (evidenceFilter === "scenario-only" && comp.scenario_only_relationships_count === 0) {
          return false;
        }
      }
      return true;
    });
  }, [
    combinedComponents,
    catalog,
    industryFilter,
    componentFilter,
    productFilter,
    companyFilter,
    evidenceFilter,
  ]);

  // Industry breakdown derived strictly from verified real overview & company/relationship records
  const industryRows = useMemo<IndustryBreakdownRow[]>(() => {
    if (!overview) return [];
    const realRels = allDependencyRows.filter((r) => !r.isScenarioOnly);

    return overview.supported_industries.map((ind) => {
      const indCos = companies.filter((c) => c.industry === ind);
      const indRels = realRels.filter((r) => r.industry === ind);
      return {
        industry: ind,
        companies: overview.company_counts_by_industry[ind]?.actual ?? indCos.length,
        disclosedSuppliers: indCos.filter((c) => c.disclosed_outgoing_relationships > 0).length,
        candidateSuppliers: indCos.filter((c) => c.candidate_outgoing_relationships > 0).length,
        disclosedLinks: indRels.filter(
          (r) => r.evidenceStatus === "disclosed" || r.evidenceStatus === "verified"
        ).length,
        candidateLinks: indRels.filter((r) => r.evidenceStatus === "candidate").length,
        products: overview.product_coverage.by_industry[ind] ?? 0,
        components: overview.component_coverage.by_industry[ind] ?? 0,
        physicalQuantification: "Insufficient Evidence (No physical inv/capacity/demand)",
      };
    });
  }, [overview, companies, allDependencyRows]);

  const supplierSummaryCounts = useMemo(() => {
    const disclosedSupIds = new Set<string>();
    const candidateSupIds = new Set<string>();
    const disclosedBuyerIds = new Set<string>();

    for (const row of filteredDependencies) {
      if (row.evidenceStatus === "disclosed" || row.evidenceStatus === "verified") {
        disclosedSupIds.add(row.supplierId);
        disclosedBuyerIds.add(row.buyerId);
      } else if (row.evidenceStatus === "candidate") {
        candidateSupIds.add(row.supplierId);
      }
    }
    return {
      disclosedSuppliers: disclosedSupIds.size,
      candidateSuppliers: candidateSupIds.size,
      disclosedBuyers: disclosedBuyerIds.size,
    };
  }, [filteredDependencies]);

  // Charts strictly reflecting backend data with explicit unit & scope captions
  const industryBarItems: BarDatum[] = useMemo(() => {
    return industryRows.map((row) => ({
      id: row.industry,
      label: INDUSTRY_LABELS[row.industry] ?? row.industry,
      value: row.companies,
      secondaryValue: row.components,
      subLabel: `${row.disclosedLinks} disclosed · ${row.candidateLinks} candidate links`,
      color: industryFilter === row.industry ? "#34D399" : "#2DD4BF",
    }));
  }, [industryRows, industryFilter]);

  const relationshipChartItems: BarDatum[] = useMemo(() => {
    if (!overview) return [];
    const base: BarDatum[] = [
      {
        id: "disclosed",
        label: "Disclosed (SEC / Filings)",
        value: overview.relationship_evidence_counts.disclosed_count,
        subLabel: "Confirmed B2B disclosures",
        color: "#2DD4BF",
      },
      {
        id: "verified",
        label: "Verified Registry",
        value: overview.relationship_evidence_counts.verified_count,
        subLabel: "Third-party verified links",
        color: "#10B981",
      },
      {
        id: "candidate",
        label: "Candidate (Structural Unverified)",
        value: overview.relationship_evidence_counts.candidate_count,
        subLabel: "Unverified structural links",
        color: "#F59E0B",
      },
    ];
    if (includeScenario) {
      base.push({
        id: "scenario-only",
        label: "Scenario-Only (Segregated)",
        value: overview.relationship_evidence_counts.scenario_only_count,
        subLabel: "Hypothetical stress input",
        color: "#818CF8",
      });
    }
    return base;
  }, [overview, includeScenario]);

  const bomDistributionBars: BarDatum[] = useMemo(() => {
    const procurementTotal = filteredComponents.reduce((sum, c) => sum + c.procurement_bom_count, 0);
    const formulationTotal = filteredComponents.reduce((sum, c) => sum + c.formulation_bom_count, 0);
    return [
      {
        id: "procurement_bom",
        label: "Manufacturing Procurement BOMs",
        value: procurementTotal,
        subLabel: "Commercial supplier-to-component specs",
        color: "#2DD4BF",
      },
      {
        id: "formulation_bom",
        label: "Formulation Composition BOMs",
        value: formulationTotal,
        subLabel: "OpenFDA/DailyMed ingredient composition (not procurement)",
        color: "#F59E0B",
      },
    ];
  }, [filteredComponents]);

  // Session simulation chart items (when Scenario Stress Test ran in this browser session)
  const sessionSimBars: BarDatum[] = useMemo(() => {
    const sc = activeRun?.result.totals_scenario_stress_test;
    if (!activeRun || activeRun.result.mode !== "scenario_stress_test" || !sc || sc.total_scenario_demand <= 0) {
      return [];
    }
    return [
      {
        id: "sim_inv",
        label: "Scenario Inventory Applied",
        value: sc.total_scenario_inventory_applied,
        color: "#2DD4BF",
      },
      {
        id: "sim_alt",
        label: "Alternative Supply Allocated",
        value: sc.total_alternative_capacity_allocated,
        color: "#34D399",
      },
      {
        id: "sim_unmet",
        label: "Residual Unmet Demand",
        value: sc.total_residual_unmet_demand,
        color: "#F43F5E",
      },
    ];
  }, [activeRun]);

  const sessionAccountingBalanced = useMemo(() => {
    const sc = activeRun?.result.totals_scenario_stress_test;
    if (!sc || !sc.scenario_data_available_for_target) return null;
    const sum =
      sc.total_scenario_inventory_applied +
      sc.total_alternative_capacity_allocated +
      sc.total_residual_unmet_demand;
    return Math.abs(sum - sc.total_scenario_demand) < 1e-6;
  }, [activeRun]);

  const industryColumns: DataTableColumn<IndustryBreakdownRow>[] = [
    {
      key: "industry",
      header: "Industry",
      render: (r) => <IndustryBadge industry={r.industry} />,
    },
    {
      key: "companies",
      header: "Pilot Firms",
      align: "right",
      render: (r) => <span className="font-mono tabular-nums">{r.companies}</span>,
    },
    {
      key: "suppliers",
      header: "Suppliers (Disc / Cand)",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">
          <span className="text-teal-300">{r.disclosedSuppliers}</span> /{" "}
          <span className="text-amber-300">{r.candidateSuppliers}</span>
        </span>
      ),
    },
    {
      key: "links",
      header: "Links (Disc / Cand)",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">
          <span className="text-teal-300">{r.disclosedLinks}</span> /{" "}
          <span className="text-amber-300">{r.candidateLinks}</span>
        </span>
      ),
    },
    {
      key: "catalog",
      header: "Products / Components",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">
          {r.products} / {r.components}
        </span>
      ),
    },
    {
      key: "quant",
      header: "Physical Exposure Status",
      render: () => <UnavailableState label="Insufficient Evidence" reason="No disclosed physical stock, capacity, or unit demand." />,
    },
  ];

  const dependencyColumns: DataTableColumn<DependencySummaryRow>[] = [
    {
      key: "supplier",
      header: "Supplier",
      render: (r) => (
        <div>
          <div className="font-medium text-slate-100">{r.supplierName}</div>
          <div className="font-mono text-[11px] text-[#7C8CA4]">{r.supplierId}</div>
        </div>
      ),
    },
    {
      key: "buyer",
      header: "Connected Buyer",
      render: (r) => (
        <div>
          <div className="font-medium text-slate-100">{r.buyerName}</div>
          <div className="font-mono text-[11px] text-[#7C8CA4]">{r.buyerId}</div>
        </div>
      ),
    },
    {
      key: "scope",
      header: "Component / Product",
      render: (r) => (
        <div className="max-w-[240px]">
          <div className="truncate text-slate-200">{r.componentName ?? "Unmapped SKU (Structural Candidate)"}</div>
          <div className="truncate font-mono text-[11px] text-[#7C8CA4]">
            {r.productName ? `${r.productName} (${r.productId})` : r.relationshipType}
          </div>
        </div>
      ),
    },
    {
      key: "evidence",
      header: "Evidence Status",
      render: (r) => <EvidenceStatusBadge status={r.evidenceStatus} />,
    },
    {
      key: "provenance",
      header: "Provenance & Citation",
      render: (r) => {
        const href = safeExternalUrl(r.evidenceUrl);
        return (
          <div className="flex max-w-[260px] flex-col gap-0.5 text-[11px] text-[#8B9BB4]">
            <span className="truncate" title={r.provenanceNote ?? undefined}>
              {r.provenanceNote ?? "Recorded relationship entry"}
            </span>
            {href ? (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-teal-300 hover:underline"
              >
                Source filing {r.evidenceDate ? `(${r.evidenceDate})` : ""}
                <ExternalLink size={11} aria-hidden="true" />
              </a>
            ) : null}
          </div>
        );
      },
    },
  ];

  const componentColumns: DataTableColumn<ComponentCombinedExposureItem>[] = [
    {
      key: "component",
      header: "Component",
      render: (r) => (
        <div className="max-w-[230px]">
          <div className="truncate font-medium text-slate-100" title={r.component_name}>
            {r.component_name}
          </div>
          <div className="truncate font-mono text-[11px] text-[#7C8CA4]">
            {r.component_id} · {r.unit_of_measure ?? "Unknown unit"}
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
      key: "bom",
      header: "BOM Classification",
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          {r.is_formulation_ingredient_only || r.formulation_bom_count > 0 ? (
            <StatusBadge
              label={`Formulation BOM (${r.formulation_bom_count})`}
              variant="amber"
            />
          ) : null}
          {r.procurement_bom_count > 0 ? (
            <StatusBadge
              label={`Procurement BOM (${r.procurement_bom_count})`}
              variant="teal"
            />
          ) : null}
          {r.procurement_bom_count === 0 && r.formulation_bom_count === 0 ? (
            <StatusBadge label="Unlinked BOM" variant="neutral" />
          ) : null}
        </div>
      ),
    },
    {
      key: "suppliers",
      header: "Supply Links (Disc / Cand)",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">
          <span className="text-teal-300">{r.disclosed_or_verified_relationships_count}</span> /{" "}
          <span className="text-amber-300">{r.candidate_relationships_count}</span>
        </span>
      ),
    },
    {
      key: "alternatives",
      header: "Qualified Alternatives",
      align: "right",
      render: (r) => (
        <div className="flex flex-col items-end gap-0.5">
          <span className="font-mono tabular-nums text-slate-100">
            {r.eligible_qualified_alternatives_count} qualified
          </span>
          {r.has_limited_qualified_alternatives ? (
            <StatusBadge label="Limited Alternatives" variant="crimson" />
          ) : null}
        </div>
      ),
    },
    {
      key: "scarcity",
      header: includeScenario ? "Scarcity & Scenario Status" : "Evidence Scope Note",
      render: (r) => (
        <div className="flex max-w-[260px] flex-col gap-1 text-[11px] text-[#8B9BB4]">
          <span title={r.alternative_scarcity_reason}>{r.alternative_scarcity_reason}</span>
          {includeScenario && r.scenario_shortage_observed ? (
            <StatusBadge
              label={`SCENARIO_ONLY Unmet: ${formatQuantityUnit(r.scenario_max_unmet_demand, r.unit_of_measure)}`}
              variant="iris"
            />
          ) : null}
        </div>
      ),
    },
  ];

  if (loading && !overview) {
    return (
      <LoadingSkeleton
        rows={6}
        label="Loading Operational Impact Dashboard from FastAPI endpoints..."
      />
    );
  }

  if (error && !overview) {
    return (
      <ErrorState
        title="Operational Impact Dashboard unavailable"
        message={error}
        onRetry={handleRetry}
      />
    );
  }

  if (!overview) return null;

  const filteredCompaniesSelect = industryFilter
    ? companies.filter((c) => c.industry === industryFilter)
    : companies;
  const filteredProductsSelect = (catalog?.products ?? []).filter((p) =>
    industryFilter ? p.industry === industryFilter : true
  );
  const filteredComponentsSelect = (catalog?.components ?? []).filter((c) =>
    industryFilter ? c.industry === industryFilter : true
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Cross-Workbench Drill-Down Bar */}
      <section className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={`Phase ${overview.phase} Operational Impact`} variant="teal" />
              <StatusBadge
                label={
                  includeScenario
                    ? "Scenario Overlay Enabled (Segregated)"
                    : "Real Evidence Default (Scenario Excluded)"
                }
                variant={includeScenario ? "iris" : "emerald"}
              />
              <StatusBadge label="250-Node Structural Graph Untouched" variant="neutral" />
            </div>
            <h2 className="mt-2 mb-1 font-display text-lg font-medium text-slate-100">
              Operational Impact &amp; Dependency Coverage Dashboard
            </h2>
            <p className="m-0 max-w-3xl text-xs leading-relaxed text-[#8B9BB4]">
              Integrated product-aware view across the {overview.pilot_company_count}-company operational
              pilot, distinguishing verified/disclosed links from unverified candidates, excluding
              financial USD inventory balances from physical buffers, and keeping scenario stress runs
              isolated from real disclosures.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab("op_companies")}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-seam-strong bg-basalt px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/40 hover:text-teal-200"
            >
              Company Explorer
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("op_catalog")}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-seam-strong bg-basalt px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/40 hover:text-teal-200"
            >
              Product &amp; Component Explorer
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("op_relationships")}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-seam-strong bg-basalt px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/40 hover:text-teal-200"
            >
              Relationship Explorer
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("op_alternatives")}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-seam-strong bg-basalt px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/40 hover:text-teal-200"
            >
              Alternative Workbench
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("op_simulation")}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-teal-400/40 bg-teal-400/10 px-2.5 text-xs font-medium text-teal-200 transition-colors hover:bg-teal-400/20"
            >
              Operational Simulation
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("comb_overview")}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-indigo-400/35 bg-indigo-400/10 px-2.5 text-xs font-medium text-indigo-200 transition-colors hover:bg-indigo-400/20"
            >
              Combined Intelligence
            </button>
          </div>
        </div>
      </section>

      {/* Interactive Filters Bar (Real API Fields Only) */}
      <section
        aria-label="Operational Impact Filters"
        className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="impact-industry" className="text-[11px] font-medium text-[#7C8CA4]">
              Industry Filter
            </label>
            <select
              id="impact-industry"
              value={industryFilter}
              onChange={(e) => handleIndustryFilterChange(e.target.value as "" | IndustryType)}
              className="h-9 w-full min-w-0 rounded-lg border border-seam bg-basalt px-3 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
            >
              <option value="">All 4 Industries</option>
              {overview.supported_industries.map((ind) => (
                <option key={ind} value={ind}>
                  {INDUSTRY_LABELS[ind] ?? ind}
                </option>
              ))}
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="impact-company" className="text-[11px] font-medium text-[#7C8CA4]">
              Company Filter
            </label>
            <select
              id="impact-company"
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              className="h-9 w-full min-w-0 rounded-lg border border-seam bg-basalt px-3 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
            >
              <option value="">All Pilot Companies ({filteredCompaniesSelect.length})</option>
              {filteredCompaniesSelect.map((co) => (
                <option key={co.company_id} value={co.company_id}>
                  {co.official_name} ({co.company_id})
                </option>
              ))}
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="impact-evidence" className="text-[11px] font-medium text-[#7C8CA4]">
              Evidence Status Filter
            </label>
            <select
              id="impact-evidence"
              value={evidenceFilter}
              onChange={(e) => setEvidenceFilter(e.target.value as "" | EvidenceStatus)}
              className="h-9 w-full min-w-0 rounded-lg border border-seam bg-basalt px-3 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
            >
              <option value="">All Real Evidence</option>
              <option value="disclosed">Disclosed (SEC / Filings)</option>
              <option value="verified">Verified</option>
              <option value="candidate">Candidate (Unverified)</option>
              {includeScenario ? (
                <option value="scenario-only">Scenario-Only (Segregated)</option>
              ) : null}
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="impact-product" className="text-[11px] font-medium text-[#7C8CA4]">
              Product Filter
            </label>
            <select
              id="impact-product"
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className="h-9 w-full min-w-0 rounded-lg border border-seam bg-basalt px-3 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
            >
              <option value="">All Products ({filteredProductsSelect.length})</option>
              {filteredProductsSelect.map((p) => (
                <option key={p.product_id} value={p.product_id}>
                  {p.product_name} ({p.product_id})
                </option>
              ))}
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="impact-component" className="text-[11px] font-medium text-[#7C8CA4]">
              Component Filter
            </label>
            <select
              id="impact-component"
              value={componentFilter}
              onChange={(e) => setComponentFilter(e.target.value)}
              className="h-9 w-full min-w-0 rounded-lg border border-seam bg-basalt px-3 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
            >
              <option value="">All Components ({filteredComponentsSelect.length})</option>
              {filteredComponentsSelect.map((c) => (
                <option key={c.component_id} value={c.component_id}>
                  {c.component_name} ({c.component_id})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-seam pt-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={includeScenario}
              onChange={(e) => handleToggleScenario(e.target.checked)}
              className="accent-indigo-400"
            />
            <span>
              Include segregated scenario-only pathways &amp; stress outcomes (strictly separated
              from real evidence)
            </span>
          </label>

          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-seam bg-basalt px-3 text-xs font-medium text-slate-200 transition-colors hover:border-seam-strong"
          >
            <FilterX size={13} strokeWidth={1.6} aria-hidden="true" />
            Reset filters
          </button>
        </div>

        {includeScenario ? (
          <ScenarioWarningBanner
            compact
            title="Scenario Overlay Active"
            message="Hypothetical SCENARIO_ONLY pathways and stress-test shortage markers are displayed alongside real records with explicit Scenario-Only badges. Real evidence totals above remain unchanged."
          />
        ) : null}
      </section>

      {/* Section A: Operational Coverage Summary */}
      <section aria-label="Operational Coverage Summary" className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricReadout
            label="Pilot Companies"
            value={`${overview.pilot_company_count} / ${overview.target_pilot_company_count}`}
            tone="teal"
            hint={`Across ${overview.supported_industries.length} target industries`}
          />
          <MetricReadout
            label="Products & Components"
            value={`${overview.product_coverage.total_products} / ${overview.component_coverage.total_components}`}
            tone="emerald"
            hint={`${overview.component_coverage.manufacturing_procurement_boms} procurement BOM · ${overview.component_coverage.formulation_composition_boms} formulation BOM`}
          />
          <MetricReadout
            label="Facilities Covered"
            value={overview.facility_coverage.total_facilities}
            tone="amber"
            hint={`${overview.facility_coverage.manufacturing_or_processing_facilities} mfg · ${overview.facility_coverage.headquarters_legal_facilities} HQ · ${overview.facility_coverage.distribution_facilities} dist`}
          />
          <MetricReadout
            label="Real Evidence Links"
            value={overview.relationship_evidence_counts.evidence_backed_total}
            tone="teal"
            hint={`${overview.relationship_evidence_counts.disclosed_count} disclosed · ${overview.relationship_evidence_counts.verified_count} verified · ${overview.relationship_evidence_counts.candidate_count} candidate`}
          />
        </div>

        {/* Strict Unknown Physical Measurement Status Bar */}
        <div className="grid gap-3 md:grid-cols-3">
          <div className="flex flex-col gap-1.5 rounded-xl border border-seam bg-carbon px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-200">
                Real Physical Component Inventory
              </span>
              <MeasurementStatusBadge
                status={overview.physical_inventory_availability.availability_status}
              />
            </div>
            <div className="font-mono text-sm font-medium text-rose-300">
              Unknown / Unavailable
            </div>
            <p className="m-0 text-[11px] text-[#7C8CA4]">
              {overview.physical_inventory_availability.real_usable_record_count} usable physical
              records · {overview.data_corrections.financial_balance_sheet_inventories} SEC USD
              balance sheets excluded.
            </p>
          </div>

          <div className="flex flex-col gap-1.5 rounded-xl border border-seam bg-carbon px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-200">
                Real Supplier Capacity
              </span>
              <MeasurementStatusBadge
                status={overview.supplier_capacity_availability.availability_status}
              />
            </div>
            <div className="font-mono text-sm font-medium text-rose-300">
              Unknown / Unavailable
            </div>
            <p className="m-0 text-[11px] text-[#7C8CA4]">
              {overview.supplier_capacity_availability.real_usable_record_count} known quantitative
              records · {overview.supplier_capacity_availability.real_non_physical_or_unknown_count}{" "}
              disclosed records have unknown capacity.
            </p>
          </div>

          <div className="flex flex-col gap-1.5 rounded-xl border border-seam bg-carbon px-4 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-200">
                Real Buyer Unit Demand
              </span>
              <MeasurementStatusBadge
                status={overview.buyer_demand_availability.availability_status}
              />
            </div>
            <div className="font-mono text-sm font-medium text-rose-300">
              Unknown / Unavailable
            </div>
            <p className="m-0 text-[11px] text-[#7C8CA4]">
              {overview.buyer_demand_availability.real_usable_record_count} disclosed unit demand
              schedules · quantitative demand requires Scenario Stress Test.
            </p>
          </div>
        </div>
      </section>

      {/* Section E (Promoted clearly): Latest Simulation Impact (Session-Only O7.3A Integration) */}
      <section
        aria-label="Latest Browser Session Simulation Impact"
        className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Activity size={16} className="text-teal-300" aria-hidden="true" />
            <h3 className="m-0 font-display text-sm font-medium text-slate-100">
              Latest Simulation Impact
            </h3>
            <StatusBadge
              label="Current Browser Session Only · Not Saved Server-Side"
              variant="neutral"
            />
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab("op_simulation")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-teal-400/40 bg-teal-400/10 px-3 text-xs font-medium text-teal-200 transition-colors hover:bg-teal-400/20"
          >
            Open Simulation Workbench
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>

        {!activeRun ? (
          <EmptyState
            title="No simulation executed in this browser session"
            message="Simulation runs stay strictly in temporary browser memory and are never persisted server-side or written to localStorage. Run an Evidence-Only audit or Scenario Stress Test to view shortage and allocation impact here."
            action={
              <button
                type="button"
                onClick={() => onNavigateTab("op_simulation")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-400 px-4 text-xs font-medium text-abyss transition-colors hover:bg-teal-300"
              >
                Launch Operational Simulation Workbench
              </button>
            }
          />
        ) : (
          <div className="flex flex-col gap-4">
            {sessionRuns.length > 1 ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <History size={13} className="text-[#7C8CA4]" aria-hidden="true" />
                <span className="text-[#7C8CA4]">Session runs:</span>
                {sessionRuns.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => selectRun(entry.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs transition-colors ${
                      entry.id === activeRun.id
                        ? "border-teal-400/50 bg-teal-400/15 text-teal-200"
                        : "border-seam bg-basalt text-slate-300 hover:border-seam-strong"
                    }`}
                  >
                    <span>
                      {entry.result.mode === "evidence_only" ? "Evidence" : "Scenario"}:{" "}
                      {entry.result.disruption_target.disrupted_supplier_id.toUpperCase()}
                    </span>
                    <span className="font-mono text-[10px] text-[#7C8CA4]">
                      {entry.executedAtLabel}
                    </span>
                  </button>
                ))}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-seam bg-basalt px-4 py-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    label={
                      activeRun.result.mode === "evidence_only"
                        ? "MODE: EVIDENCE-ONLY AUDIT"
                        : "MODE: SCENARIO STRESS TEST"
                    }
                    variant={activeRun.result.mode === "evidence_only" ? "emerald" : "iris"}
                  />
                  <IndustryBadge industry={activeRun.result.disruption_target.industry} />
                  <StatusBadge label={`Period ${activeRun.result.period}`} variant="neutral" />
                </div>
                <div className="mt-1.5 text-sm font-medium text-slate-100">
                  {activeRun.result.disruption_target.disrupted_supplier_name} —{" "}
                  <span className="text-teal-300">
                    {activeRun.result.disruption_target.component_name}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeRun.result.mode === "scenario_stress_test" &&
                sessionAccountingBalanced !== null ? (
                  <StatusBadge
                    label={
                      sessionAccountingBalanced
                        ? "Accounting Balanced"
                        : "Accounting Variance Detected"
                    }
                    variant={sessionAccountingBalanced ? "emerald" : "crimson"}
                  />
                ) : (
                  <StatusBadge
                    label={
                      activeRun.result.totals_actual_evidence
                        .physical_shortage_calculable_from_real_data_only
                        ? "Real Shortage Calculable"
                        : "Real Physical Shortage Not Calculable"
                    }
                    variant="amber"
                  />
                )}
              </div>
            </div>

            {activeRun.result.mode === "scenario_stress_test" &&
            activeRun.result.totals_scenario_stress_test ? (
              <>
                <ScenarioWarningBanner
                  compact
                  title={`Scenario Provenance (${activeRun.result.totals_scenario_stress_test.provenance_label})`}
                  message="Numbers below reflect hypothetical scenario demand, buffers, and alternative supplier pools from this browser session only—never real-world predictions."
                />
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <MetricReadout
                    label="Total Scenario Demand"
                    value={formatQuantityUnit(
                      activeRun.result.totals_scenario_stress_test.total_scenario_demand,
                      activeRun.result.totals_scenario_stress_test.unit
                    )}
                    tone="iris"
                  />
                  <MetricReadout
                    label="Applied Inventory"
                    value={formatQuantityUnit(
                      activeRun.result.totals_scenario_stress_test.total_scenario_inventory_applied,
                      activeRun.result.totals_scenario_stress_test.unit
                    )}
                    tone="teal"
                  />
                  <MetricReadout
                    label="Alternative Allocated"
                    value={formatQuantityUnit(
                      activeRun.result.totals_scenario_stress_test
                        .total_alternative_capacity_allocated,
                      activeRun.result.totals_scenario_stress_test.unit
                    )}
                    tone="emerald"
                  />
                  <MetricReadout
                    label="Residual Unmet Demand"
                    value={formatQuantityUnit(
                      activeRun.result.totals_scenario_stress_test.total_residual_unmet_demand,
                      activeRun.result.totals_scenario_stress_test.unit
                    )}
                    tone={
                      activeRun.result.totals_scenario_stress_test.total_residual_unmet_demand > 0
                        ? "crimson"
                        : "emerald"
                    }
                  />
                </div>
                {sessionSimBars.length > 0 ? (
                  <HorizontalBarChart
                    title="Session Simulation Fulfillment Breakdown"
                    subtitle={`Hypothetical scenario accounting (${activeRun.result.totals_scenario_stress_test.unit} · ${activeRun.result.totals_scenario_stress_test.provenance_label})`}
                    items={sessionSimBars}
                    maxValue={activeRun.result.totals_scenario_stress_test.total_scenario_demand}
                    unit={activeRun.result.totals_scenario_stress_test.unit}
                  />
                ) : null}
              </>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <MetricReadout
                  label="Affected Buyers (Real Links)"
                  value={activeRun.result.totals_actual_evidence.affected_buyer_count}
                  tone="teal"
                  hint={`${activeRun.result.totals_actual_evidence.disclosed_or_verified_relationships} disclosed · ${activeRun.result.totals_actual_evidence.candidate_relationships_unverified} candidate`}
                />
                <MetricReadout
                  label="Excluded USD Balances"
                  value={
                    activeRun.result.totals_actual_evidence.excluded_financial_balance_sheet_records
                  }
                  tone="amber"
                />
                <MetricReadout
                  label="Verified Physical Inventory"
                  value={
                    activeRun.result.totals_actual_evidence.verified_physical_inventory_quantity !==
                    null
                      ? formatQuantityUnit(
                          activeRun.result.totals_actual_evidence
                            .verified_physical_inventory_quantity,
                          activeRun.result.disruption_target.unit
                        )
                      : "Unknown / Unavailable"
                  }
                  tone="crimson"
                />
                <MetricReadout
                  label="Physical Shortage (Real Only)"
                  value="Unknown / Unavailable"
                  tone="crimson"
                  hint="Scenario totals excluded in Evidence-Only mode"
                />
              </div>
            )}
          </div>
        )}
      </section>

      {/* Section B: Industry Exposure Breakdown & Evidence Relationship Distribution */}
      <section aria-label="Industry Exposure and Relationship Distribution" className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5">
          <div>
            <h3 className="m-0 font-display text-sm font-medium text-slate-100">
              Industry Coverage &amp; Evidence Sufficiency
            </h3>
            <p className="mt-1 mb-0 text-xs text-[#7C8CA4]">
              Verified entity, product, component, and relationship counts across the four pilot
              industries. Quantitative physical exposure remains labeled Insufficient Evidence rather
              than computing an artificial risk score.
            </p>
          </div>
          <DataTable
            caption="Industry Operational Coverage Breakdown"
            columns={industryColumns}
            rows={industryRows}
            rowKey={(r) => r.industry}
          />
          <HorizontalBarChart
            title="Operational Entities & Components by Industry"
            subtitle="Unit: count · Real pilot registry (click a bar to filter industry)"
            items={industryBarItems}
            unit=" co."
            secondaryLabel="Components"
            selectedId={industryFilter || null}
            onSelect={(item) =>
              handleIndustryFilterChange(
                industryFilter === item.id ? "" : (item.id as IndustryType)
              )
            }
          />
        </div>

        <div className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5">
          <div>
            <h3 className="m-0 font-display text-sm font-medium text-slate-100">
              Evidence Relationship Distribution
            </h3>
            <p className="mt-1 mb-0 text-xs text-[#7C8CA4]">
              Strict provenance separation: {overview.relationship_evidence_counts.disclosed_count}{" "}
              disclosed SEC/corporate links vs{" "}
              {overview.relationship_evidence_counts.candidate_count} unverified candidate structural
              links.
            </p>
          </div>
          <HorizontalBarChart
            title="Supplier-Buyer Links by Evidence Tier"
            subtitle={`Unit: links · Scope: ${
              includeScenario
                ? "Real Evidence + Segregated Scenario Overlay"
                : "Real Evidence Only (Scenario Excluded)"
            }`}
            items={relationshipChartItems}
            unit=" links"
          />
          <HorizontalBarChart
            title="Filtered BOM Classification Breakdown"
            subtitle={`Unit: BOM mappings · ${
              filteredComponents.length
            } filtered component(s) (Procurement vs Formulation Composition)`}
            items={bomDistributionBars}
            unit=" items"
          />
        </div>
      </section>

      {/* Section C: Supplier Dependency Overview */}
      <section aria-label="Supplier Dependency Overview" className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="m-0 font-display text-sm font-medium text-slate-100">
              Supplier Dependency Overview ({filteredDependencies.length} relationships)
            </h3>
            <p className="mt-0.5 mb-0 text-xs text-[#7C8CA4]">
              Disclosed suppliers:{" "}
              <strong className="text-teal-300">{supplierSummaryCounts.disclosedSuppliers}</strong> ·
              Candidate-link suppliers:{" "}
              <strong className="text-amber-300">{supplierSummaryCounts.candidateSuppliers}</strong>{" "}
              · Disclosed connected buyers:{" "}
              <strong className="text-emerald-300">{supplierSummaryCounts.disclosedBuyers}</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab("op_relationships")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-seam-strong bg-basalt px-3 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/40 hover:text-teal-200"
          >
            Explore in Relationship Explorer
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>

        {filteredDependencies.some((r) => r.evidenceStatus === "candidate") ? (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-3.5 py-2.5 text-xs text-amber-200">
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />
            <span>
              <strong>Candidate Relationship Notice:</strong> Rows badged{" "}
              <em>Candidate (Unverified)</em> originate from structural graph overlap without
              product-level procurement filings and are never treated as confirmed sourcing links.
            </span>
          </div>
        ) : null}

        <DataTable
          caption="Operational supplier dependency overview"
          columns={dependencyColumns}
          rows={filteredDependencies}
          rowKey={(r) => `${r.relationshipId}-${r.supplierId}-${r.buyerId}`}
          emptyTitle="No matching supplier dependencies"
          emptyMessage="Adjust active filters or reset filters to view disclosed and candidate operational links."
        />
      </section>

      {/* Section D: Product and Component Exposure */}
      <section aria-label="Product and Component Exposure" className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="m-0 font-display text-sm font-medium text-slate-100">
              Product &amp; Component Exposure ({filteredComponents.length} components)
            </h3>
            <p className="mt-0.5 mb-0 text-xs text-[#7C8CA4]">
              Qualified alternatives, BOM classifications, and component scarcity from combined
              intelligence endpoints.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab("op_alternatives")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-seam-strong bg-basalt px-3 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/40 hover:text-teal-200"
          >
            Evaluate Alternative Suppliers
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-xs text-amber-200">
          <Info size={15} className="mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />
          <div>
            <strong>Formulation Composition vs. Procurement BOM Boundary:</strong>{" "}
            {overview.component_coverage.formulation_composition_boms} pharmaceutical formulation
            composition records (OpenFDA / DailyMed active ingredients) reflect clinical drug
            composition only and must not be interpreted as commercial supplier contracts, unlike
            the {overview.component_coverage.manufacturing_procurement_boms} manufacturing procurement
            BOM mappings.
          </div>
        </div>

        <DataTable
          caption="Product and component operational exposure"
          columns={componentColumns}
          rows={filteredComponents}
          rowKey={(r) => r.component_id}
          emptyTitle="No components match active filters"
          emptyMessage="Broaden the industry, product, company, or component filters to inspect BOM and alternative coverage."
        />
      </section>

      {/* Section F: Data Quality and Measurement Coverage */}
      <section aria-label="Data Quality and Measurement Coverage" className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert size={16} className="text-amber-300" aria-hidden="true" />
            <h3 className="m-0 font-display text-sm font-medium text-slate-100">
              Data Quality, Epistemology &amp; Measurement Coverage Limits
            </h3>
          </div>
          <StatusBadge
            label={`Data Quality: ${overview.data_quality.overall_status}`}
            variant={overview.data_quality.total_scenario_contamination_errors === 0 ? "emerald" : "crimson"}
          />
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-seam bg-basalt p-3.5">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-100">No Evidence Available</span>
              <UnavailableState label="Unknown" />
            </div>
            <p className="m-0 text-[11px] leading-relaxed text-[#8B9BB4]">
              Missing physical component stocks, lead times, or schedules. Absence of public disclosure
              never proves real-world supply dependencies do not exist.
            </p>
          </div>

          <div className="rounded-lg border border-seam bg-basalt p-3.5">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-100">Insufficient Quantification</span>
              <StatusBadge label="Non-Physical / Candidate" variant="amber" />
            </div>
            <p className="m-0 text-[11px] leading-relaxed text-[#8B9BB4]">
              Confirmed entity or structural link exists, but physical capacity is unknown (
              {overview.data_corrections.candidate_relationships} candidate links;{" "}
              {overview.data_corrections.financial_balance_sheet_inventories} USD balance sheets
              excluded).
            </p>
          </div>

          <div className="rounded-lg border border-seam bg-basalt p-3.5">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-100">Disclosed Operational</span>
              <EvidenceStatusBadge status="disclosed" />
            </div>
            <p className="m-0 text-[11px] leading-relaxed text-[#8B9BB4]">
              Recorded public SEC/corporate sourcing or capability evidence (
              {overview.relationship_evidence_counts.disclosed_count} disclosed links;{" "}
              {overview.facility_coverage.manufacturing_or_processing_facilities} verified
              manufacturing/processing facilities).
            </p>
          </div>

          <div className="rounded-lg border border-indigo-400/25 bg-indigo-400/[0.06] p-3.5">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-indigo-100">Scenario-Only Inputs</span>
              <FlaskConical size={14} className="text-indigo-300" aria-hidden="true" />
            </div>
            <p className="m-0 text-[11px] leading-relaxed text-indigo-200/85">
              Hypothetical stress-test figures isolated across{" "}
              {overview.scenario_consistency.valid_pathway_count} validated pathway(s); never merged
              into real evidence totals.
            </p>
          </div>
        </div>

        <ProvenancePanel
          title="Backend Data Quality & Reconciliation Audit"
          subtitle={
            combinedDataQuality
              ? `Entity reconciliation: ${combinedDataQuality.mapping_status_counts.matched ?? 0} matched · ${combinedDataQuality.mapping_status_counts.unmatched ?? 0} unmatched · ${combinedDataQuality.candidate_only_entities_count} candidate-only operational entities`
              : "Operational overview availability metrics"
          }
          rows={[
            {
              label: "Inventory Measurement Scope",
              detail: overview.physical_inventory_availability.note,
              statusNode: (
                <MeasurementStatusBadge
                  status={overview.physical_inventory_availability.availability_status}
                />
              ),
            },
            {
              label: "Capacity Measurement Scope",
              detail: overview.supplier_capacity_availability.note,
              statusNode: (
                <MeasurementStatusBadge
                  status={overview.supplier_capacity_availability.availability_status}
                />
              ),
            },
            {
              label: "Demand Schedule Scope",
              detail: overview.buyer_demand_availability.note,
              statusNode: (
                <MeasurementStatusBadge
                  status={overview.buyer_demand_availability.availability_status}
                />
              ),
            },
            {
              label: "Scenario Registry Contamination Check",
              detail: `${overview.data_quality.total_scenario_contamination_errors} contamination error(s), ${overview.data_quality.total_duplicate_ids} duplicate IDs, ${overview.data_quality.total_validation_errors} schema errors.`,
              statusNode: (
                <StatusBadge
                  label={
                    overview.data_quality.total_scenario_contamination_errors === 0
                      ? "Clean Isolation"
                      : "Check Errors"
                  }
                  variant={
                    overview.data_quality.total_scenario_contamination_errors === 0
                      ? "emerald"
                      : "crimson"
                  }
                />
              ),
            },
          ]}
          warnings={[
            ...(overview.data_quality.warnings ?? []),
            ...(combinedDataQuality?.limitations ?? []),
          ]}
        />
      </section>
    </div>
  );
}
