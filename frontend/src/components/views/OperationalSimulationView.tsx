import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  History,
  Info,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { sccsApi } from "../../api/client";
import { SUPPLYSIGHT_ASSETS } from "../../constants/assets";
import { useOperationalSimulationSession } from "../../state/operationalSimulationSession";
import type {
  AffectedBuyerImpact,
  AlternativeAllocationItem,
  AssessedAlternativePoolItem,
  CatalogComponentItem,
  CatalogProductItem,
  FormulationDependencyItem,
  IndustryType,
  OperationalCatalogData,
  OperationalCompanyItem,
  OperationalScenarioValidationData,
  OperationalSimulationRequest,
  ScenarioPathwayItem,
  SimulationMode,
} from "../../types/operational";
import { HorizontalBarChart, type BarDatum } from "../charts/HorizontalBarChart";
import { EmptyState, ErrorState, LoadingSkeleton, UnavailableState } from "../common/AsyncStates";
import { DataTable, type DataTableColumn } from "../common/DataTable";
import { MetricReadout } from "../common/KpiCard";
import {
  CompatibilityStatusBadge,
  EvidenceStatusBadge,
  IndustryBadge,
  MeasurementStatusBadge,
} from "../common/OperationalBadges";
import { ProvenancePanel, ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { StatusBadge } from "../common/StatusBadge";
import { INDUSTRY_LABELS } from "../common/badgeLabels";

const PERIOD_PATTERN = /^(?:\d{4}|\d{4}-Q[1-4]|\d{4}-\d{2}-\d{2})$/;

function parseSpecKeywords(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? value.toLocaleString() : value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function formatQuantityUnit(value: number | null | undefined, unit: string | null | undefined): string {
  if (value === null || value === undefined) return "Unknown / Unavailable";
  const u = unit?.trim();
  return u ? `${formatNumber(value)} ${u}` : formatNumber(value);
}

function formatShortageStatus(status: string): string {
  const labels: Record<string, string> = {
    unknown_insufficient_operational_data: "Unknown (Insufficient Operational Data)",
    fully_covered_by_scenario_buffers: "Covered by Scenario Buffers",
    partially_unmet_scenario_demand: "Partially Unmet (Scenario Demand)",
    unmet_scenario_demand: "Unmet (Scenario Demand)",
  };
  return labels[status] ?? status.replaceAll("_", " ");
}

function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return null;
}

export function OperationalSimulationView() {
  const { sessionRuns, activeRun, recordRun, selectRun } = useOperationalSimulationSession();
  const result = activeRun?.result ?? null;

  const [companies, setCompanies] = useState<OperationalCompanyItem[]>([]);
  const [catalog, setCatalog] = useState<OperationalCatalogData | null>(null);
  const [scenarioValidation, setScenarioValidation] =
    useState<OperationalScenarioValidationData | null>(null);

  const [bootstrapLoading, setBootstrapLoading] = useState(true);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  // Configuration state (defaults strictly to Evidence-only mode)
  const [mode, setMode] = useState<SimulationMode>("evidence_only");
  const [industry, setIndustry] = useState<"" | IndustryType>("");
  const [disruptedSupplierId, setDisruptedSupplierId] = useState("");
  const [disruptedFacilityId, setDisruptedFacilityId] = useState("");
  const [componentId, setComponentId] = useState("");
  const [productId, setProductId] = useState("");
  const [period, setPeriod] = useState("2026");
  const [specKeywordsText, setSpecKeywordsText] = useState("");
  const [includeCandidateRelationships, setIncludeCandidateRelationships] = useState(true);
  const [allowConditionalAlternatives, setAllowConditionalAlternatives] = useState(false);

  // Execution & validation state
  const [simulating, setSimulating] = useState(false);
  const inFlightRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  // Selection state synced against shared browser-session simulation state
  const [selectedBuyerId, setSelectedBuyerId] = useState<string | null>(null);

  const applyCatalogDefaults = useCallback(
    (loadedCompanies: OperationalCompanyItem[], loadedCatalog: OperationalCatalogData | null) => {
      const comps = loadedCatalog?.components ?? [];
      const defaultSup =
        loadedCompanies.find((c) => c.company_id === "tsm")?.company_id ??
        loadedCompanies[0]?.company_id ??
        "";
      const defaultComp =
        comps.find((c) => c.component_id === "comp_semi_logic_wafer_euv")?.component_id ??
        comps[0]?.component_id ??
        "";
      setDisruptedSupplierId((prev) => prev || defaultSup);
      setComponentId((prev) => prev || defaultComp);
    },
    []
  );

  const loadReferenceData = useCallback(
    (signal?: AbortSignal) => {
      return Promise.all([
        sccsApi.getOperationalCompanies({ limit: 250, offset: 0 }, signal),
        sccsApi.getOperationalCatalog({ include_scenario: true }, signal),
        sccsApi.validateOperationalScenarios({ refresh: false }, signal),
      ])
        .then(([compRes, catRes, valRes]) => {
          const loadedCos = compRes.data?.items ?? [];
          const loadedCat = catRes.data ?? null;
          const loadedVal = valRes.data ?? null;
          setCompanies(loadedCos);
          setCatalog(loadedCat);
          setScenarioValidation(loadedVal);
          setBootstrapError(null);
          applyCatalogDefaults(loadedCos, loadedCat);
        })
        .catch((err: unknown) => {
          if ((err as { name?: string })?.name === "AbortError") return;
          setBootstrapError((err as Error)?.message ?? "Failed to load operational catalog and companies.");
        })
        .finally(() => setBootstrapLoading(false));
    },
    [applyCatalogDefaults]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadReferenceData(controller.signal);
    return () => {
      controller.abort();
      abortControllerRef.current?.abort();
    };
  }, [loadReferenceData]);

  const handleRetryBootstrap = () => {
    setBootstrapLoading(true);
    setBootstrapError(null);
    void loadReferenceData();
  };

  const componentsList: CatalogComponentItem[] = useMemo(
    () => catalog?.components ?? [],
    [catalog]
  );
  const productsList: CatalogProductItem[] = useMemo(
    () => catalog?.products ?? [],
    [catalog]
  );

  const filteredCompanies = useMemo(() => {
    if (!industry) return companies;
    return companies.filter((c) => c.industry === industry);
  }, [companies, industry]);

  const filteredComponents = useMemo(() => {
    if (!industry) return componentsList;
    return componentsList.filter((c) => c.industry === industry);
  }, [componentsList, industry]);

  const filteredProducts = useMemo(() => {
    if (!industry) return productsList;
    return productsList.filter((p) => p.industry === industry);
  }, [productsList, industry]);

  const selectedSupplierObj = useMemo(
    () => companies.find((c) => c.company_id === disruptedSupplierId) ?? null,
    [companies, disruptedSupplierId]
  );
  const selectedComponentObj = useMemo(
    () => componentsList.find((c) => c.component_id === componentId) ?? null,
    [componentsList, componentId]
  );
  const selectedProductObj = useMemo(
    () => productsList.find((p) => p.product_id === productId) ?? null,
    [productsList, productId]
  );

  const formulationBomNotice = useMemo(() => {
    if (!catalog) return null;
    const matches = catalog.product_component_links.filter(
      (link) =>
        link.bom_type === "formulation_composition" &&
        ((componentId && link.component_id === componentId) ||
          (productId && link.product_id === productId))
    );
    if (matches.length === 0) return null;
    return `Selected item has ${matches.length} formulation composition BOM reference(s). Formulation records document active ingredients (e.g., OpenFDA / DailyMed) rather than confirmed supplier procurement contracts.`;
  }, [catalog, componentId, productId]);

  const scenarioPathways: ScenarioPathwayItem[] = useMemo(() => {
    const pathways = scenarioValidation?.pathways ?? catalog?.scenario_pathways ?? [];
    if (!industry) return pathways;
    return pathways.filter((p) => p.industry === industry);
  }, [scenarioValidation, catalog, industry]);

  const handleIndustryChange = (nextIndustry: "" | IndustryType) => {
    setIndustry(nextIndustry);
    setValidationError(null);
    if (!nextIndustry) return;
    if (disruptedSupplierId) {
      const sup = companies.find((c) => c.company_id === disruptedSupplierId);
      if (sup && sup.industry !== nextIndustry) {
        const replacement = companies.find((c) => c.industry === nextIndustry)?.company_id ?? "";
        setDisruptedSupplierId(replacement);
      }
    }
    if (componentId) {
      const comp = componentsList.find((c) => c.component_id === componentId);
      if (comp && comp.industry !== nextIndustry) {
        const replacement = componentsList.find((c) => c.industry === nextIndustry)?.component_id ?? "";
        setComponentId(replacement);
      }
    }
    if (productId) {
      const prod = productsList.find((p) => p.product_id === productId);
      if (prod && prod.industry !== nextIndustry) {
        setProductId("");
      }
    }
  };

  const applyScenarioPreset = (pathway: ScenarioPathwayItem) => {
    setMode("scenario_stress_test");
    setIndustry(pathway.industry);
    setDisruptedSupplierId(pathway.supplier_ids[0] ?? "");
    setDisruptedFacilityId("");
    setComponentId(pathway.component_id);
    setProductId("");
    setPeriod(pathway.period || "2026");
    setValidationError(null);
    setApiError(null);
  };

  const handleReset = () => {
    setMode("evidence_only");
    setIndustry("");
    setDisruptedFacilityId("");
    setProductId("");
    setPeriod("2026");
    setSpecKeywordsText("");
    setIncludeCandidateRelationships(true);
    setAllowConditionalAlternatives(false);
    setValidationError(null);
    setApiError(null);
    const defaultSup =
      companies.find((c) => c.company_id === "tsm")?.company_id ??
      companies[0]?.company_id ??
      "";
    const defaultComp =
      componentsList.find((c) => c.component_id === "comp_semi_logic_wafer_euv")?.component_id ??
      componentsList[0]?.component_id ??
      "";
    setDisruptedSupplierId(defaultSup);
    setComponentId(defaultComp);
  };

  const validateConfiguration = (): string | null => {
    const cleanSup = disruptedSupplierId.trim();
    const cleanFac = disruptedFacilityId.trim();
    const cleanComp = componentId.trim();
    const cleanProd = productId.trim();
    const cleanPeriod = period.trim();

    if (!cleanSup && !cleanFac) {
      return "Select a disrupted supplier company or provide a disrupted facility ID.";
    }
    if (!cleanComp && !cleanProd) {
      return "Select a target component or a downstream product.";
    }
    if (!PERIOD_PATTERN.test(cleanPeriod)) {
      return "Simulation period must follow YYYY (e.g. 2026), YYYY-Q1..Q4 (e.g. 2026-Q2), or YYYY-MM-DD format.";
    }
    if (industry) {
      if (selectedSupplierObj && selectedSupplierObj.industry !== industry) {
        return `Industry mismatch: supplier ${selectedSupplierObj.official_name} belongs to ${INDUSTRY_LABELS[selectedSupplierObj.industry]}, not ${INDUSTRY_LABELS[industry]}.`;
      }
      if (selectedComponentObj && selectedComponentObj.industry !== industry) {
        return `Industry mismatch: component ${selectedComponentObj.component_name} belongs to ${INDUSTRY_LABELS[selectedComponentObj.industry]}, not ${INDUSTRY_LABELS[industry]}.`;
      }
      if (selectedProductObj && selectedProductObj.industry !== industry) {
        return `Industry mismatch: product ${selectedProductObj.product_name} belongs to ${INDUSTRY_LABELS[selectedProductObj.industry]}, not ${INDUSTRY_LABELS[industry]}.`;
      }
    } else if (
      selectedSupplierObj &&
      selectedComponentObj &&
      selectedSupplierObj.industry !== selectedComponentObj.industry
    ) {
      return `Supplier industry (${INDUSTRY_LABELS[selectedSupplierObj.industry]}) does not match component industry (${INDUSTRY_LABELS[selectedComponentObj.industry]}).`;
    } else if (
      selectedSupplierObj &&
      selectedProductObj &&
      selectedSupplierObj.industry !== selectedProductObj.industry
    ) {
      return `Supplier industry (${INDUSTRY_LABELS[selectedSupplierObj.industry]}) does not match product industry (${INDUSTRY_LABELS[selectedProductObj.industry]}).`;
    }
    return null;
  };

  const executeSimulation = (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightRef.current || simulating) return;

    const clientError = validateConfiguration();
    if (clientError) {
      setValidationError(clientError);
      return;
    }

    const payload: OperationalSimulationRequest = {
      industry: industry || null,
      disrupted_supplier_id: disruptedSupplierId.trim() || null,
      disrupted_facility_id: disruptedFacilityId.trim() || null,
      component_id: componentId.trim() || null,
      product_id: productId.trim() || null,
      mode,
      period: period.trim(),
      required_spec_keywords: parseSpecKeywords(specKeywordsText),
      include_candidate_relationships: includeCandidateRelationships,
      allow_conditional_alternatives: allowConditionalAlternatives,
    };

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    inFlightRef.current = true;
    setSimulating(true);
    setValidationError(null);
    setApiError(null);

    void sccsApi
      .runOperationalSimulation(payload, controller.signal)
      .then((res) => {
        if (!res.data) return;
        const simData = res.data;
        recordRun(payload, simData);
        setSelectedBuyerId(simData.affected_buyers[0]?.buyer_company_id ?? null);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setApiError((err as Error)?.message ?? "Operational simulation request failed.");
      })
      .finally(() => {
        inFlightRef.current = false;
        setSimulating(false);
      });
  };

  const selectedBuyer: AffectedBuyerImpact | null = useMemo(() => {
    if (!result || result.affected_buyers.length === 0) return null;
    return (
      result.affected_buyers.find((b) => b.buyer_company_id === selectedBuyerId) ??
      result.affected_buyers[0]
    );
  }, [result, selectedBuyerId]);

  // Derived visualization series strictly from backend totals (never fabricated)
  const scenarioBreakdownBars: BarDatum[] = useMemo(() => {
    const sc = result?.totals_scenario_stress_test;
    if (!result || result.mode !== "scenario_stress_test" || !sc || sc.total_scenario_demand <= 0) {
      return [];
    }
    return [
      {
        id: "inv_applied",
        label: "Scenario Inventory Applied",
        value: sc.total_scenario_inventory_applied,
        subLabel: "Hypothetical buffer draw",
        color: "#38BDF8",
      },
      {
        id: "alt_allocated",
        label: "Alternative Supply Allocated",
        value: sc.total_alternative_capacity_allocated,
        subLabel: "Qualified scenario pool",
        color: "#34D399",
      },
      {
        id: "unmet_residual",
        label: "Residual Unmet Demand",
        value: sc.total_residual_unmet_demand,
        subLabel: "Unfilled scenario gap",
        color: "#F43F5E",
      },
    ];
  }, [result]);

  const buyerDemandBars: BarDatum[] = useMemo(() => {
    if (!result || result.mode !== "scenario_stress_test") return [];
    const withDemand = result.affected_buyers.filter((b) => b.demand.quantity !== null);
    if (withDemand.length === 0) return [];
    return withDemand.map((b) => ({
      id: b.buyer_company_id,
      label: b.buyer_company_name,
      value: b.residual_unmet_demand ?? 0,
      secondaryValue: b.demand.quantity ?? 0,
      subLabel:
        b.unmet_demand_pct !== null
          ? `${b.unmet_demand_pct.toFixed(1)}% unmet`
          : formatShortageStatus(b.shortage_status),
      color: (b.residual_unmet_demand ?? 0) > 0 ? "#F43F5E" : "#34D399",
    }));
  }, [result]);

  const altCapacityPoolBars: BarDatum[] = useMemo(() => {
    if (!result || result.mode !== "scenario_stress_test") return [];
    const seen = new Map<string, AssessedAlternativePoolItem>();
    for (const item of result.alternative_suppliers_assessed) {
      if (item.capacity_value !== null && !seen.has(item.candidate_supplier_id)) {
        seen.set(item.candidate_supplier_id, item);
      }
    }
    return Array.from(seen.values()).map((item) => ({
      id: item.candidate_supplier_id,
      label: item.candidate_supplier_name,
      value: item.remaining_pool_capacity,
      secondaryValue: item.capacity_value ?? undefined,
      subLabel: `${item.eligibility} · Remaining of ${formatQuantityUnit(item.capacity_value, item.capacity_unit)}`,
      color: item.remaining_pool_capacity > 0 ? "#38BDF8" : "#F59E0B",
    }));
  }, [result]);

  const accountingIdentity = useMemo(() => {
    const sc = result?.totals_scenario_stress_test;
    if (!sc || !sc.scenario_data_available_for_target) return null;
    const sum =
      sc.total_scenario_inventory_applied +
      sc.total_alternative_capacity_allocated +
      sc.total_residual_unmet_demand;
    const balanced = Math.abs(sum - sc.total_scenario_demand) < 1e-6;
    return {
      demand: sc.total_scenario_demand,
      sum,
      balanced,
      unit: sc.unit,
    };
  }, [result]);

  const buyerColumns: DataTableColumn<AffectedBuyerImpact>[] = [
    {
      key: "buyer",
      header: "Affected Buyer",
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-slate-100">{row.buyer_company_name}</span>
          <span className="font-mono text-[11px] text-slate-400">{row.buyer_company_id}</span>
        </div>
      ),
    },
    {
      key: "evidence",
      header: "Relationship Basis",
      render: (row) => (
        <div className="flex flex-col gap-1">
          <EvidenceStatusBadge status={row.relationship_evidence_status} />
          <span className="text-[11px] text-slate-400">{row.relationship_match_basis}</span>
        </div>
      ),
    },
    {
      key: "demand",
      header: "Demand",
      align: "right",
      render: (row) =>
        row.demand.quantity !== null ? (
          <div className="flex flex-col items-end gap-0.5">
            <span className="font-mono tabular-nums text-slate-100">
              {formatQuantityUnit(row.demand.quantity, row.demand.unit)}
            </span>
            <MeasurementStatusBadge status={row.demand.provenance} />
          </div>
        ) : (
          <UnavailableState label="Unknown / Unavailable" reason="No disclosed physical buyer demand." />
        ),
    },
    {
      key: "inventory",
      header: "Physical Inventory",
      align: "right",
      render: (row) =>
        row.inventory.usable_physical_quantity !== null ? (
          <div className="flex flex-col items-end gap-0.5">
            <span className="font-mono tabular-nums text-[#F5B841]">
              {formatQuantityUnit(row.inventory.applied_quantity ?? row.inventory.usable_physical_quantity, row.inventory.unit)}
            </span>
            <span className="text-[11px] text-slate-400">
              of {formatQuantityUnit(row.inventory.usable_physical_quantity, row.inventory.unit)} buffer
            </span>
          </div>
        ) : (
          <div className="flex flex-col items-end gap-0.5">
            <UnavailableState label="Unknown / Unavailable" reason="No verified component-level physical stock." />
            {row.inventory.excluded_financial_balance_sheet_records > 0 ? (
              <span className="text-[11px] text-amber-300">
                {row.inventory.excluded_financial_balance_sheet_records} USD balance excluded
              </span>
            ) : null}
          </div>
        ),
    },
    {
      key: "alt_alloc",
      header: "Alt Allocated",
      align: "right",
      render: (row) => (
        <span className="font-mono tabular-nums text-emerald-300">
          {row.total_alternative_allocated > 0
            ? formatQuantityUnit(
                row.total_alternative_allocated,
                row.alternative_allocations[0]?.unit ?? result?.disruption_target.unit
              )
            : "0"}
        </span>
      ),
    },
    {
      key: "unmet",
      header: "Residual Unmet",
      align: "right",
      render: (row) =>
        row.residual_unmet_demand !== null ? (
          <div className="flex flex-col items-end gap-0.5">
            <span
              className={`font-mono font-medium tabular-nums ${
                row.residual_unmet_demand > 0 ? "text-rose-400" : "text-emerald-400"
              }`}
            >
              {formatQuantityUnit(row.residual_unmet_demand, row.demand.unit)}
            </span>
            {row.unmet_demand_pct !== null ? (
              <span className="font-mono text-[11px] text-[#A8987D]">
                {row.unmet_demand_pct.toFixed(1)}% unmet
              </span>
            ) : null}
          </div>
        ) : (
          <UnavailableState label="Unknown / Unavailable" />
        ),
    },
    {
      key: "action",
      header: "Inspect",
      align: "right",
      render: (row) => {
        const isSelected = selectedBuyer?.buyer_company_id === row.buyer_company_id;
        return (
          <button
            type="button"
            onClick={() => setSelectedBuyerId(row.buyer_company_id)}
            className={`inline-flex h-7 items-center rounded-md border px-2.5 text-xs font-medium transition-colors ${
              isSelected
                ? "border-[#D99B38]/60 bg-[#D99B38]/16 text-[#F5D692]"
                : "border-seam bg-basalt text-slate-200 hover:border-seam-strong"
            }`}
          >
            {isSelected ? "Inspecting" : "Details"}
          </button>
        );
      },
    },
  ];

  const alternativePoolColumns: DataTableColumn<AssessedAlternativePoolItem>[] = [
    {
      key: "supplier",
      header: "Candidate Supplier",
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-slate-100">{row.candidate_supplier_name}</span>
          <span className="font-mono text-[11px] text-slate-400">
            {row.candidate_supplier_id} • for {row.buyer_company_id}
          </span>
        </div>
      ),
    },
    {
      key: "eligibility",
      header: "Eligibility",
      render: (row) => <CompatibilityStatusBadge status={row.eligibility} />,
    },
    {
      key: "qualification",
      header: "Qualification & Facility",
      render: (row) => (
        <div className="flex flex-col gap-0.5 text-xs">
          <span className="text-slate-200">{row.qualification_status}</span>
          <span className="text-[11px] text-slate-400">
            {row.has_manufacturing_facility
              ? "Manufacturing facility verified"
              : row.headquarters_only
                ? "Headquarters-only record"
                : "No mfg facility proof"}
          </span>
        </div>
      ),
    },
    {
      key: "capacity",
      header: "Capacity Pool",
      align: "right",
      render: (row) =>
        row.capacity_value !== null ? (
          <div className="flex flex-col items-end gap-0.5">
            <span className="font-mono tabular-nums text-slate-100">
              {formatQuantityUnit(row.capacity_value, row.capacity_unit)}
            </span>
            <span className="font-mono text-[11px] text-[#F5B841]">
              Remaining: {formatQuantityUnit(row.remaining_pool_capacity, row.capacity_unit)}
            </span>
          </div>
        ) : (
          <UnavailableState label="Unknown / Unavailable" reason="Capacity unavailable or scenario-only excluded." />
        ),
    },
    {
      key: "reasons",
      header: "Eligibility Rationale",
      render: (row) => (
        <ul className="m-0 list-disc space-y-0.5 pl-4 text-[11px] text-[#A8987D]">
          {row.reasons.slice(0, 3).map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      ),
    },
  ];

  const formulationColumns: DataTableColumn<FormulationDependencyItem>[] = [
    {
      key: "product",
      header: "Product",
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-slate-100">{row.product_name}</span>
          <span className="font-mono text-[11px] text-slate-400">{row.product_id}</span>
        </div>
      ),
    },
    {
      key: "company",
      header: "Manufacturer / Holder",
      render: (row) => <span className="text-slate-200">{row.company_name}</span>,
    },
    {
      key: "evidence",
      header: "Evidence & Type",
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <EvidenceStatusBadge status={row.evidence_status} />
          <StatusBadge label="Formulation Composition" variant="amber" />
        </div>
      ),
    },
    {
      key: "note",
      header: "Provenance Note",
      render: (row) => <span className="text-xs text-[#A8987D]">{row.provenance_note}</span>,
    },
  ];

  if (bootstrapLoading) {
    return <LoadingSkeleton rows={5} label="Loading operational catalog, companies, and scenario registry..." />;
  }

  if (bootstrapError) {
    return (
      <ErrorState
        title="Operational Simulation Workbench unavailable"
        message={bootstrapError}
        onRetry={handleRetryBootstrap}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Architecture Boundary Callout */}
      <section className="rounded-lg border border-seam bg-carbon p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label="Operational Intelligence (O3/O4)" variant="teal" />
              <StatusBadge label="250-Node Structural Engine Untouched" variant="neutral" />
            </div>
            <h2 className="mt-2 mb-1 font-display text-lg font-medium text-slate-100">
              Product-Aware Operational Disruption Simulation Workbench
            </h2>
            <p className="m-0 max-w-3xl text-xs leading-relaxed text-[#A8987D]">
              Configure supplier, facility, component, and product disruptions directly against the
              FastAPI operational simulation engine. Real-world <strong className="text-slate-200">Evidence-Only</strong> audits
              are strictly isolated from hypothetical <strong className="text-amber-200">Scenario Stress Tests</strong>.
            </p>
          </div>
          {scenarioValidation ? (
            <div className="flex flex-col items-end gap-1 rounded-lg border border-seam bg-basalt px-3.5 py-2 text-right">
              <span className="text-[11px] text-slate-400">Scenario Registry Consistency</span>
              <div className="flex items-center gap-1.5">
                {scenarioValidation.is_valid ? (
                  <CheckCircle2 size={14} className="text-emerald-400" aria-hidden="true" />
                ) : (
                  <AlertTriangle size={14} className="text-amber-400" aria-hidden="true" />
                )}
                <span className="font-mono text-xs font-medium text-slate-100">
                  {scenarioValidation.valid_pathway_count}/{scenarioValidation.pathway_count} Valid Pathways
                </span>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Step-by-Step Simulation Configuration Form */}
      <form
        onSubmit={executeSimulation}
        noValidate
        className="flex flex-col gap-5 rounded-lg border border-seam bg-carbon p-5"
      >
        {/* Step 1: Simulation Mode Selector */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <img
                src={SUPPLYSIGHT_ASSETS.analytics.disruption}
                alt="Disruption pathway analysis visual"
                className="hidden h-10 w-16 shrink-0 rounded-md border border-[#284C85] object-cover sm:block"
              />
              <div>
                <h3 className="m-0 font-display text-sm font-medium text-[#F8F4EA]">
                  1. Select Execution Mode
                </h3>
                <p className="mt-0.5 mb-0 text-xs text-[#879AB8]">
                  Defaults to Evidence-Only so missing measurements remain explicit and never fabricate physical shortages.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-seam bg-basalt px-3 text-xs font-medium text-slate-200 transition-colors hover:border-seam-strong"
            >
              <RotateCcw size={13} strokeWidth={1.6} aria-hidden="true" />
              Reset form
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2" role="radiogroup" aria-label="Operational simulation mode">
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${
                mode === "evidence_only"
                  ? "border-[#E5B84B]/70 bg-[#E5B84B]/10"
                  : "border-seam bg-basalt hover:border-seam-strong"
              }`}
            >
              <input
                type="radio"
                name="simulation-mode"
                value="evidence_only"
                checked={mode === "evidence_only"}
                onChange={() => {
                  setMode("evidence_only");
                  setValidationError(null);
                }}
                className="mt-0.5 accent-amber-400"
              />
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-sm font-medium text-slate-100">
                    Evidence-Only Mode
                  </span>
                  <StatusBadge label="Default • Real Disclosures" variant="emerald" />
                </div>
                <p className="m-0 text-xs leading-relaxed text-[#9CB2D4]">
                  Evaluates verified/disclosed (and optional candidate) supply relationships only.
                  Excludes scenario inventory, scenario demand, and hypothetical capacities; unknown measurements stay unknown.
                </p>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${
                mode === "scenario_stress_test"
                  ? "border-amber-400/60 bg-amber-400/[0.08]"
                  : "border-seam bg-basalt hover:border-seam-strong"
              }`}
            >
              <input
                type="radio"
                name="simulation-mode"
                value="scenario_stress_test"
                checked={mode === "scenario_stress_test"}
                onChange={() => {
                  setMode("scenario_stress_test");
                  setValidationError(null);
                }}
                className="mt-0.5 accent-amber-400"
              />
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-sm font-medium text-slate-100">
                    Scenario Stress-Test Mode
                  </span>
                  <StatusBadge label="Hypothetical Assumptions" variant="iris" />
                </div>
                <p className="m-0 text-xs leading-relaxed text-[#A8987D]">
                  Applies explicitly segregated scenario assumptions from <code className="font-mono text-[11px] text-amber-200">data/operational/scenarios/</code> to
                  stress-test buffer coverage, capacity allocation, and residual unmet demand.
                </p>
              </div>
            </label>
          </div>

          {mode === "scenario_stress_test" ? (
            <div className="flex flex-col gap-3">
              <ScenarioWarningBanner
                title="Scenario Stress-Test Warning (Hypothetical Quantities Active)"
                message="Outputs in this mode use unverified scenario demand, assumed safety buffers, and scenario supplier capacities. Treat residual unmet demand and alternative allocations strictly as stress-test exercises, never real-world forecasts."
              />

              {scenarioPathways.length > 0 ? (
                <div className="rounded-lg border border-amber-400/20 bg-basalt px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-amber-200">
                      Validated Scenario Pathways ({scenarioPathways.length})
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Click a validated pathway to populate target inputs
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {scenarioPathways.map((pathway) => {
                      const active =
                        disruptedSupplierId === (pathway.supplier_ids[0] ?? "") &&
                        componentId === pathway.component_id;
                      return (
                        <button
                          key={`${pathway.component_id}-${pathway.supplier_ids.join("_")}`}
                          type="button"
                          onClick={() => applyScenarioPreset(pathway)}
                          className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                            active
                              ? "border-amber-400/60 bg-amber-400/15 text-amber-100"
                              : "border-seam bg-carbon text-slate-200 hover:border-amber-400/40"
                          }`}
                        >
                          <FlaskConical size={12} className="shrink-0 text-amber-300" aria-hidden="true" />
                          <span>
                            {pathway.supplier_ids[0]?.toUpperCase()} → {pathway.component_name}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            ({pathway.unit} · {pathway.period})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Step 2: Target Configuration */}
        <div className="flex flex-col gap-3 border-t border-seam pt-4">
          <h3 className="m-0 font-display text-sm font-medium text-slate-100">
            2. Configure Disrupted Entity & Component
          </h3>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor="sim-industry" className="text-[11px] font-medium text-slate-400">
                Industry Scope (Optional)
              </label>
              <select
                id="sim-industry"
                value={industry}
                onChange={(e) => handleIndustryChange(e.target.value as "" | IndustryType)}
                className="h-9 w-full min-w-0 rounded-lg border border-seam bg-basalt px-3 text-xs text-slate-100 focus:border-[#D99B38] focus:outline-none"
              >
                <option value="">All Industries (Auto-infer)</option>
                {(Object.keys(INDUSTRY_LABELS) as IndustryType[]).map((ind) => (
                  <option key={ind} value={ind}>
                    {INDUSTRY_LABELS[ind]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor="sim-supplier" className="text-[11px] font-medium text-slate-400">
                Disrupted Supplier
              </label>
              <select
                id="sim-supplier"
                value={disruptedSupplierId}
                onChange={(e) => {
                  setDisruptedSupplierId(e.target.value);
                  setValidationError(null);
                }}
                className="h-9 w-full min-w-0 rounded-lg border border-seam bg-basalt px-3 text-xs text-slate-100 focus:border-[#D99B38] focus:outline-none"
              >
                <option value="">None (Resolve via Facility ID)</option>
                {filteredCompanies.map((c) => (
                  <option key={c.company_id} value={c.company_id}>
                    {c.official_name} ({c.company_id}) — {INDUSTRY_LABELS[c.industry]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor="sim-facility" className="text-[11px] font-medium text-slate-400">
                Disrupted Facility ID (Optional)
              </label>
              <input
                id="sim-facility"
                type="text"
                value={disruptedFacilityId}
                onChange={(e) => {
                  setDisruptedFacilityId(e.target.value);
                  setValidationError(null);
                }}
                placeholder="e.g. fac_tsm_fab18"
                className="h-9 w-full min-w-0 rounded-lg border border-seam bg-basalt px-3 font-mono text-xs text-slate-100 placeholder:text-[#5F6F87] focus:border-[#D99B38] focus:outline-none"
              />
            </div>

            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor="sim-component" className="text-[11px] font-medium text-slate-400">
                Target Component
              </label>
              <select
                id="sim-component"
                value={componentId}
                onChange={(e) => {
                  setComponentId(e.target.value);
                  setValidationError(null);
                }}
                className="h-9 w-full min-w-0 rounded-lg border border-seam bg-basalt px-3 text-xs text-slate-100 focus:border-[#D99B38] focus:outline-none"
              >
                <option value="">None (Infer from Product BOM)</option>
                {filteredComponents.map((comp) => (
                  <option key={comp.component_id} value={comp.component_id}>
                    {comp.component_name} ({comp.unit_of_measure})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor="sim-product" className="text-[11px] font-medium text-slate-400">
                Target Product Filter (Optional)
              </label>
              <select
                id="sim-product"
                value={productId}
                onChange={(e) => {
                  setProductId(e.target.value);
                  setValidationError(null);
                }}
                className="h-9 w-full min-w-0 rounded-lg border border-seam bg-basalt px-3 text-xs text-slate-100 focus:border-[#D99B38] focus:outline-none"
              >
                <option value="">All affected products</option>
                {filteredProducts.map((prod) => (
                  <option key={prod.product_id} value={prod.product_id}>
                    {prod.product_name} ({prod.product_id})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor="sim-period" className="text-[11px] font-medium text-slate-400">
                Simulation Period
              </label>
              <input
                id="sim-period"
                type="text"
                value={period}
                onChange={(e) => {
                  setPeriod(e.target.value);
                  setValidationError(null);
                }}
                placeholder="2026 or 2026-Q1"
                className="h-9 w-full min-w-0 rounded-lg border border-seam bg-basalt px-3 font-mono text-xs text-slate-100 placeholder:text-[#5F6F87] focus:border-[#D99B38] focus:outline-none"
              />
            </div>
          </div>

          {formulationBomNotice ? (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-3.5 py-2.5 text-xs text-amber-200">
              <Info size={14} className="mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />
              <span>{formulationBomNotice}</span>
            </div>
          ) : null}
        </div>

        {/* Step 3: Allocation & Policy Parameters */}
        <div className="flex flex-col gap-3 border-t border-seam pt-4">
          <h3 className="m-0 font-display text-sm font-medium text-slate-100">
            3. Policy Options & Contract Parameters
          </h3>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor="sim-spec-keywords" className="text-[11px] font-medium text-slate-400">
                Required Specification Keywords (Comma-Separated)
              </label>
              <input
                id="sim-spec-keywords"
                type="text"
                value={specKeywordsText}
                onChange={(e) => setSpecKeywordsText(e.target.value)}
                placeholder="e.g. EUV, 800V, SiC"
                className="h-9 w-full min-w-0 rounded-lg border border-seam bg-basalt px-3 text-xs text-slate-100 placeholder:text-[#5F6F87] focus:border-[#D99B38] focus:outline-none"
              />
            </div>

            <div className="flex flex-col justify-center gap-2 rounded-lg border border-seam bg-basalt px-3.5 py-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={includeCandidateRelationships}
                  onChange={(e) => setIncludeCandidateRelationships(e.target.checked)}
                  className="accent-amber-400"
                />
                <span>Include unverified candidate relationships (clearly labeled separately)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={allowConditionalAlternatives}
                  onChange={(e) => setAllowConditionalAlternatives(e.target.checked)}
                  className="accent-amber-400"
                />
                <span>Allow conditionally eligible alternatives to receive scenario capacity</span>
              </label>
            </div>
          </div>

          <p className="m-0 text-[11px] leading-relaxed text-slate-400">
            Request contract boundary: <code className="font-mono text-slate-300">POST /api/v1/operational/simulate</code> accepts target
            identifiers, execution mode, period, specification keywords, and policy flags only. Facility directory lookup and
            arbitrary client-side inventory/demand overrides are intentionally omitted to prevent unvalidated parameters; scenario quantities
            originate strictly from <code className="font-mono text-slate-300">data/operational/scenarios/</code>.
          </p>
        </div>

        {/* Inline Client Validation / API Errors & Submit Action */}
        {validationError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
          >
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />
            <div>
              <span className="font-medium">Configuration validation: </span>
              <span>{validationError}</span>
            </div>
          </div>
        ) : null}

        {apiError ? (
          <ErrorState
            title="Simulation rejected or failed"
            message={apiError}
          />
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-seam pt-4">
          <div className="flex items-center gap-2 text-xs text-[#A8987D]">
            <span>Active mode:</span>
            <StatusBadge
              label={mode === "evidence_only" ? "Evidence-Only" : "Scenario Stress Test"}
              variant={mode === "evidence_only" ? "emerald" : "iris"}
            />
          </div>

          <button
            type="submit"
            disabled={simulating}
            aria-busy={simulating}
            className={`inline-flex h-10 items-center gap-2 rounded-md px-5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              mode === "scenario_stress_test"
                ? "bg-amber-400 text-slate-950 hover:bg-amber-300"
                : "border border-[#E5B84B]/80 bg-[#E5B84B] text-[#061020] hover:bg-[#F3CA62]"
            }`}
          >
            <Play size={14} strokeWidth={2} aria-hidden="true" />
            {simulating
              ? "Running Operational Simulation..."
              : mode === "evidence_only"
                ? "Run Evidence-Only Audit"
                : "Run Scenario Stress Test"}
          </button>
        </div>
      </form>

      {/* Ephemeral Session Comparison Strip (Honest Browser Session Only) */}
      {sessionRuns.length > 0 ? (
        <section
          aria-label="Current session simulation runs"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-seam bg-carbon px-4 py-3"
        >
          <div className="flex items-center gap-2 text-xs text-[#A8987D]">
            <History size={14} className="shrink-0 text-[#F5B841]" aria-hidden="true" />
            <span className="font-medium text-slate-200">Current Browser Session Runs</span>
            <span className="text-[11px] text-slate-400">(In-memory only · Not saved server-side)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {sessionRuns.map((entry) => {
              const active = result === entry.result;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    selectRun(entry.id);
                    setSelectedBuyerId(entry.result.affected_buyers[0]?.buyer_company_id ?? null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                    active
                      ? "border-[#D99B38]/60 bg-[#D99B38]/16 text-[#F5D692]"
                      : "border-seam bg-basalt text-slate-300 hover:border-seam-strong"
                  }`}
                >
                  <StatusBadge
                    label={entry.result.mode === "evidence_only" ? "Evidence" : "Scenario"}
                    variant={entry.result.mode === "evidence_only" ? "emerald" : "iris"}
                  />
                  <span>{entry.result.disruption_target.disrupted_supplier_id.toUpperCase()}</span>
                  <span className="font-mono text-[10px] text-slate-400">{entry.executedAtLabel}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Simulation Results Dashboard */}
      {!result ? (
        <EmptyState
          title="No simulation executed yet"
          message="Configure a supplier/facility and component above, choose Evidence-Only or Scenario Stress Test, and run the operational simulation."
        />
      ) : (
        <div className="flex flex-col gap-6">
          {/* Result Header & Target Provenance */}
          <section className="flex flex-col gap-4 rounded-lg border border-seam bg-carbon p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    label={
                      result.mode === "evidence_only"
                        ? "MODE: EVIDENCE-ONLY AUDIT"
                        : "MODE: SCENARIO STRESS TEST"
                    }
                    variant={result.mode === "evidence_only" ? "emerald" : "iris"}
                  />
                  <IndustryBadge industry={result.disruption_target.industry} />
                  <StatusBadge label={`Period ${result.period}`} variant="neutral" />
                  <StatusBadge label={`Phase ${result.phase}`} variant="neutral" />
                </div>
                <h3 className="mt-1 mb-0 font-display text-base font-medium text-slate-100">
                  Disruption Target: {result.disruption_target.disrupted_supplier_name} —{" "}
                  <span className="text-[#F5B841]">{result.disruption_target.component_name}</span>
                </h3>
                <p className="m-0 text-xs text-[#A8987D]">
                  Supplier ID: <code className="font-mono text-slate-200">{result.disruption_target.disrupted_supplier_id}</code> ·
                  Component ID: <code className="font-mono text-slate-200">{result.disruption_target.component_id}</code> ·
                  Unit: <code className="font-mono text-slate-200">{result.disruption_target.unit}</code>
                  {result.disruption_target.product_name
                    ? ` · Product filter: ${result.disruption_target.product_name}`
                    : ""}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1 rounded-lg border border-seam bg-basalt px-3.5 py-2 text-right">
                <span className="text-[11px] text-slate-400">Scenario Registry Check</span>
                <StatusBadge
                  label={result.scenario_consistency_valid ? "Consistent" : "Consistency Warnings"}
                  variant={result.scenario_consistency_valid ? "emerald" : "amber"}
                />
              </div>
            </div>

            {result.mode === "scenario_stress_test" ? (
              <ScenarioWarningBanner
                title="Active Scenario Provenance"
                message={`Hypothetical scenario assumptions enabled for ${result.period}. All scenario-derived capacities, safety buffers, demands, and shortages below are labeled separately from verified disclosures.`}
              />
            ) : null}

            {/* Facility & Resolution Notes */}
            {result.disruption_target.disrupted_facility_id ||
            result.disruption_target.resolution_notes.length > 0 ? (
              <div className="rounded-lg border border-seam bg-basalt px-4 py-3 text-xs text-[#A8987D]">
                {result.disruption_target.disrupted_facility_id ? (
                  <p className="m-0 mb-1.5 text-slate-200">
                    Targeted Facility:{" "}
                    <code className="font-mono text-[#F5B841]">
                      {result.disruption_target.disrupted_facility_id}
                    </code>{" "}
                    · Role: {result.disruption_target.disrupted_facility_role ?? "Unknown"} · Manufacturing
                    Capable:{" "}
                    {result.disruption_target.disrupted_facility_manufacturing_capable === null
                      ? "Unknown"
                      : result.disruption_target.disrupted_facility_manufacturing_capable
                        ? "Yes"
                        : "No"}
                  </p>
                ) : null}
                {result.disruption_target.resolution_notes.map((note, idx) => (
                  <p key={idx} className="m-0 leading-relaxed">
                    {note}
                  </p>
                ))}
              </div>
            ) : null}

            {/* Disrupted Supplier Baseline */}
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-seam bg-basalt px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-400">
                    Real Disclosed Supplier Capacity
                  </span>
                  <MeasurementStatusBadge status={result.disrupted_supplier_baseline.real_capacity_status} />
                </div>
                <div className="mt-2 font-mono text-sm font-medium text-slate-100">
                  {result.disrupted_supplier_baseline.real_disclosed_capacity !== null
                    ? formatQuantityUnit(
                        result.disrupted_supplier_baseline.real_disclosed_capacity,
                        result.disrupted_supplier_baseline.unit
                      )
                    : "Unknown / Unavailable"}
                </div>
              </div>

              <div className="rounded-lg border border-seam bg-basalt px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-400">
                    Scenario Assumed Capacity
                  </span>
                  {result.mode === "scenario_stress_test" ? (
                    <StatusBadge label="Scenario Assumption" variant="iris" />
                  ) : (
                    <StatusBadge label="Excluded in Evidence-Only" variant="neutral" />
                  )}
                </div>
                <div className="mt-2 font-mono text-sm font-medium text-slate-100">
                  {result.disrupted_supplier_baseline.scenario_assumed_capacity !== null
                    ? formatQuantityUnit(
                        result.disrupted_supplier_baseline.scenario_assumed_capacity,
                        result.disrupted_supplier_baseline.unit
                      )
                    : "Unknown / Unavailable"}
                </div>
              </div>

              <div className="rounded-lg border border-seam bg-basalt px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-400">
                    Scenario Assumed Lead Time
                  </span>
                  <StatusBadge
                    label={
                      result.disrupted_supplier_baseline.scenario_assumed_lead_time_days !== null
                        ? "Scenario Lead Time"
                        : "Unavailable"
                    }
                    variant={
                      result.disrupted_supplier_baseline.scenario_assumed_lead_time_days !== null
                        ? "iris"
                        : "neutral"
                    }
                  />
                </div>
                <div className="mt-2 font-mono text-sm font-medium text-slate-100">
                  {result.disrupted_supplier_baseline.scenario_assumed_lead_time_days !== null
                    ? `${result.disrupted_supplier_baseline.scenario_assumed_lead_time_days} days`
                    : "Unknown / Unavailable"}
                </div>
              </div>
            </div>
          </section>

          {/* Actual Evidence Totals (ALWAYS rendered cleanly & separately) */}
          <section aria-label="Actual evidence totals" className="flex flex-col gap-3 rounded-lg border border-seam bg-carbon p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-[#F5B841]" aria-hidden="true" />
                <h3 className="m-0 font-display text-sm font-medium text-slate-100">
                  Actual Disclosed & Candidate Evidence Summary
                </h3>
              </div>
              <StatusBadge
                label={
                  result.totals_actual_evidence.physical_shortage_calculable_from_real_data_only
                    ? "Real Physical Shortage Calculable"
                    : "Real Physical Shortage Not Calculable"
                }
                variant={
                  result.totals_actual_evidence.physical_shortage_calculable_from_real_data_only
                    ? "emerald"
                    : "amber"
                }
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MetricReadout
                label="Affected Buyers (Real Links)"
                value={result.totals_actual_evidence.affected_buyer_count}
                tone="teal"
                hint={`${result.totals_actual_evidence.disclosed_or_verified_relationships} disclosed · ${result.totals_actual_evidence.candidate_relationships_unverified} candidate`}
              />
              <MetricReadout
                label="Formulation BOM Refs"
                value={result.totals_actual_evidence.formulation_composition_references}
                tone={result.totals_actual_evidence.formulation_composition_references > 0 ? "amber" : "default"}
                hint="Drug/ingredient composition (non-procurement)"
              />
              <MetricReadout
                label="Excluded SEC USD Balances"
                value={result.totals_actual_evidence.excluded_financial_balance_sheet_records}
                tone={result.totals_actual_evidence.excluded_financial_balance_sheet_records > 0 ? "amber" : "default"}
                hint="Financial inventory excluded from physical stock"
              />
              <MetricReadout
                label="Verified Physical Inventory"
                value={
                  result.totals_actual_evidence.verified_physical_inventory_quantity !== null
                    ? formatQuantityUnit(
                        result.totals_actual_evidence.verified_physical_inventory_quantity,
                        result.disruption_target.unit
                      )
                    : "Unknown / Unavailable"
                }
                tone={
                  result.totals_actual_evidence.verified_physical_inventory_quantity !== null
                    ? "emerald"
                    : "crimson"
                }
                hint={
                  result.totals_actual_evidence.verified_supplier_capacity_available
                    ? "Verified supplier capacity available"
                    : "Supplier physical capacity unavailable"
                }
              />
            </div>

            {!result.totals_actual_evidence.physical_shortage_calculable_from_real_data_only ? (
              <div className="rounded-lg border border-seam bg-basalt px-4 py-3 text-xs leading-relaxed text-[#A8987D]">
                <strong className="text-slate-200">Why physical shortage is unknown in real evidence: </strong>
                Public SEC and corporate disclosures do not disclose component-level physical buffer quantities,
                per-buyer physical procurement demand, or available supplier capacity. Financial balance-sheet
                inventory totals ({result.totals_actual_evidence.excluded_financial_balance_sheet_records} record(s) excluded here)
                cannot substitute for physical units.
              </div>
            ) : null}
          </section>

          {/* Segregated Scenario Stress-Test Totals & Charts */}
          {result.mode === "scenario_stress_test" && result.totals_scenario_stress_test ? (
            <section
              aria-label="Scenario stress-test totals"
              className="flex flex-col gap-4 rounded-lg border border-amber-400/30 bg-amber-400/[0.04] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FlaskConical size={16} className="text-amber-300" aria-hidden="true" />
                  <h3 className="m-0 font-display text-sm font-medium text-amber-100">
                    Scenario Stress-Test Quantitative Accounting
                  </h3>
                </div>
                <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
                  <span className="max-w-full break-all rounded-md border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-200">
                    {result.totals_scenario_stress_test.provenance_label}
                  </span>
                  {accountingIdentity ? (
                    <StatusBadge
                      label={
                        accountingIdentity.balanced
                          ? "Accounting Balanced (Inv + Alt + Unmet = Demand)"
                          : "Accounting Variance Detected"
                      }
                      variant={accountingIdentity.balanced ? "emerald" : "crimson"}
                    />
                  ) : null}
                </div>
              </div>

              {!result.totals_scenario_stress_test.scenario_data_available_for_target ? (
                <EmptyState
                  title="No Scenario Measurements for Selected Target"
                  message={`No scenario demand, physical inventory, or alternative capacity pathway is configured for ${result.disruption_target.disrupted_supplier_name} / ${result.disruption_target.component_name}. Quantitative buffers remain unknown even in Scenario Stress-Test mode.`}
                />
              ) : (
                <>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <MetricReadout
                      label="Total Scenario Demand"
                      value={formatQuantityUnit(
                        result.totals_scenario_stress_test.total_scenario_demand,
                        result.totals_scenario_stress_test.unit
                      )}
                      tone="iris"
                      hint={`${result.totals_scenario_stress_test.buyers_with_scenario_demand} buyer(s) modeled · ${result.totals_scenario_stress_test.buyers_with_unknown_demand} unknown`}
                    />
                    <MetricReadout
                      label="Scenario Inventory Applied"
                      value={formatQuantityUnit(
                        result.totals_scenario_stress_test.total_scenario_inventory_applied,
                        result.totals_scenario_stress_test.unit
                      )}
                      tone="teal"
                      hint={`${result.totals_scenario_stress_test.scenario_relationships_used} scenario link(s) active`}
                    />
                    <MetricReadout
                      label="Alternative Capacity Allocated"
                      value={formatQuantityUnit(
                        result.totals_scenario_stress_test.total_alternative_capacity_allocated,
                        result.totals_scenario_stress_test.unit
                      )}
                      tone="emerald"
                      hint="Pool-capped qualified allocations"
                    />
                    <MetricReadout
                      label="Residual Unmet Demand"
                      value={formatQuantityUnit(
                        result.totals_scenario_stress_test.total_residual_unmet_demand,
                        result.totals_scenario_stress_test.unit
                      )}
                      tone={
                        result.totals_scenario_stress_test.total_residual_unmet_demand > 0
                          ? "crimson"
                          : "emerald"
                      }
                      hint={`${result.totals_scenario_stress_test.total_scenario_demand > 0 ? `${((result.totals_scenario_stress_test.total_residual_unmet_demand / result.totals_scenario_stress_test.total_scenario_demand) * 100).toFixed(1)}% unmet · ` : ""}Period ${result.totals_scenario_stress_test.period}`}
                    />
                  </div>

                  {accountingIdentity ? (
                    <div className="rounded-lg border border-amber-400/20 bg-basalt px-4 py-2.5 font-mono text-xs text-slate-200">
                      Backend Accounting Check:{" "}
                      <span className="text-[#F5B841]">
                        {formatNumber(result.totals_scenario_stress_test.total_scenario_inventory_applied)}
                      </span>{" "}
                      (inventory) +{" "}
                      <span className="text-emerald-300">
                        {formatNumber(result.totals_scenario_stress_test.total_alternative_capacity_allocated)}
                      </span>{" "}
                      (alternative supply) +{" "}
                      <span className="text-rose-300">
                        {formatNumber(result.totals_scenario_stress_test.total_residual_unmet_demand)}
                      </span>{" "}
                      (unmet) ={" "}
                      <span className="text-amber-200">
                        {formatNumber(result.totals_scenario_stress_test.total_scenario_demand)}{" "}
                        {accountingIdentity.unit}
                      </span>
                    </div>
                  ) : null}

                  <div className="grid gap-4 lg:grid-cols-2">
                    {scenarioBreakdownBars.length > 0 ? (
                      <HorizontalBarChart
                        title="Scenario Demand Fulfillment Breakdown"
                        subtitle={`Assumed demand allocation (${result.totals_scenario_stress_test.unit})`}
                        items={scenarioBreakdownBars}
                        maxValue={result.totals_scenario_stress_test.total_scenario_demand}
                        unit={result.totals_scenario_stress_test.unit}
                      />
                    ) : null}

                    {buyerDemandBars.length > 0 ? (
                      <HorizontalBarChart
                        title="Residual Unmet vs Scenario Demand by Buyer"
                        subtitle="Click a buyer bar to inspect detailed buffering & allocations"
                        items={buyerDemandBars}
                        unit={result.totals_scenario_stress_test.unit}
                        secondaryLabel="Total Demand"
                        selectedId={selectedBuyer?.buyer_company_id ?? null}
                        onSelect={(item) => setSelectedBuyerId(item.id)}
                      />
                    ) : null}
                  </div>

                  {altCapacityPoolBars.length > 0 ? (
                    <HorizontalBarChart
                      title="Alternative Supplier Remaining Pool Capacity"
                      subtitle={`Remaining capacity vs total scenario pool (${result.totals_scenario_stress_test.unit})`}
                      items={altCapacityPoolBars}
                      unit={result.totals_scenario_stress_test.unit}
                      secondaryLabel="Total Scenario Pool"
                    />
                  ) : null}
                </>
              )}
            </section>
          ) : (
            <div className="flex items-center gap-2.5 rounded-lg border border-seam bg-basalt px-4 py-3 text-xs text-[#A8987D]">
              <ShieldAlert size={15} className="shrink-0 text-[#F5B841]" aria-hidden="true" />
              <span>
                <strong>Scenario Stress-Test Totals Isolated:</strong>{" "}
                <code className="font-mono text-slate-200">totals_scenario_stress_test</code> is{" "}
                <code className="font-mono text-slate-200">null</code> in Evidence-Only mode. Hypothetical buffers,
                scenario demand, and scenario capacities are completely excluded.
              </span>
            </div>
          )}

          {/* Affected Buyers Table & Buyer Detail Inspector */}
          <section aria-label="Affected buyers and mitigation inspector" className="flex flex-col gap-4 rounded-lg border border-seam bg-carbon p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="m-0 font-display text-sm font-medium text-slate-100">
                  Affected Buyers & Downstream Exposure ({result.affected_buyers.length})
                </h3>
                <p className="mt-0.5 mb-0 text-xs text-slate-400">
                  Select any buyer row to inspect evidence citations, excluded USD balance sheets, and alternative supplier allocations.
                </p>
              </div>
            </div>

            <DataTable
              caption="Affected downstream buyers and shortage accounting"
              columns={buyerColumns}
              rows={result.affected_buyers}
              rowKey={(r) => `${r.relationship_id}-${r.buyer_company_id}`}
              emptyTitle="No downstream buyers identified"
              emptyMessage="No disclosed, candidate, or active scenario supplier links match this disrupted supplier and component under the current settings."
            />

            {selectedBuyer ? (
              <div
                aria-label="Selected buyer accounting detail"
                className="flex flex-col gap-4 rounded-lg border border-seam-strong bg-basalt p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-medium text-slate-100">
                        Buyer Inspector: {selectedBuyer.buyer_company_name}
                      </span>
                      <EvidenceStatusBadge status={selectedBuyer.relationship_evidence_status} />
                      <StatusBadge label={formatShortageStatus(selectedBuyer.shortage_status)} variant="neutral" />
                    </div>
                    <p className="mt-1 mb-0 text-xs text-[#A8987D]">
                      Relationship: <code className="font-mono text-slate-200">{selectedBuyer.relationship_id}</code> ·
                      Match basis: {selectedBuyer.relationship_match_basis}
                      {selectedBuyer.evidence_date ? ` · Evidence date: ${selectedBuyer.evidence_date}` : ""}
                    </p>
                  </div>
                  {safeExternalUrl(selectedBuyer.evidence_url) ? (
                    <a
                      href={safeExternalUrl(selectedBuyer.evidence_url) ?? undefined}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-seam bg-carbon px-2.5 text-xs text-[#F5B841] hover:border-[#D99B38]"
                    >
                      Source filing
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  ) : null}
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  <div className="rounded-lg border border-seam bg-carbon px-3.5 py-2.5">
                    <div className="text-[11px] text-slate-400">Affected Products</div>
                    {selectedBuyer.affected_products.length > 0 ? (
                      <ul className="mt-1 mb-0 list-disc space-y-0.5 pl-4 text-xs text-slate-200">
                        {selectedBuyer.affected_products.map((p) => (
                          <li key={p.product_id}>
                            {p.product_name} <span className="font-mono text-[10px] text-slate-400">({p.product_id})</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 mb-0 text-xs text-slate-400">No linked finished products recorded</p>
                    )}
                  </div>

                  <div className="rounded-lg border border-seam bg-carbon px-3.5 py-2.5">
                    <div className="text-[11px] text-slate-400">Buyer Demand & Physical Inventory</div>
                    <div className="mt-1 flex flex-col gap-1 text-xs">
                      <span className="text-slate-200">
                        Demand: {formatQuantityUnit(selectedBuyer.demand.quantity, selectedBuyer.demand.unit)}
                      </span>
                      <span className="text-slate-200">
                        Buffer Applied:{" "}
                        {formatQuantityUnit(selectedBuyer.inventory.applied_quantity, selectedBuyer.inventory.unit)}
                      </span>
                      <span className="text-slate-400">
                        Excluded USD balances: {selectedBuyer.inventory.excluded_financial_balance_sheet_records}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-seam bg-carbon px-3.5 py-2.5">
                    <div className="text-[11px] text-slate-400">Shortage Resolution</div>
                    <div className="mt-1 flex flex-col gap-1 text-xs">
                      <span className="text-emerald-300">
                        Alt Supply Allocated:{" "}
                        {selectedBuyer.total_alternative_allocated > 0
                          ? formatQuantityUnit(
                              selectedBuyer.total_alternative_allocated,
                              selectedBuyer.alternative_allocations[0]?.unit ?? result.disruption_target.unit
                            )
                          : "0"}
                      </span>
                      <span
                        className={
                          (selectedBuyer.residual_unmet_demand ?? 0) > 0 ? "text-rose-300" : "text-slate-200"
                        }
                      >
                        Residual Unmet:{" "}
                        {formatQuantityUnit(selectedBuyer.residual_unmet_demand, selectedBuyer.demand.unit)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Alternative Allocations Table for this Buyer */}
                {selectedBuyer.alternative_allocations.length > 0 ? (
                  <div>
                    <h4 className="mt-0 mb-2 text-xs font-medium text-slate-200">
                      Alternative Supplier Capacity Allocations
                    </h4>
                    <DataTable<AlternativeAllocationItem>
                      caption="Alternative supplier allocations for selected buyer"
                      rows={selectedBuyer.alternative_allocations}
                      rowKey={(a) => `${a.alternative_supplier_id}-${a.period}`}
                      columns={[
                        {
                          key: "sup",
                          header: "Alternative Supplier",
                          render: (a) => (
                            <div>
                              <span className="font-medium text-slate-100">{a.alternative_supplier_name}</span>
                              <div className="font-mono text-[10px] text-slate-400">{a.alternative_supplier_id}</div>
                            </div>
                          ),
                        },
                        {
                          key: "elig",
                          header: "Eligibility",
                          render: (a) => <CompatibilityStatusBadge status={a.eligibility} />,
                        },
                        {
                          key: "alloc",
                          header: "Allocated",
                          align: "right",
                          render: (a) => (
                            <span className="font-mono text-emerald-300">
                              {formatQuantityUnit(a.allocated_quantity, a.unit)}
                            </span>
                          ),
                        },
                        {
                          key: "rem",
                          header: "Remaining Pool",
                          align: "right",
                          render: (a) => (
                            <span className="font-mono text-[#F5B841]">
                              {formatQuantityUnit(a.remaining_pool_capacity, a.unit)}
                            </span>
                          ),
                        },
                        {
                          key: "lead",
                          header: "Lead Time",
                          align: "right",
                          render: (a) =>
                            a.lead_time_days !== null ? (
                              <span className="font-mono text-slate-200">{a.lead_time_days} d</span>
                            ) : (
                              <UnavailableState label="Unknown" />
                            ),
                        },
                        {
                          key: "prov",
                          header: "Provenance",
                          render: (a) => <MeasurementStatusBadge status={a.capacity_provenance} />,
                        },
                      ]}
                    />
                  </div>
                ) : null}

                {selectedBuyer.notes.length > 0 ? (
                  <ul className="m-0 list-disc space-y-1 pl-4 text-xs text-[#A8987D]">
                    {selectedBuyer.notes.map((n, idx) => (
                      <li key={idx}>{n}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* Formulation Dependencies (Pharmaceutical & Composition BOM Guard) */}
          {result.formulation_dependencies.length > 0 ? (
            <section className="flex flex-col gap-3 rounded-lg border border-amber-500/25 bg-carbon p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="m-0 font-display text-sm font-medium text-amber-200">
                  Formulation Composition References ({result.formulation_dependencies.length})
                </h3>
                <StatusBadge label="Non-Procurement Composition BOM" variant="amber" />
              </div>
              <DataTable
                caption="Formulation composition dependencies"
                columns={formulationColumns}
                rows={result.formulation_dependencies}
                rowKey={(r) => r.bom_item_id}
              />
            </section>
          ) : null}

          {/* Alternative Suppliers Assessed */}
          <section className="flex flex-col gap-3 rounded-lg border border-seam bg-carbon p-5">
            <div>
              <h3 className="m-0 font-display text-sm font-medium text-slate-100">
                Assessed Alternative Suppliers ({result.alternative_suppliers_assessed.length})
              </h3>
              <p className="mt-0.5 mb-0 text-xs text-slate-400">
                Strict enforcement: unknown capacity is never treated as unlimited; headquarters-only entities cannot manufacture.
              </p>
            </div>
            <DataTable
              caption="Alternative suppliers assessed across compatibility and capacity rules"
              columns={alternativePoolColumns}
              rows={result.alternative_suppliers_assessed}
              rowKey={(r) => `${r.buyer_company_id}-${r.candidate_supplier_id}`}
              emptyTitle="No alternative candidates recorded"
              emptyMessage="No peer companies in this industry had alternative supplier evaluations for the affected buyers."
            />
          </section>

          {/* Scientific Constraints Enforced */}
          <ProvenancePanel
            title="Scientific Constraints & Provenance Rules Enforced"
            subtitle="Constraints verified server-side for this simulation run."
            rows={result.scientific_constraints_enforced.map((constraint, idx) => ({
              label: `Constraint ${idx + 1}`,
              detail: constraint,
              statusNode: <StatusBadge label="Enforced" variant="emerald" />,
            }))}
          />
        </div>
      )}
    </div>
  );
}
