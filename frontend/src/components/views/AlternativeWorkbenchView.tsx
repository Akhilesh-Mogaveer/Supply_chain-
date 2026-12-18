import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Play, ShieldAlert } from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  CatalogBomMappingItem,
  CatalogComponentItem,
  CatalogProductItem,
  CompatibilityCandidateItem,
  CompatibilityStatus,
  OperationalCompanyItem,
  OperationalCompatibilityData,
} from "../../types/operational";
import { EmptyState, ErrorState, LoadingSkeleton, UnavailableState } from "../common/AsyncStates";
import { DataTable, type DataTableColumn } from "../common/DataTable";
import { MetricReadout } from "../common/KpiCard";
import {
  CompatibilityStatusBadge,
  IndustryBadge,
  MeasurementStatusBadge,
} from "../common/OperationalBadges";
import { ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { StatusBadge } from "../common/StatusBadge";

function parseSpecKeywords(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function AlternativeWorkbenchView() {
  const [companies, setCompanies] = useState<OperationalCompanyItem[]>([]);
  const [products, setProducts] = useState<CatalogProductItem[]>([]);
  const [components, setComponents] = useState<CatalogComponentItem[]>([]);
  const [bomLinks, setBomLinks] = useState<CatalogBomMappingItem[]>([]);

  const [buyerId, setBuyerId] = useState("");
  const [productId, setProductId] = useState("");
  const [componentId, setComponentId] = useState("");
  const [disruptedSupplierId, setDisruptedSupplierId] = useState("");
  const [specKeywordsText, setSpecKeywordsText] = useState("EUV");
  const [includeScenario, setIncludeScenario] = useState(false);

  const [statusFilter, setStatusFilter] = useState<"" | CompatibilityStatus>("");
  const [hideIneligibleUnlessSelected, setHideIneligibleUnlessSelected] = useState(false);
  const [candidateSearch, setCandidateSearch] = useState("");
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [evaluating, setEvaluating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<OperationalCompatibilityData | null>(null);

  const runCompatibilityRequest = useCallback(
    (
      bId: string,
      cId: string,
      dSupId: string,
      specsText: string,
      scenFlag: boolean,
      signal?: AbortSignal
    ) => {
      return sccsApi
        .evaluateOperationalCompatibility(
          {
            buyer_company_id: bId.trim(),
            component_id: cId.trim(),
            disrupted_supplier_id: dSupId.trim() || null,
            required_spec_keywords: parseSpecKeywords(specsText),
            include_scenario: scenFlag,
          },
          signal
        )
        .then((res) => {
          if (res.data) {
            setResult(res.data);
            setSelectedCandidateId(res.data.candidates[0]?.candidate_supplier_id ?? null);
            setApiError(null);
            setValidationError(null);
          }
        })
        .catch((err: unknown) => {
          if ((err as { name?: string })?.name === "AbortError") return;
          setResult(null);
          setApiError((err as Error)?.message ?? "Compatibility evaluation failed.");
        })
        .finally(() => setEvaluating(false));
    },
    []
  );

  const evaluateCompatibility = useCallback(
    (
      bId: string,
      cId: string,
      dSupId: string,
      specsText: string,
      scenFlag: boolean,
      signal?: AbortSignal
    ) => {
      const cleanBuyer = bId.trim();
      const cleanComp = cId.trim();
      const cleanSup = dSupId.trim();

      if (!cleanBuyer) {
        setValidationError("Select a buyer company before running compatibility evaluation.");
        return;
      }
      if (!cleanComp) {
        setValidationError("Select a target component before running compatibility evaluation.");
        return;
      }
      if (cleanSup && cleanSup.toLowerCase() === cleanBuyer.toLowerCase()) {
        setValidationError(
          "Disrupted supplier cannot be identical to the buyer company."
        );
        return;
      }

      setValidationError(null);
      setApiError(null);
      setEvaluating(true);
      void runCompatibilityRequest(cleanBuyer, cleanComp, cleanSup, specsText, scenFlag, signal);
    },
    [runCompatibilityRequest]
  );

  const loadCatalogInputs = useCallback((signal?: AbortSignal) => {
    return Promise.all([
      sccsApi.getOperationalCompanies({ limit: 250, offset: 0 }, signal),
      sccsApi.getOperationalCatalog({ include_scenario: false }, signal),
    ])
      .then(([compRes, catRes]) => {
        const loadedCos = compRes.data?.items ?? [];
        const loadedProds = catRes.data?.products ?? [];
        const loadedComps = catRes.data?.components ?? [];
        const loadedBoms = catRes.data?.product_component_links ?? [];

        setCompanies(loadedCos);
        setProducts(loadedProds);
        setComponents(loadedComps);
        setBomLinks(loadedBoms);
        setCatalogError(null);

        if (loadedCos.length > 0 && loadedComps.length > 0) {
          const defaultBuyer =
            loadedCos.find((c) => c.company_id === "nvda")?.company_id ??
            loadedCos[0].company_id;
          const defaultComp =
            loadedComps.find((c) => c.component_id === "comp_semi_logic_wafer_euv")?.component_id ??
            loadedComps[0].component_id;
          const defaultSup =
            loadedCos.find((c) => c.company_id === "tsm")?.company_id ?? "";
          const defaultSpecs = defaultComp === "comp_semi_logic_wafer_euv" ? "EUV" : "";

          setBuyerId((prev) => prev || defaultBuyer);
          setComponentId((prev) => prev || defaultComp);
          setDisruptedSupplierId((prev) => prev || defaultSup);
          if (defaultComp !== "comp_semi_logic_wafer_euv") {
            setSpecKeywordsText("");
          }

          return runCompatibilityRequest(
            defaultBuyer,
            defaultComp,
            defaultSup,
            defaultSpecs,
            false,
            signal
          );
        }
        return undefined;
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setCatalogError((err as Error)?.message ?? "Failed to load operational catalog inputs");
      })
      .finally(() => setCatalogLoading(false));
  }, [runCompatibilityRequest]);

  useEffect(() => {
    const controller = new AbortController();
    void loadCatalogInputs(controller.signal);
    return () => controller.abort();
  }, [loadCatalogInputs]);

  const selectedComponent = useMemo(
    () => components.find((c) => c.component_id === componentId) ?? null,
    [components, componentId]
  );

  const selectedProductBomInfo = useMemo(() => {
    if (!productId) return null;
    const links = bomLinks.filter((b) => b.product_id === productId);
    const hasFormulationOnly =
      links.length > 0 && links.every((b) => b.bom_type === "formulation_composition");
    return { links, hasFormulationOnly };
  }, [bomLinks, productId]);

  const handleProductSelect = (newProdId: string) => {
    setProductId(newProdId);
    if (!newProdId) return;
    const mapped =
      bomLinks.find(
        (b) => b.product_id === newProdId && b.bom_type === "manufacturing_procurement_bom"
      ) ?? bomLinks.find((b) => b.product_id === newProdId);
    if (mapped) {
      setComponentId(mapped.component_id);
      setValidationError(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    evaluateCompatibility(
      buyerId,
      componentId,
      disruptedSupplierId,
      specKeywordsText,
      includeScenario
    );
  };

  const filteredCandidates = useMemo(() => {
    if (!result) return [];
    const q = candidateSearch.trim().toLowerCase();
    return result.candidates.filter((c) => {
      if (statusFilter && c.eligibility !== statusFilter) return false;
      if (hideIneligibleUnlessSelected && !statusFilter && c.eligibility === "ineligible") {
        return false;
      }
      if (q) {
        const hay = `${c.candidate_supplier_id} ${c.candidate_supplier_name} ${c.reasons.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [result, statusFilter, hideIneligibleUnlessSelected, candidateSearch]);

  const selectedCandidate = useMemo(() => {
    if (filteredCandidates.length === 0) return null;
    if (selectedCandidateId) {
      const match = filteredCandidates.find((c) => c.candidate_supplier_id === selectedCandidateId);
      if (match) return match;
    }
    return filteredCandidates[0];
  }, [filteredCandidates, selectedCandidateId]);

  if (catalogLoading) {
    return <LoadingSkeleton rows={4} label="Loading catalog and compatibility parameters..." />;
  }

  if (catalogError) {
    return (
      <ErrorState
        title="Alternative Supplier Workbench unavailable"
        message={catalogError}
        onRetry={() => {
          setCatalogLoading(true);
          void loadCatalogInputs();
        }}
      />
    );
  }

  if (companies.length === 0 || components.length === 0) {
    return (
      <EmptyState
        title="Operational catalog empty"
        message="No operational pilot companies or components are available from the backend API."
      />
    );
  }

  const buyerProducts = products.filter((p) => !buyerId || p.company_id === buyerId);
  const canPresetNvdaEuv =
    companies.some((c) => c.company_id === "nvda") &&
    components.some((c) => c.component_id === "comp_semi_logic_wafer_euv");
  const canPresetGmInverter =
    companies.some((c) => c.company_id === "gm") &&
    components.some((c) => c.component_id === "comp_auto_inverter");

  const columns: DataTableColumn<CompatibilityCandidateItem>[] = [
    {
      key: "supplier",
      header: "Candidate Supplier",
      render: (r) => (
        <button
          type="button"
          onClick={() => setSelectedCandidateId(r.candidate_supplier_id)}
          className={`text-left transition-colors hover:text-teal-300 ${
            selectedCandidate?.candidate_supplier_id === r.candidate_supplier_id
              ? "text-teal-300"
              : "text-slate-100"
          }`}
        >
          <div className="font-medium">{r.candidate_supplier_name}</div>
          <div className="font-mono text-[11px] text-[#7C8CA4]">{r.candidate_supplier_id}</div>
        </button>
      ),
    },
    {
      key: "status",
      header: "Compatibility",
      render: (r) => <CompatibilityStatusBadge status={r.eligibility} />,
    },
    {
      key: "specs",
      header: "Category & Specs",
      render: (r) => (
        <div className="flex flex-col gap-0.5 text-xs">
          <span className={r.component_category_compatible ? "text-emerald-300" : "text-rose-300"}>
            {r.component_category_compatible ? "Category match" : "Category mismatch"}
          </span>
          <span className="text-[11px] text-[#7C8CA4]">
            {r.technical_spec_compatible === true
              ? "Specs verified"
              : r.technical_spec_compatible === false
                ? "Specs missing / unverified"
                : "No spec filter checked"}
          </span>
        </div>
      ),
    },
    {
      key: "facility",
      header: "Manufacturing & Qual.",
      render: (r) => (
        <div className="text-xs">
          <div className={r.has_manufacturing_facility ? "text-slate-200" : "text-amber-300"}>
            {r.headquarters_only
              ? "HQ / legal only (ineligible)"
              : r.has_manufacturing_facility
                ? `${r.manufacturing_facility_count} mfg site(s)`
                : "No facility record"}
          </div>
          <div className="font-mono text-[11px] text-[#7C8CA4]">{r.qualification_status}</div>
        </div>
      ),
    },
    {
      key: "capacity",
      header: "Capacity & Lead Time",
      render: (r) => (
        <div className="flex flex-col gap-1">
          {r.capacity_availability === "known" && r.capacity_value !== null ? (
            <span className="font-mono text-xs text-emerald-300 tabular-nums">
              {r.capacity_value.toLocaleString()} {r.capacity_unit ?? ""}
            </span>
          ) : r.capacity_availability === "scenario" && r.capacity_value !== null ? (
            <span className="font-mono text-xs text-indigo-300 tabular-nums">
              Scenario: {r.capacity_value.toLocaleString()} {r.capacity_unit ?? ""}
            </span>
          ) : (
            <MeasurementStatusBadge status="unknown" />
          )}
          <span className="text-[11px] text-[#7C8CA4]">Lead time: Unknown / Unavailable</span>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Allocation boundary notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-seam bg-carbon px-4 py-3 text-xs">
        <div className="flex items-start gap-2.5 text-[#A8B5C8]">
          <ShieldAlert size={16} strokeWidth={1.5} aria-hidden="true" className="mt-0.5 shrink-0 text-teal-300" />
          <div>
            <span className="font-medium text-slate-100">
              Read-only compatibility assessment (not supply allocation):{" "}
            </span>
            <span>
              <code className="font-mono text-teal-300">POST /api/v1/operational/compatibility</code> checks category, specification keywords, verified manufacturing sites, and buyer qualification. Quantity allocation requires Operational Simulation (O7.3); unknown capacity never equals available capacity.
            </span>
          </div>
        </div>
        {result ? (
          <StatusBadge
            label={
              result.allocation_performed
                ? `Allocated ${result.capacity_allocated}`
                : "Allocation performed: No (0 units)"
            }
            variant={result.allocation_performed ? "emerald" : "teal"}
          />
        ) : null}
      </div>

      {/* Request Form */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="m-0 font-display text-sm font-medium text-slate-100">
              Compatibility Evaluation Parameters
            </h2>
            <p className="mt-0.5 mb-0 text-xs text-[#7C8CA4]">
              Dropdowns populated live from operational companies and component catalogs
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canPresetNvdaEuv ? (
              <button
                type="button"
                onClick={() => {
                  setBuyerId("nvda");
                  setProductId("");
                  setComponentId("comp_semi_logic_wafer_euv");
                  setDisruptedSupplierId("tsm");
                  setSpecKeywordsText("EUV");
                  evaluateCompatibility("nvda", "comp_semi_logic_wafer_euv", "tsm", "EUV", includeScenario);
                }}
                className="inline-flex h-7 items-center rounded-md border border-seam-strong bg-basalt px-2.5 text-[11px] text-amber-200 hover:border-amber-400/50"
              >
                Preset: NVDA EUV (Conditional Intel)
              </button>
            ) : null}
            {canPresetNvdaEuv ? (
              <button
                type="button"
                onClick={() => {
                  setBuyerId("nvda");
                  setProductId("");
                  setComponentId("comp_semi_logic_wafer_euv");
                  setDisruptedSupplierId("tsm");
                  setSpecKeywordsText("EUV, CoWoS");
                  evaluateCompatibility("nvda", "comp_semi_logic_wafer_euv", "tsm", "EUV, CoWoS", includeScenario);
                }}
                className="inline-flex h-7 items-center rounded-md border border-seam-strong bg-basalt px-2.5 text-[11px] text-rose-200 hover:border-rose-400/50"
              >
                Preset: NVDA EUV + CoWoS (Strict)
              </button>
            ) : null}
            {canPresetGmInverter ? (
              <button
                type="button"
                onClick={() => {
                  setBuyerId("gm");
                  setProductId("");
                  setComponentId("comp_auto_inverter");
                  setDisruptedSupplierId("bwa");
                  setSpecKeywordsText("");
                  evaluateCompatibility("gm", "comp_auto_inverter", "bwa", "", includeScenario);
                }}
                className="inline-flex h-7 items-center rounded-md border border-seam-strong bg-basalt px-2.5 text-[11px] text-teal-200 hover:border-teal-400/50"
              >
                Preset: GM EV Inverter (BWA)
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="compat-buyer" className="text-xs font-medium text-[#A8B5C8]">
              Buyer Company
            </label>
            <select
              id="compat-buyer"
              value={buyerId}
              onChange={(e) => {
                setBuyerId(e.target.value);
                setProductId("");
                setValidationError(null);
              }}
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-2.5 text-xs text-slate-100"
            >
              <option value="">Select buyer...</option>
              {companies.map((co) => (
                <option key={co.company_id} value={co.company_id}>
                  {co.official_name} ({co.company_id} · {co.industry})
                </option>
              ))}
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="compat-component" className="text-xs font-medium text-[#A8B5C8]">
              Target Component
            </label>
            <select
              id="compat-component"
              value={componentId}
              onChange={(e) => {
                setComponentId(e.target.value);
                setValidationError(null);
              }}
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-2.5 text-xs text-slate-100"
            >
              <option value="">Select component...</option>
              {components.map((comp) => (
                <option key={comp.component_id} value={comp.component_id}>
                  {comp.component_name} ({comp.industry})
                </option>
              ))}
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="compat-supplier" className="text-xs font-medium text-[#A8B5C8]">
              Disrupted Supplier (Optional Exclusion)
            </label>
            <select
              id="compat-supplier"
              value={disruptedSupplierId}
              onChange={(e) => {
                setDisruptedSupplierId(e.target.value);
                setValidationError(null);
              }}
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-2.5 text-xs text-slate-100"
            >
              <option value="">None (evaluate all firms)</option>
              {companies.map((co) => (
                <option key={co.company_id} value={co.company_id}>
                  {co.official_name} ({co.company_id} · {co.industry})
                </option>
              ))}
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="compat-product" className="text-xs font-medium text-[#A8B5C8]">
              Buyer Product Helper (Optional Component Lookup)
            </label>
            <select
              id="compat-product"
              value={productId}
              onChange={(e) => handleProductSelect(e.target.value)}
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-2.5 text-xs text-slate-100"
            >
              <option value="">Direct component selection</option>
              {buyerProducts.map((p) => (
                <option key={p.product_id} value={p.product_id}>
                  {p.product_name} ({p.industry})
                </option>
              ))}
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="compat-specs" className="text-xs font-medium text-[#A8B5C8]">
              Required Tech Spec Keywords (comma-separated)
            </label>
            <input
              id="compat-specs"
              type="text"
              value={specKeywordsText}
              onChange={(e) => setSpecKeywordsText(e.target.value)}
              placeholder="e.g. EUV, CoWoS (leave blank to skip)"
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 placeholder:text-[#7C8CA4]"
            />
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-medium text-[#A8B5C8]">
              Catalog Unit &amp; Contract Mode
            </span>
            <div className="flex h-9 items-center justify-between rounded-lg border border-seam bg-basalt px-3 text-xs">
              <span className="font-mono text-[#A8B5C8]">
                Unit: {selectedComponent?.unit_of_measure ?? "Unknown"}
              </span>
              <span className="text-[11px] text-[#7C8CA4]">No quantity allocation</span>
            </div>
          </div>
        </div>

        {selectedProductBomInfo?.hasFormulationOnly ? (
          <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2 text-xs text-amber-200">
            Selected product maps to an OpenFDA drug formulation ingredient (`formulation_composition`), not a confirmed B2B procurement supplier relationship.
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-indigo-200">
              <input
                type="checkbox"
                checked={includeScenario}
                onChange={(e) => setIncludeScenario(e.target.checked)}
                className="accent-indigo-400"
              />
              <span>Include scenario-only capabilities (`SCENARIO_ONLY`)</span>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={hideIneligibleUnlessSelected}
                onChange={(e) => setHideIneligibleUnlessSelected(e.target.checked)}
                className="accent-amber-400"
              />
              <span>Hide rejected candidates</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={evaluating}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-teal-400 px-4 text-xs font-medium text-abyss transition-colors hover:bg-teal-300 disabled:opacity-60"
          >
            <Play size={13} strokeWidth={2} aria-hidden="true" />
            <span>{evaluating ? "Evaluating..." : "Evaluate alternatives"}</span>
          </button>
        </div>

        {validationError ? <ErrorState title="Request validation error" message={validationError} /> : null}
      </form>

      {includeScenario ? (
        <ScenarioWarningBanner
          title="Scenario Capabilities Active in Compatibility Check"
          message="Synthetic scenario-only capabilities are included alongside real disclosed records. Scenario capacities remain tagged explicitly and never represent verified supplier capacity."
          compact
        />
      ) : null}

      {apiError ? (
        <ErrorState
          title="Compatibility evaluation rejected or failed"
          message={apiError}
          onRetry={() =>
            evaluateCompatibility(
              buyerId,
              componentId,
              disruptedSupplierId,
              specKeywordsText,
              includeScenario
            )
          }
        />
      ) : null}

      {evaluating && !result ? (
        <LoadingSkeleton rows={4} label="Evaluating alternative suppliers..." />
      ) : null}

      {result ? (
        <>
          {/* Exact 4 Backend Compatibility Status Cards */}
          <section
            aria-label="Compatibility Status Summary"
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <MetricReadout
              label="Qualified (eligible)"
              value={result.status_counts.eligible ?? 0}
              tone="emerald"
              badge={<CompatibilityStatusBadge status="eligible" />}
              hint="eligible: Category, specs, facility, qual & known/scenario capacity"
            />
            <MetricReadout
              label="Conditional (conditionally_eligible)"
              value={result.status_counts.conditionally_eligible ?? 0}
              tone="amber"
              badge={<CompatibilityStatusBadge status="conditionally_eligible" />}
              hint="conditionally_eligible: Compatible specs, missing qual/capacity"
            />
            <MetricReadout
              label="Rejected (ineligible)"
              value={result.status_counts.ineligible ?? 0}
              tone="crimson"
              badge={<CompatibilityStatusBadge status="ineligible" />}
              hint="ineligible: Category/spec mismatch or headquarters-only"
            />
            <MetricReadout
              label="Unknown (unknown)"
              value={result.status_counts.unknown ?? 0}
              badge={<CompatibilityStatusBadge status="unknown" />}
              hint="unknown: Producer claim without verified facility record"
            />
          </section>

          {/* Filter & Search over Compatibility Candidates */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-seam bg-carbon px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["", `All (${result.total_candidates})`],
                  ["eligible", `Qualified (${result.status_counts.eligible ?? 0})`],
                  [
                    "conditionally_eligible",
                    `Conditional (${result.status_counts.conditionally_eligible ?? 0})`,
                  ],
                  ["ineligible", `Rejected (${result.status_counts.ineligible ?? 0})`],
                  ["unknown", `Unknown (${result.status_counts.unknown ?? 0})`],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setStatusFilter(val)}
                  className={`inline-flex h-7 items-center rounded-md border px-2.5 text-xs font-medium ${
                    statusFilter === val
                      ? "border-teal-400/50 bg-teal-400/10 text-teal-200"
                      : "border-seam-strong bg-basalt text-[#A8B5C8]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <IndustryBadge industry={result.buyer_industry} />
              <input
                type="search"
                value={candidateSearch}
                onChange={(e) => setCandidateSearch(e.target.value)}
                placeholder="Filter candidates or reasons..."
                aria-label="Filter compatibility candidates"
                className="h-8 w-52 rounded-lg border border-seam-strong bg-basalt px-2.5 text-xs text-slate-100 placeholder:text-[#7C8CA4]"
              />
            </div>
          </div>

          {/* Results Table + Selected Candidate Reasoning Panel */}
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(300px,1fr)]">
            <DataTable
              caption="Alternative Supplier Compatibility Results"
              columns={columns}
              rows={filteredCandidates}
              rowKey={(r) => r.candidate_supplier_id}
              emptyTitle="No matching candidates for active status filter"
              emptyMessage="Try clearing the status filter or inspect rejected reasons to see why suppliers were disqualified."
            />

            <aside
              aria-label="Candidate Compatibility Detail"
              className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5"
            >
              {selectedCandidate ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-seam pb-3">
                    <div>
                      <div className="font-mono text-[11px] text-[#7C8CA4]">
                        {selectedCandidate.candidate_supplier_id} · Buyer:{" "}
                        {selectedCandidate.buyer_company_id}
                      </div>
                      <h3 className="mt-0.5 mb-0 font-display text-sm font-medium text-slate-100">
                        {selectedCandidate.candidate_supplier_name}
                      </h3>
                    </div>
                    <CompatibilityStatusBadge status={selectedCandidate.eligibility} />
                  </div>

                  {/* Highlight conditions blocking definitive qualification on conditional candidates */}
                  {selectedCandidate.eligibility === "conditionally_eligible" ? (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                      <AlertCircle size={15} className="mt-0.5 shrink-0 text-amber-300" />
                      <div>
                        <strong>Conditional only:</strong> Technical/category capability matches,
                        but lacks confirmed qualification and/or disclosed capacity. Not cleared for
                        automatic allocation.
                      </div>
                    </div>
                  ) : selectedCandidate.eligibility === "eligible" ? (
                    <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                      <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-300" />
                      <div>
                        <strong>Qualified candidate:</strong> Compatibility &amp; qualification checks
                        passed ({result.allocation_performed ? "allocated" : "0 units allocated in compatibility mode"}).
                      </div>
                    </div>
                  ) : null}

                  <dl className="m-0 flex flex-col gap-2 text-xs">
                    <div className="flex justify-between gap-2 border-b border-seam/60 pb-1.5">
                      <dt className="text-[#7C8CA4]">Manufacturing Status</dt>
                      <dd className="m-0 font-mono text-slate-200">
                        {selectedCandidate.has_manufacturing_facility
                          ? `${selectedCandidate.manufacturing_facility_count} mfg site(s)`
                          : selectedCandidate.headquarters_only
                            ? "HQ only"
                            : "No facility"}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-seam/60 pb-1.5">
                      <dt className="text-[#7C8CA4]">Capability Evidence</dt>
                      <dd className="m-0 font-mono text-slate-200">
                        {selectedCandidate.manufacturer_capability_status}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-seam/60 pb-1.5">
                      <dt className="text-[#7C8CA4]">Buyer Qualification</dt>
                      <dd className="m-0 font-mono text-slate-200">
                        {selectedCandidate.qualification_status}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-seam/60 pb-1.5">
                      <dt className="text-[#7C8CA4]">Capacity Availability</dt>
                      <dd className="m-0">
                        {selectedCandidate.capacity_availability === "known" &&
                        selectedCandidate.capacity_value !== null ? (
                          <span className="font-mono text-emerald-300">
                            {selectedCandidate.capacity_value.toLocaleString()}{" "}
                            {selectedCandidate.capacity_unit ?? ""}
                          </span>
                        ) : selectedCandidate.capacity_availability === "scenario" &&
                          selectedCandidate.capacity_value !== null ? (
                          <span className="font-mono text-indigo-300">
                            Scenario: {selectedCandidate.capacity_value.toLocaleString()}{" "}
                            {selectedCandidate.capacity_unit ?? ""}
                          </span>
                        ) : (
                          <UnavailableState label="Unknown (0 allocatable)" />
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-seam/60 pb-1.5">
                      <dt className="text-[#7C8CA4]">Lead Time Availability</dt>
                      <dd className="m-0">
                        <UnavailableState
                          label="Unknown / Unavailable"
                          reason="Lead time is not included in /operational/compatibility output."
                        />
                      </dd>
                    </div>
                  </dl>

                  <div>
                    <h4 className="m-0 mb-2 text-xs font-medium text-slate-200">
                      Backend Compatibility &amp; Eligibility Reasons
                    </h4>
                    <ul className="m-0 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-[#A8B5C8]">
                      {selectedCandidate.reasons.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : (
                <UnavailableState label="Select a candidate row to view full compatibility reasoning" />
              )}
            </aside>
          </div>
        </>
      ) : null}
    </div>
  );
}
