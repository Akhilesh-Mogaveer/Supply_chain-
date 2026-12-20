import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  Play,
  Search,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  CatalogBomMappingItem,
  CatalogComponentItem,
  CatalogProductItem,
  CompatibilityStatus,
  OperationalCompanyItem,
  OperationalCompatibilityData,
} from "../../types/operational";
import { EmptyState, ErrorState, LoadingSkeleton, UnavailableState } from "../common/AsyncStates";
import { INDUSTRY_LABELS } from "../common/badgeLabels";
import { CompatibilityStatusBadge } from "../common/OperationalBadges";
import { ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { StatusBadge } from "../common/StatusBadge";
import { TablePagination } from "../common/TablePagination";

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
  const [page, setPage] = useState(1);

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
            setPage(1);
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

  const totalPages = Math.max(1, Math.ceil(filteredCandidates.length / 10));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pagedCandidates = filteredCandidates.slice((safePage - 1) * 10, safePage * 10);

  const selectedCandidate = useMemo(() => {
    if (filteredCandidates.length === 0) return null;
    if (selectedCandidateId) {
      const match = filteredCandidates.find((c) => c.candidate_supplier_id === selectedCandidateId);
      if (match) return match;
    }
    return pagedCandidates[0] ?? filteredCandidates[0];
  }, [filteredCandidates, pagedCandidates, selectedCandidateId]);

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

  const buyerIndustryLabel =
    result && result.buyer_industry
      ? (INDUSTRY_LABELS[result.buyer_industry] ?? result.buyer_industry)
      : "";

  return (
    <div className="flex flex-col gap-4 text-[var(--ink)]">
      {/* 1. Read-Only Compatibility Screening Safeguard Strip */}
      <div className="nb-panel-alt flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2.5 text-[var(--ink-soft)]">
          <ShieldAlert
            size={16}
            strokeWidth={1.8}
            aria-hidden="true"
            className="shrink-0 text-[var(--ink)]"
          />
          <span>
            <strong className="text-[var(--ink)]">Read-only compatibility screening:</strong>{" "}
            Passing compatibility does not guarantee physical supply availability or quantity allocation.
          </span>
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

      {/* 2. Configuration Panel */}
      <form
        onSubmit={handleSubmit}
        className="nb-panel flex flex-col gap-3.5 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] pb-2.5">
          <h2 className="font-display m-0 text-sm font-bold tracking-wider text-[var(--ink)] uppercase">
            1. Configure Buyer, Component &amp; Exclusions
          </h2>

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
                className="nb-button inline-flex h-7 items-center !bg-[var(--surface)] px-2.5 text-[11px] hover:!bg-[var(--accent)]"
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
                className="nb-button inline-flex h-7 items-center !bg-[var(--surface)] px-2.5 text-[11px] hover:!bg-[var(--accent)]"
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
                className="nb-button inline-flex h-7 items-center !bg-[var(--surface)] px-2.5 text-[11px] hover:!bg-[var(--accent)]"
              >
                Preset: GM EV Inverter (BWA)
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="compat-buyer" className="text-[11px] font-semibold text-[var(--ink-soft)]">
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
              className="nb-input h-9 w-full min-w-0 px-2.5 text-xs text-[var(--ink)]"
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
            <label htmlFor="compat-component" className="text-[11px] font-semibold text-[var(--ink-soft)]">
              Target Component
            </label>
            <select
              id="compat-component"
              value={componentId}
              onChange={(e) => {
                setComponentId(e.target.value);
                setValidationError(null);
              }}
              className="nb-input h-9 w-full min-w-0 px-2.5 text-xs text-[var(--ink)]"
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
            <label htmlFor="compat-supplier" className="text-[11px] font-semibold text-[var(--ink-soft)]">
              Disrupted Supplier (Optional)
            </label>
            <select
              id="compat-supplier"
              value={disruptedSupplierId}
              onChange={(e) => {
                setDisruptedSupplierId(e.target.value);
                setValidationError(null);
              }}
              className="nb-input h-9 w-full min-w-0 px-2.5 text-xs text-[var(--ink)]"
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
            <label htmlFor="compat-specs" className="text-[11px] font-semibold text-[var(--ink-soft)]">
              Tech Spec Keywords
            </label>
            <input
              id="compat-specs"
              type="text"
              value={specKeywordsText}
              onChange={(e) => setSpecKeywordsText(e.target.value)}
              placeholder="e.g. EUV, CoWoS (optional)"
              className="nb-input h-9 w-full min-w-0 px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
            />
          </div>
        </div>

        <details className="nb-well px-3.5 py-2 text-xs">
          <summary className="cursor-pointer font-bold text-[var(--ink)] hover:underline">
            Optional buyer product lookup
          </summary>
          <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t-2 border-[var(--ink)] pt-2.5">
            <label htmlFor="compat-product" className="text-xs font-semibold text-[var(--ink-soft)]">
              Buyer Product Helper:
            </label>
            <select
              id="compat-product"
              value={productId}
              onChange={(e) => handleProductSelect(e.target.value)}
              className="nb-input h-8 min-w-[220px] px-2.5 text-xs text-[var(--ink)]"
            >
              <option value="">Direct component selection</option>
              {buyerProducts.map((p) => (
                <option key={p.product_id} value={p.product_id}>
                  {p.product_name} ({p.industry})
                </option>
              ))}
            </select>
          </div>
        </details>

        {selectedProductBomInfo?.hasFormulationOnly ? (
          <div className="nb-panel-alt border-l-[6px] border-l-[var(--risk-high)] px-3 py-2 text-xs font-medium text-[var(--ink)]">
            Selected product maps to an OpenFDA drug formulation ingredient (`formulation_composition`), not a confirmed B2B procurement supplier relationship.
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <div className="flex flex-wrap items-center gap-3">
            <label
              className={`inline-flex h-8 cursor-pointer items-center gap-2 rounded-[4px] border-2 border-[var(--ink)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors ${
                includeScenario
                  ? "bg-[var(--accent)]"
                  : "bg-[var(--surface)] hover:bg-[var(--surface-alt)]"
              }`}
            >
              <input
                type="checkbox"
                checked={includeScenario}
                onChange={(e) => setIncludeScenario(e.target.checked)}
                className="accent-[var(--ink)]"
              />
              <span>Include scenario-only capabilities (`SCENARIO_ONLY`)</span>
            </label>

            <label
              className={`inline-flex h-8 cursor-pointer items-center gap-2 rounded-[4px] border-2 border-[var(--ink)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors ${
                hideIneligibleUnlessSelected
                  ? "bg-[var(--accent)]"
                  : "bg-[var(--surface)] hover:bg-[var(--surface-alt)]"
              }`}
            >
              <input
                type="checkbox"
                checked={hideIneligibleUnlessSelected}
                onChange={(e) => {
                  setHideIneligibleUnlessSelected(e.target.checked);
                  setPage(1);
                }}
                className="accent-[var(--ink)]"
              />
              <span>Hide rejected candidates</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={evaluating}
            className="nb-button inline-flex h-9 items-center gap-2 px-4 text-xs disabled:opacity-60"
          >
            <Play size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>{evaluating ? "Evaluating..." : "Evaluate alternatives"}</span>
          </button>
        </div>

        {validationError ? <ErrorState title="Request validation error" message={validationError} /> : null}
      </form>

      {includeScenario ? (
        <ScenarioWarningBanner
          title="Scenario Capabilities Active in Compatibility Check"
          message="Synthetic scenario-only capabilities are included alongside real disclosed records and never represent verified supplier capacity."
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
          {/* 3. Compatibility Filter Tabs Strip */}
          <div className="nb-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filter compatibility by status"
            >
              {(
                [
                  ["", `All (${result.total_candidates})`],
                  ["eligible", `Qualified (${result.status_counts.eligible ?? 0})`],
                  ["conditionally_eligible", `Conditional (${result.status_counts.conditionally_eligible ?? 0})`],
                  ["ineligible", `Rejected (${result.status_counts.ineligible ?? 0})`],
                  ["unknown", `Unknown (${result.status_counts.unknown ?? 0})`],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={statusFilter === val}
                  onClick={() => {
                    setStatusFilter(val);
                    setPage(1);
                  }}
                  className={`nb-button inline-flex h-8 items-center px-3 text-xs ${
                    statusFilter === val
                      ? ""
                      : "!bg-[var(--surface)] hover:!bg-[var(--accent)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {buyerIndustryLabel ? <StatusBadge label={buyerIndustryLabel} variant="teal" /> : null}
              <div className="relative">
                <Search
                  size={13}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--ink-muted)]"
                />
                <input
                  type="search"
                  value={candidateSearch}
                  onChange={(e) => {
                    setCandidateSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Filter candidates or reasons..."
                  aria-label="Filter compatibility candidates"
                  className="nb-input h-8 w-56 pr-2.5 pl-8 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
                />
              </div>
            </div>
          </div>

          {/* 4. Two-Column Results Area: Candidate Table (10/page) + Selected Candidate Detail */}
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(310px,1fr)]">
            <section
              aria-label="Alternative Supplier Compatibility Results"
              className="nb-panel flex min-w-0 flex-col gap-3 p-4 sm:p-5"
            >
              <div className="nb-well overflow-x-auto">
                {pagedCandidates.length === 0 ? (
                  <EmptyState
                    title="No matching candidates for active status filter"
                    message="Clear the status filter or inspect Rejected candidates to see why suppliers did not qualify."
                  />
                ) : (
                  <table className="w-full border-collapse text-left text-xs">
                    <caption className="sr-only">Alternative Supplier Compatibility Results</caption>
                    <thead>
                      <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold uppercase tracking-wide text-[var(--ink)]">
                        <th scope="col" className="px-2.5 py-2.5 whitespace-nowrap">
                          Candidate Supplier
                        </th>
                        <th scope="col" className="px-2.5 py-2.5 whitespace-nowrap">
                          Compatibility
                        </th>
                        <th scope="col" className="px-2.5 py-2.5 whitespace-nowrap">
                          Category &amp; Specs
                        </th>
                        <th scope="col" className="px-2.5 py-2.5 whitespace-nowrap">
                          Manufacturing &amp; Qual.
                        </th>
                        <th scope="col" className="px-2.5 py-2.5 whitespace-nowrap">
                          Capacity &amp; Lead Time
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--ink)]/20 bg-[var(--surface)]">
                      {pagedCandidates.map((r) => {
                        const isSelected =
                          selectedCandidate?.candidate_supplier_id === r.candidate_supplier_id;
                        return (
                          <tr
                            key={r.candidate_supplier_id}
                            className={`transition-colors ${
                              isSelected
                                ? "bg-[var(--surface-alt)]"
                                : "hover:bg-[var(--surface-alt)]"
                            }`}
                          >
                            <td className="px-2.5 py-2.5 align-middle">
                              <button
                                type="button"
                                onClick={() => setSelectedCandidateId(r.candidate_supplier_id)}
                                className="text-left text-[var(--ink)] underline decoration-[var(--accent-2)] decoration-2 underline-offset-4 hover:bg-[var(--accent)]"
                              >
                                <div className="font-bold">{r.candidate_supplier_name}</div>
                                <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                                  {r.candidate_supplier_id}
                                </div>
                              </button>
                            </td>
                            <td className="px-2.5 py-2.5 align-middle">
                              <CompatibilityStatusBadge status={r.eligibility} />
                            </td>
                            <td className="px-2.5 py-2.5 align-middle">
                              <div className="flex flex-col gap-0.5 text-xs">
                                <span
                                  className={`inline-block w-fit border-b-2 font-semibold text-[var(--ink)] ${
                                    r.component_category_compatible
                                      ? "border-[var(--risk-low)]"
                                      : "border-[var(--risk-critical)]"
                                  }`}
                                >
                                  {r.component_category_compatible
                                    ? "Category match"
                                    : "Category mismatch"}
                                </span>
                                <span className="text-[11px] text-[var(--ink-muted)]">
                                  {r.technical_spec_compatible === true
                                    ? "Specs verified"
                                    : r.technical_spec_compatible === false
                                      ? "Specs missing / unverified"
                                      : "No spec filter checked"}
                                </span>
                              </div>
                            </td>
                            <td className="px-2.5 py-2.5 align-middle text-xs">
                              <div className="font-semibold text-[var(--ink)]">
                                {r.headquarters_only
                                  ? "HQ / legal only (ineligible)"
                                  : r.has_manufacturing_facility
                                    ? `${r.manufacturing_facility_count} mfg site(s)`
                                    : "No facility record"}
                              </div>
                              <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                                {r.qualification_status}
                              </div>
                            </td>
                            <td className="px-2.5 py-2.5 align-middle">
                              <div className="flex flex-col gap-1">
                                {r.capacity_availability === "known" && r.capacity_value !== null ? (
                                  <span className="font-mono text-xs font-bold text-[var(--ink)] tabular-nums">
                                    {r.capacity_value.toLocaleString()} {r.capacity_unit ?? ""}
                                  </span>
                                ) : r.capacity_availability === "scenario" &&
                                  r.capacity_value !== null ? (
                                  <span className="font-mono text-xs font-bold text-[var(--ink)] tabular-nums">
                                    Scenario: {r.capacity_value.toLocaleString()} {r.capacity_unit ?? ""}
                                  </span>
                                ) : (
                                  <div>
                                    <StatusBadge label="Unknown / Unavailable" variant="crimson" />
                                  </div>
                                )}
                                <span className="text-[11px] text-[var(--ink-muted)]">
                                  Lead time: Unknown / Unavailable
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              <TablePagination
                page={safePage}
                pageSize={10}
                totalItems={filteredCandidates.length}
                onPageChange={setPage}
                entityLabel="candidates"
                variant="executive"
              />
            </section>

            <aside
              aria-label="Candidate Compatibility Detail"
              className="nb-panel flex flex-col gap-3.5 p-5"
            >
              {selectedCandidate ? (
                <>
                  <div className="flex items-start justify-between gap-2 border-b-2 border-[var(--ink)] pb-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                        {selectedCandidate.candidate_supplier_id} · Buyer:{" "}
                        {selectedCandidate.buyer_company_id}
                      </div>
                      <h3 className="font-display mt-1 mb-0 text-sm font-bold tracking-wide text-[var(--ink)] uppercase">
                        {selectedCandidate.candidate_supplier_name}
                      </h3>
                    </div>
                    <div className="shrink-0">
                      <CompatibilityStatusBadge status={selectedCandidate.eligibility} />
                    </div>
                  </div>

                  {selectedCandidate.eligibility === "eligible" ? (
                    <div className="nb-tile flex items-start gap-2.5 border-l-[6px] border-l-[var(--risk-low)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink)]">
                      <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[var(--ink)]" />
                      <div>
                        <strong>Qualified candidate:</strong> Compatibility &amp; qualification checks
                        passed ({result.allocation_performed ? "allocated" : "0 units allocated; no supply availability assumed"}).
                      </div>
                    </div>
                  ) : selectedCandidate.eligibility === "conditionally_eligible" ? (
                    <div className="nb-tile flex items-start gap-2.5 border-l-[6px] border-l-[var(--risk-high)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink)]">
                      <AlertCircle size={15} className="mt-0.5 shrink-0 text-[var(--ink)]" />
                      <div>
                        <strong>Conditional only:</strong> Technical/category capability matches,
                        but lacks confirmed qualification and/or disclosed capacity. Not cleared for
                        automatic allocation.
                      </div>
                    </div>
                  ) : selectedCandidate.eligibility === "ineligible" ? (
                    <div className="nb-tile flex items-start gap-2.5 border-l-[6px] border-l-[var(--risk-critical)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink)]">
                      <XCircle size={15} className="mt-0.5 shrink-0 text-[var(--ink)]" />
                      <div>
                        <strong>Rejected:</strong> Disqualified by category/specification mismatch or headquarters-only record.
                      </div>
                    </div>
                  ) : (
                    <div className="nb-tile flex items-start gap-2.5 border-l-[6px] border-l-[var(--risk-moderate)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink)]">
                      <HelpCircle size={15} className="mt-0.5 shrink-0 text-[var(--ink)]" />
                      <div>
                        <strong>Unknown status:</strong> Missing verified facility evidence; cannot be treated as available capacity.
                      </div>
                    </div>
                  )}

                  <dl className="m-0 flex flex-col gap-2.5 text-xs">
                    <div className="flex justify-between gap-2 border-b border-[var(--ink)]/20 pb-2">
                      <dt className="text-[var(--ink-soft)]">Manufacturing Status</dt>
                      <dd className="m-0 font-mono font-bold text-[var(--ink)]">
                        {selectedCandidate.has_manufacturing_facility
                          ? `${selectedCandidate.manufacturing_facility_count} mfg site(s)`
                          : selectedCandidate.headquarters_only
                            ? "HQ only"
                            : "No facility"}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-[var(--ink)]/20 pb-2">
                      <dt className="text-[var(--ink-soft)]">Capability Evidence</dt>
                      <dd className="m-0 font-mono font-semibold text-[var(--ink)]">
                        {selectedCandidate.manufacturer_capability_status}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2 border-b border-[var(--ink)]/20 pb-2">
                      <dt className="text-[var(--ink-soft)]">Buyer Qualification</dt>
                      <dd className="m-0 font-mono font-semibold text-[var(--ink)]">
                        {selectedCandidate.qualification_status}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--ink)]/20 pb-2">
                      <dt className="text-[var(--ink-soft)]">Capacity Availability</dt>
                      <dd className="m-0">
                        {selectedCandidate.capacity_availability === "known" &&
                        selectedCandidate.capacity_value !== null ? (
                          <span className="font-mono font-bold text-[var(--ink)]">
                            {selectedCandidate.capacity_value.toLocaleString()}{" "}
                            {selectedCandidate.capacity_unit ?? ""}
                          </span>
                        ) : selectedCandidate.capacity_availability === "scenario" &&
                          selectedCandidate.capacity_value !== null ? (
                          <span className="font-mono font-bold text-[var(--ink)]">
                            Scenario: {selectedCandidate.capacity_value.toLocaleString()}{" "}
                            {selectedCandidate.capacity_unit ?? ""}
                          </span>
                        ) : (
                          <StatusBadge label="Unknown (0 allocatable)" variant="amber" />
                        )}
                      </dd>
                    </div>
                  </dl>

                  <div>
                    <h4 className="font-display m-0 mb-1.5 text-xs font-bold uppercase text-[var(--ink)]">
                      Eligibility Reasons
                    </h4>
                    <ul className="m-0 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[var(--ink-soft)]">
                      {selectedCandidate.reasons.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : (
                <UnavailableState label="Select a candidate row to inspect compatibility reasoning" />
              )}
            </aside>
          </div>
        </>
      ) : null}
    </div>
  );
}
