import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ExternalLink,
  FileCheck2,
  FileText,
  FilterX,
  FlaskConical,
  Layers,
  Network,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Table2,
  Users,
} from "lucide-react";
import { sccsApi } from "../../api/client";
import type { CombinedCompanyComparison, OperationalAvailabilityState } from "../../types/combined";
import type {
  CatalogComponentItem,
  CatalogProductItem,
  EvidenceStatus,
  IndustryType,
  OperationalCompanyItem,
  ScenarioPathwayItem,
} from "../../types/operational";
import { EmptyState, ErrorState, LoadingSkeleton, UnavailableState } from "../common/AsyncStates";
import { MetricReadout } from "../common/KpiCard";
import { EvidenceStatusBadge, MeasurementStatusBadge } from "../common/OperationalBadges";
import { INDUSTRY_LABELS } from "../common/badgeLabels";
import { ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { StatusBadge } from "../common/StatusBadge";
import { TablePagination } from "../common/TablePagination";

export interface ExploredRelationshipRow {
  relationshipId: string;
  supplierId: string;
  supplierName: string;
  supplierIndustry: IndustryType | null;
  supplierManufacturingCount: number | null;
  supplierHqCount: number | null;
  supplierCapacityAvailability: OperationalAvailabilityState | null;
  buyerId: string;
  buyerName: string;
  buyerIndustry: IndustryType | null;
  buyerManufacturingCount: number | null;
  buyerHqCount: number | null;
  industry: IndustryType | "cross_industry" | "unknown";
  componentId: string | null;
  componentName: string | null;
  productId: string | null;
  productName: string | null;
  relationshipType: string;
  evidenceStatus: EvidenceStatus;
  sourceId: string;
  provenanceNote: string | null;
  evidenceUrl: string | null;
  evidenceDate: string | null;
  period: string | null;
  isScenarioOnly: boolean;
}

function buildRelationshipRows(
  companies: OperationalCompanyItem[],
  products: CatalogProductItem[],
  components: CatalogComponentItem[],
  exposureItems: CombinedCompanyComparison[],
  scenarioPathways: ScenarioPathwayItem[],
  includeScenario: boolean
): ExploredRelationshipRow[] {
  const companyMap = new Map(companies.map((c) => [c.company_id, c]));
  const productMap = new Map(products.map((p) => [p.product_id, p]));
  const componentMap = new Map(components.map((c) => [c.component_id, c]));
  const capAvailByCompany = new Map<string, OperationalAvailabilityState>();
  for (const item of exposureItems) {
    if (item.operational_exposure) {
      capAvailByCompany.set(
        item.operational_exposure.company_id,
        item.operational_exposure.supplier_capacity_availability
      );
    }
  }

  const byRelId = new Map<string, ExploredRelationshipRow>();

  for (const item of exposureItems) {
    const op = item.operational_exposure;
    if (!op) continue;
    for (const dep of op.dependencies) {
      const isSupplierSide = dep.direction === "downstream_customer";
      const supplierId = isSupplierSide ? op.company_id : dep.counterparty_id;
      const buyerId = isSupplierSide ? dep.counterparty_id : op.company_id;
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

      const existing = byRelId.get(dep.relationship_id);
      if (!existing) {
        byRelId.set(dep.relationship_id, {
          relationshipId: dep.relationship_id,
          supplierId,
          supplierName: supCo?.official_name ?? (isSupplierSide ? op.official_name : dep.counterparty_name),
          supplierIndustry: supCo?.industry ?? null,
          supplierManufacturingCount: supCo?.manufacturing_facility_count ?? null,
          supplierHqCount: supCo?.headquarters_facility_count ?? null,
          supplierCapacityAvailability: capAvailByCompany.get(supplierId) ?? null,
          buyerId,
          buyerName: buyCo?.official_name ?? (!isSupplierSide ? op.official_name : dep.counterparty_name),
          buyerIndustry: buyCo?.industry ?? null,
          buyerManufacturingCount: buyCo?.manufacturing_facility_count ?? null,
          buyerHqCount: buyCo?.headquarters_facility_count ?? null,
          industry: resolvedIndustry,
          componentId: dep.component_id,
          componentName: dep.component_name ?? compObj?.component_name ?? null,
          productId: dep.product_id,
          productName: prodObj?.product_name ?? null,
          relationshipType: dep.relationship_type,
          evidenceStatus: dep.evidence_status,
          sourceId: dep.source_id,
          provenanceNote: dep.provenance_note,
          evidenceUrl: dep.evidence_url,
          evidenceDate: dep.evidence_date,
          period: null,
          isScenarioOnly: false,
        });
      }
    }
  }

  if (includeScenario) {
    for (const p of scenarioPathways) {
      for (const supId of p.supplier_ids) {
        for (const buyId of p.buyer_ids) {
          const syntheticKey =
            p.relationship_ids.length > 0
              ? `${p.relationship_ids.join("+")}:${supId}->${buyId}`
              : `scenario:${supId}->${buyId}:${p.component_id}`;
          if (byRelId.has(syntheticKey)) continue;
          const supCo = companyMap.get(supId);
          const buyCo = companyMap.get(buyId);
          const linkedLinkId = p.relationship_ids[0] ?? syntheticKey;
          if (byRelId.has(linkedLinkId)) continue;

          byRelId.set(syntheticKey, {
            relationshipId: linkedLinkId,
            supplierId: supId,
            supplierName: supCo?.official_name ?? supId,
            supplierIndustry: supCo?.industry ?? null,
            supplierManufacturingCount: supCo?.manufacturing_facility_count ?? null,
            supplierHqCount: supCo?.headquarters_facility_count ?? null,
            supplierCapacityAvailability: "scenario_only_available",
            buyerId: buyId,
            buyerName: buyCo?.official_name ?? buyId,
            buyerIndustry: buyCo?.industry ?? null,
            buyerManufacturingCount: buyCo?.manufacturing_facility_count ?? null,
            buyerHqCount: buyCo?.headquarters_facility_count ?? null,
            industry: p.industry,
            componentId: p.component_id,
            componentName: p.component_name,
            productId: null,
            productName: null,
            relationshipType: "scenario_stress_pathway",
            evidenceStatus: "scenario-only",
            sourceId: "src_phase_o1_scenario",
            provenanceNote:
              "Segregated SCENARIO_ONLY simulation pathway assumption — never counts as disclosed B2B evidence.",
            evidenceUrl: null,
            evidenceDate: null,
            period: p.period,
            isScenarioOnly: true,
          });
        }
      }
    }
  }

  return Array.from(byRelId.values()).sort((a, b) => {
    const rank = (s: EvidenceStatus) =>
      s === "verified" ? 0 : s === "disclosed" ? 1 : s === "candidate" ? 2 : 3;
    const diff = rank(a.evidenceStatus) - rank(b.evidenceStatus);
    if (diff !== 0) return diff;
    return a.relationshipId.localeCompare(b.relationshipId);
  });
}

function RelationshipIndustryTag({ industry }: { industry: IndustryType | "cross_industry" | "unknown" }) {
  const label =
    industry === "cross_industry" || industry === "unknown"
      ? industry
      : (INDUSTRY_LABELS[industry] ?? industry);
  return (
    <span className="inline-flex items-center rounded-[4px] border-2 border-[var(--ink)] bg-[var(--surface-alt)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--ink)] whitespace-nowrap">
      {label}
    </span>
  );
}

function RelationshipFlowSvg({
  rows,
  selectedId,
  onSelect,
}: {
  rows: ExploredRelationshipRow[];
  selectedId: string | null;
  onSelect: (row: ExploredRelationshipRow) => void;
}) {
  const cappedRows = rows.slice(0, 18);
  const suppliers = Array.from(
    new Map(cappedRows.map((r) => [r.supplierId, r.supplierName])).entries()
  );
  const buyers = Array.from(
    new Map(cappedRows.map((r) => [r.buyerId, r.buyerName])).entries()
  );

  const rowHeight = 36;
  const maxNodes = Math.max(suppliers.length, buyers.length, 1);
  const svgHeight = Math.max(220, maxNodes * rowHeight + 44);
  const svgWidth = 680;
  const leftX = 16;
  const nodeW = 190;
  const rightX = svgWidth - nodeW - 16;

  const supY = new Map<string, number>();
  suppliers.forEach(([id], idx) => {
    supY.set(id, 30 + idx * ((svgHeight - 50) / Math.max(suppliers.length, 1)));
  });
  const buyY = new Map<string, number>();
  buyers.forEach(([id], idx) => {
    buyY.set(id, 30 + idx * ((svgHeight - 50) / Math.max(buyers.length, 1)));
  });

  return (
    <div className="nb-well flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 font-medium text-[var(--ink)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-[3px] w-5 bg-[var(--risk-moderate)]" />
            <span>Disclosed / Verified</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5 border-t-2 border-dashed border-[var(--risk-high)]" />
            <span>Candidate</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5 border-t-2 border-dotted border-[var(--accent-2)]" />
            <span>Scenario-Only</span>
          </span>
        </div>
        <span className="font-mono text-[11px] text-[var(--ink-muted)]">
          Showing {cappedRows.length} of {rows.length} edge(s); click an edge to inspect
        </span>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-auto w-full min-w-[540px]"
          role="img"
          aria-label="Supplier-to-buyer operational relationship diagram"
        >
          <rect x={0} y={0} width={svgWidth} height={svgHeight} fill="var(--paper)" />
          <text x={leftX} y={16} fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-mono)">
            SUPPLIERS
          </text>
          <text x={rightX} y={16} fill="var(--ink)" fontSize="11" fontWeight="700" fontFamily="var(--font-mono)">
            BUYERS / CUSTOMERS
          </text>

          {cappedRows.map((row, idx) => {
            const y1 = (supY.get(row.supplierId) ?? 40) + 12;
            const y2 = (buyY.get(row.buyerId) ?? 40) + 12;
            const x1 = leftX + nodeW;
            const x2 = rightX;
            const mx = (x1 + x2) / 2;
            const curveOffset = ((idx % 3) - 1) * 14;
            const isSelected = selectedId === row.relationshipId;

            const strokeColor =
              row.evidenceStatus === "verified"
                ? "var(--risk-low)"
                : row.evidenceStatus === "disclosed"
                  ? "var(--risk-moderate)"
                  : row.evidenceStatus === "candidate"
                    ? "var(--risk-high)"
                    : "var(--accent-2)";
            const dashArray =
              row.evidenceStatus === "candidate"
                ? "6 4"
                : row.evidenceStatus === "scenario-only"
                  ? "2 4"
                  : undefined;

            return (
              <path
                key={row.relationshipId + idx}
                d={`M ${x1} ${y1} C ${mx} ${y1 + curveOffset}, ${mx} ${y2 - curveOffset}, ${x2} ${y2}`}
                fill="none"
                stroke={isSelected ? "var(--ink)" : strokeColor}
                strokeOpacity={isSelected ? 1 : 0.85}
                strokeWidth={isSelected ? 3.5 : 2}
                strokeDasharray={dashArray}
                className="cursor-pointer transition-opacity hover:stroke-[var(--ink)]"
                onClick={() => onSelect(row)}
              >
                <title>
                  {row.supplierName} -&gt; {row.buyerName} ({row.evidenceStatus})
                </title>
              </path>
            );
          })}

          {suppliers.map(([id, name]) => {
            const y = supY.get(id) ?? 30;
            return (
              <g key={`sup-${id}`} transform={`translate(${leftX}, ${y})`}>
                <rect
                  width={nodeW}
                  height={24}
                  rx={4}
                  fill="var(--surface)"
                  stroke="var(--ink)"
                  strokeWidth={2}
                />
                <text x={8} y={16} fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-mono)">
                  {id.toUpperCase()} · {name.slice(0, 18)}
                </text>
              </g>
            );
          })}

          {buyers.map(([id, name]) => {
            const y = buyY.get(id) ?? 30;
            return (
              <g key={`buy-${id}`} transform={`translate(${rightX}, ${y})`}>
                <rect
                  width={nodeW}
                  height={24}
                  rx={4}
                  fill="var(--surface)"
                  stroke="var(--ink)"
                  strokeWidth={2}
                />
                <text x={8} y={16} fill="var(--ink)" fontSize="10.5" fontWeight="700" fontFamily="var(--font-mono)">
                  {id.toUpperCase()} · {name.slice(0, 18)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function RelationshipExplorerView() {
  const [companies, setCompanies] = useState<OperationalCompanyItem[]>([]);
  const [products, setProducts] = useState<CatalogProductItem[]>([]);
  const [components, setComponents] = useState<CatalogComponentItem[]>([]);
  const [exposureItems, setExposureItems] = useState<CombinedCompanyComparison[]>([]);
  const [scenarioPathways, setScenarioPathways] = useState<ScenarioPathwayItem[]>([]);

  const [includeScenario, setIncludeScenario] = useState(false);
  const [industry, setIndustry] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [buyerFilter, setBuyerFilter] = useState("");
  const [evidenceFilter, setEvidenceFilter] = useState("");
  const [productFilter, setProductFilter] = useState("");
  const [componentFilter, setComponentFilter] = useState("");
  const [search, setSearch] = useState("");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "diagram">("table");
  const [selectedRelKey, setSelectedRelKey] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback((scenarioEnabled: boolean, signal?: AbortSignal) => {
    return Promise.all([
      sccsApi.getOperationalCompanies({ limit: 250, offset: 0 }, signal),
      sccsApi.getOperationalCatalog({ include_scenario: scenarioEnabled }, signal),
      sccsApi.getCombinedExposure(
        { include_scenario: scenarioEnabled, limit: 300, offset: 0 },
        signal
      ),
    ])
      .then(([compRes, catRes, expRes]) => {
        setCompanies(compRes.data?.items ?? []);
        setProducts(catRes.data?.products ?? []);
        setComponents(catRes.data?.components ?? []);
        setScenarioPathways(catRes.data?.scenario_pathways ?? []);
        setExposureItems(expRes.data?.items ?? []);
        setError(null);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError((err as Error)?.message ?? "Failed to load operational relationships");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchAll(includeScenario, controller.signal);
    return () => controller.abort();
  }, [includeScenario, fetchAll]);

  const allRows = useMemo(
    () =>
      buildRelationshipRows(
        companies,
        products,
        components,
        exposureItems,
        scenarioPathways,
        includeScenario
      ),
    [companies, products, components, exposureItems, scenarioPathways, includeScenario]
  );

  const countsByStatus = useMemo(() => {
    const counts = { verified: 0, disclosed: 0, candidate: 0, scenarioOnly: 0 };
    for (const r of allRows) {
      if (r.evidenceStatus === "verified") counts.verified += 1;
      else if (r.evidenceStatus === "disclosed") counts.disclosed += 1;
      else if (r.evidenceStatus === "candidate") counts.candidate += 1;
      else counts.scenarioOnly += 1;
    }
    return counts;
  }, [allRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((r) => {
      if (!includeScenario && r.isScenarioOnly) return false;
      if (industry && r.industry !== industry) return false;
      if (supplierFilter && r.supplierId !== supplierFilter) return false;
      if (buyerFilter && r.buyerId !== buyerFilter) return false;
      if (evidenceFilter && r.evidenceStatus !== evidenceFilter) return false;
      if (productFilter && r.productId !== productFilter) return false;
      if (componentFilter && r.componentId !== componentFilter) return false;
      if (q) {
        const hay = [
          r.relationshipId,
          r.supplierId,
          r.supplierName,
          r.buyerId,
          r.buyerName,
          r.componentId ?? "",
          r.componentName ?? "",
          r.productId ?? "",
          r.relationshipType,
          r.provenanceNote ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allRows,
    includeScenario,
    industry,
    supplierFilter,
    buyerFilter,
    evidenceFilter,
    productFilter,
    componentFilter,
    search,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / 10));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pagedRows = filteredRows.slice((safePage - 1) * 10, safePage * 10);

  const selectedRow = useMemo(() => {
    if (selectedRelKey) {
      const exact = filteredRows.find((r) => r.relationshipId === selectedRelKey);
      if (exact) return exact;
    }
    return pagedRows[0] ?? filteredRows[0] ?? null;
  }, [filteredRows, pagedRows, selectedRelKey]);

  const resetFilters = () => {
    setIndustry("");
    setSupplierFilter("");
    setBuyerFilter("");
    setEvidenceFilter("");
    setProductFilter("");
    setComponentFilter("");
    setSearch("");
    setPage(1);
  };

  if (loading && allRows.length === 0) {
    return <LoadingSkeleton rows={4} label="Loading operational supply relationships..." />;
  }

  if (error && allRows.length === 0) {
    return (
      <ErrorState
        title="Supplier Relationship Explorer unavailable"
        message={error}
        onRetry={() => {
          setLoading(true);
          void fetchAll(includeScenario);
        }}
      />
    );
  }

  const supplierOptions = Array.from(
    new Map(allRows.map((r) => [r.supplierId, `${r.supplierName} (${r.supplierId})`])).entries()
  ).sort((a, b) => a[1].localeCompare(b[1]));

  const buyerOptions = Array.from(
    new Map(allRows.map((r) => [r.buyerId, `${r.buyerName} (${r.buyerId})`])).entries()
  ).sort((a, b) => a[1].localeCompare(b[1]));

  const componentOptions = Array.from(
    new Map(
      allRows
        .filter((r) => r.componentId)
        .map((r) => [r.componentId!, `${r.componentName ?? r.componentId} (${r.componentId})`])
    ).entries()
  ).sort((a, b) => a[1].localeCompare(b[1]));

  const productOptions = Array.from(
    new Map(
      allRows
        .filter((r) => r.productId)
        .map((r) => [r.productId!, `${r.productName ?? r.productId} (${r.productId})`])
    ).entries()
  ).sort((a, b) => a[1].localeCompare(b[1]));

  return (
    <div className="flex flex-col gap-4 text-[var(--ink)]">
      {includeScenario ? (
        <ScenarioWarningBanner
          title="Scenario-Only Pathways Included"
          message="Synthetic SCENARIO_ONLY simulation pathways are visible alongside real records for exploration only — never confirmed B2B supply evidence."
          compact
        />
      ) : null}

      {/* Filter Panel */}
      <section
        aria-label="Relationship Filters"
        className="nb-panel flex flex-col gap-3 p-4 sm:p-5"
      >
        {/* Row 1: Search, Industry, Evidence Status */}
        <div className="grid gap-3 md:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="sccs-filter-search" className="text-[11px] font-semibold text-[var(--ink-soft)]">
              Search
            </label>
            <div className="relative">
              <Search
                size={14}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <input
                id="sccs-filter-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Supplier, buyer, component..."
                className="nb-input h-9 w-full pr-3 pl-8 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
              />
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="rel-ind" className="text-[11px] font-semibold text-[var(--ink-soft)]">
              Industry
            </label>
            <select
              id="rel-ind"
              value={industry}
              onChange={(e) => {
                setIndustry(e.target.value);
                setPage(1);
              }}
              className="nb-input h-9 w-full px-3 text-xs text-[var(--ink)]"
            >
              <option value="">All industries</option>
              {Object.entries(INDUSTRY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="rel-ev" className="text-[11px] font-semibold text-[var(--ink-soft)]">
              Evidence Status
            </label>
            <select
              id="rel-ev"
              value={evidenceFilter}
              onChange={(e) => {
                setEvidenceFilter(e.target.value);
                setPage(1);
              }}
              className="nb-input h-9 w-full px-3 text-xs text-[var(--ink)]"
            >
              <option value="">All active statuses</option>
              <option value="disclosed">Disclosed</option>
              <option value="verified">Verified</option>
              <option value="candidate">Candidate</option>
              {includeScenario ? <option value="scenario-only">Scenario-Only</option> : null}
            </select>
          </div>
        </div>

        {/* Row 2: Supplier, Buyer, and Action Controls */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor="rel-sup" className="text-[11px] font-semibold text-[var(--ink-soft)]">
                Supplier
              </label>
              <select
                id="rel-sup"
                value={supplierFilter}
                onChange={(e) => {
                  setSupplierFilter(e.target.value);
                  setPage(1);
                }}
                className="nb-input h-9 w-full px-3 text-xs text-[var(--ink)]"
              >
                <option value="">All suppliers</option>
                {supplierOptions.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor="rel-buy" className="text-[11px] font-semibold text-[var(--ink-soft)]">
                Buyer
              </label>
              <select
                id="rel-buy"
                value={buyerFilter}
                onChange={(e) => {
                  setBuyerFilter(e.target.value);
                  setPage(1);
                }}
                className="nb-input h-9 w-full px-3 text-xs text-[var(--ink)]"
              >
                <option value="">All buyers</option>
                {buyerOptions.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label
              className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-[4px] border-2 border-[var(--ink)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors ${
                includeScenario
                  ? "bg-[var(--accent)]"
                  : "bg-[var(--surface)] hover:bg-[var(--surface-alt)]"
              }`}
            >
              <input
                type="checkbox"
                checked={includeScenario}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setLoading(true);
                  if (!checked && evidenceFilter === "scenario-only") {
                    setEvidenceFilter("");
                  }
                  setPage(1);
                  setIncludeScenario(checked);
                }}
                className="accent-[var(--ink)]"
              />
              <span>Include scenario-only</span>
            </label>

            <button
              type="button"
              aria-expanded={showAdvancedFilters}
              onClick={() => setShowAdvancedFilters((v) => !v)}
              className="nb-button inline-flex h-9 items-center gap-1.5 !bg-[var(--surface)] px-3 text-xs hover:!bg-[var(--accent)]"
            >
              <SlidersHorizontal size={13} className="text-[var(--ink)]" aria-hidden="true" />
              <span>{showAdvancedFilters ? "Fewer filters" : "More filters"}</span>
            </button>

            <button
              type="button"
              onClick={resetFilters}
              className="nb-button inline-flex h-9 items-center gap-1.5 !bg-[var(--surface)] px-3 text-xs hover:!bg-[var(--accent)]"
            >
              <FilterX size={13} className="text-[var(--ink)]" strokeWidth={1.8} aria-hidden="true" />
              <span>Reset filters</span>
            </button>

            <div className="inline-flex gap-1.5">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                className={`nb-button inline-flex h-9 items-center gap-1.5 px-3 text-xs ${
                  viewMode === "table"
                    ? ""
                    : "!bg-[var(--surface)] hover:!bg-[var(--accent)]"
                }`}
              >
                <Table2 size={13} aria-hidden="true" />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("diagram")}
                aria-pressed={viewMode === "diagram"}
                className={`nb-button inline-flex h-9 items-center gap-1.5 px-3 text-xs ${
                  viewMode === "diagram"
                    ? ""
                    : "!bg-[var(--surface)] hover:!bg-[var(--accent)]"
                }`}
              >
                <Network size={13} aria-hidden="true" />
                <span>Flow map</span>
              </button>
            </div>
          </div>
        </div>

        {/* Expandable Row 3: Component & Product */}
        {showAdvancedFilters ? (
          <div className="grid gap-3 border-t-2 border-[var(--ink)] pt-3 sm:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor="rel-comp" className="text-[11px] font-semibold text-[var(--ink-soft)]">
                Component
              </label>
              <select
                id="rel-comp"
                value={componentFilter}
                onChange={(e) => {
                  setComponentFilter(e.target.value);
                  setPage(1);
                }}
                className="nb-input h-9 w-full px-3 text-xs text-[var(--ink)]"
              >
                <option value="">All components</option>
                {componentOptions.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor="rel-prod" className="text-[11px] font-semibold text-[var(--ink-soft)]">
                Product
              </label>
              <select
                id="rel-prod"
                value={productFilter}
                onChange={(e) => {
                  setProductFilter(e.target.value);
                  setPage(1);
                }}
                className="nb-input h-9 w-full px-3 text-xs text-[var(--ink)]"
              >
                <option value="">All products</option>
                {productOptions.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : null}
      </section>

      {/* Four KPI Cards */}
      <section aria-label="Evidence Status Metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricReadout
          label="Verified"
          value={countsByStatus.verified}
          tone="emerald"
          accentColor="emerald"
          iconSize="lg"
          layout="label-top"
          icon={<ShieldCheck size={22} strokeWidth={1.7} aria-hidden="true" />}
          hint={<StatusBadge label="Verified" variant="emerald" />}
        />
        <MetricReadout
          label="Disclosed"
          value={countsByStatus.disclosed}
          tone="teal"
          accentColor="cyan"
          iconSize="lg"
          layout="label-top"
          icon={<FileText size={22} strokeWidth={1.7} aria-hidden="true" />}
          hint={<StatusBadge label="SEC / Filing" variant="teal" />}
        />
        <MetricReadout
          label="Candidate"
          value={countsByStatus.candidate}
          tone="amber"
          accentColor="gold"
          iconSize="lg"
          layout="label-top"
          icon={<Users size={22} strokeWidth={1.7} aria-hidden="true" />}
          hint={<StatusBadge label="Unverified" variant="amber" />}
        />
        <MetricReadout
          label="Scenario-Only"
          value={includeScenario ? countsByStatus.scenarioOnly : "Hidden"}
          tone="magenta"
          accentColor="magenta"
          iconSize="lg"
          layout="label-top"
          icon={<FlaskConical size={22} strokeWidth={1.7} aria-hidden="true" />}
          hint={
            <StatusBadge
              label={includeScenario ? "Included in view" : "Hidden by default"}
              variant="iris"
            />
          }
        />
      </section>

      {/* Evidence Summary Strip */}
      <div className="nb-panel-alt flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-[var(--ink-soft)]">
          <span>
            Verified:{" "}
            <strong className="border-b-2 border-[var(--risk-low)] font-mono text-[var(--ink)]">
              {countsByStatus.verified}
            </strong>
          </span>
          <span>
            Disclosed:{" "}
            <strong className="border-b-2 border-[var(--risk-moderate)] font-mono text-[var(--ink)]">
              {countsByStatus.disclosed}
            </strong>
          </span>
          <span>
            Candidate:{" "}
            <strong className="border-b-2 border-[var(--risk-high)] font-mono text-[var(--ink)]">
              {countsByStatus.candidate}
            </strong>
          </span>
          <span>
            Scenario-Only:{" "}
            <strong className="border-b-2 border-[var(--accent-2)] font-mono text-[var(--ink)]">
              {includeScenario ? countsByStatus.scenarioOnly : "Hidden"}
            </strong>
          </span>
        </div>
        <span className="font-mono text-[11px] text-[var(--ink-muted)]">
          Select any row to inspect provenance &amp; source link
        </span>
      </div>

      {/* Main Two-Column Workspace: Relationship Registry Table + Provenance Inspector */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.72fr)_minmax(310px,1fr)]">
        <section
          aria-label="Operational Supply Relationships"
          className="nb-panel flex min-w-0 flex-col gap-3 p-4 sm:p-5"
        >
          <div className="flex items-center gap-2.5 border-b-2 border-[var(--ink)] pb-2.5">
            <Layers
              size={17}
              strokeWidth={1.8}
              aria-hidden="true"
              className="shrink-0 text-[var(--ink)]"
            />
            <h2 className="font-display m-0 text-sm font-bold tracking-wider text-[var(--ink)] uppercase">
              Supplier &rarr; Buyer Relationship Registry
            </h2>
          </div>

          {viewMode === "diagram" && filteredRows.length > 0 ? (
            <RelationshipFlowSvg
              rows={filteredRows}
              selectedId={selectedRow?.relationshipId ?? null}
              onSelect={(r) => setSelectedRelKey(r.relationshipId)}
            />
          ) : null}

          <div className="nb-well overflow-x-auto">
            {pagedRows.length === 0 ? (
              <EmptyState
                title="No relationships match active filters"
                message="Reset filters or toggle scenario-only pathways if exploring hypothetical commodity assumptions."
              />
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <caption className="sr-only">Operational Supply Relationships</caption>
                <thead>
                  <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold uppercase tracking-wide text-[var(--ink)]">
                    <th scope="col" className="px-2.5 py-2.5 whitespace-nowrap">
                      Supplier &rarr; Buyer
                    </th>
                    <th scope="col" className="px-2.5 py-2.5 whitespace-nowrap">
                      Component / Product
                    </th>
                    <th scope="col" className="px-2.5 py-2.5 whitespace-nowrap">
                      Industry
                    </th>
                    <th scope="col" className="px-2.5 py-2.5 whitespace-nowrap">
                      Evidence Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ink)]/20 bg-[var(--surface)]">
                  {pagedRows.map((r) => {
                    const isSelected = selectedRow?.relationshipId === r.relationshipId;
                    return (
                      <tr
                        key={r.relationshipId}
                        className={`transition-colors ${
                          isSelected
                            ? "bg-[var(--surface-alt)]"
                            : "hover:bg-[var(--surface-alt)]"
                        }`}
                      >
                        <td className="px-2.5 py-2.5 align-middle">
                          <button
                            type="button"
                            onClick={() => setSelectedRelKey(r.relationshipId)}
                            className="text-left text-[var(--ink)] underline decoration-[var(--accent-2)] decoration-2 underline-offset-4 hover:bg-[var(--accent)]"
                          >
                            <div className="font-bold">
                              {r.supplierName} &rarr; {r.buyerName}
                            </div>
                            <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                              {r.relationshipId} · {r.relationshipType}
                            </div>
                          </button>
                        </td>
                        <td className="px-2.5 py-2.5 align-middle">
                          {r.componentName || r.productName ? (
                            <div className="max-w-[175px]">
                              {r.componentName ? (
                                <div className="truncate text-xs font-medium text-[var(--ink)]">
                                  {r.componentName}
                                </div>
                              ) : null}
                              {r.productName ? (
                                <div className="truncate font-mono text-[11px] text-[var(--ink-muted)]">
                                  {r.productName}
                                </div>
                              ) : null}
                            </div>
                          ) : (
                            <UnavailableState label="Not Component-Specific" />
                          )}
                        </td>
                        <td className="px-2.5 py-2.5 align-middle">
                          <RelationshipIndustryTag industry={r.industry} />
                        </td>
                        <td className="px-2.5 py-2.5 align-middle">
                          <EvidenceStatusBadge status={r.evidenceStatus} />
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
            totalItems={filteredRows.length}
            onPageChange={setPage}
            entityLabel="relationships"
            variant="executive"
          />
        </section>

        {/* Right Column: Provenance & Evidence Inspector */}
        <aside
          aria-label="Relationship Detail Inspector"
          className="nb-panel flex flex-col gap-3.5 p-5"
        >
          {selectedRow ? (
            <>
              <div className="flex items-start justify-between gap-2.5 border-b-2 border-[var(--ink)] pb-3">
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                    {selectedRow.relationshipId}
                  </div>
                  <h2 className="font-display mt-1 mb-0 text-sm font-bold tracking-wide text-[var(--ink)] uppercase">
                    {selectedRow.supplierName} &rarr; {selectedRow.buyerName}
                  </h2>
                </div>
                <div className="shrink-0">
                  <EvidenceStatusBadge status={selectedRow.evidenceStatus} />
                </div>
              </div>

              <div
                className={`nb-tile flex items-start gap-2.5 border-l-[6px] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink)] ${
                  selectedRow.evidenceStatus === "candidate"
                    ? "border-l-[var(--risk-high)]"
                    : selectedRow.isScenarioOnly
                      ? "border-l-[var(--accent-2)]"
                      : "border-l-[var(--risk-moderate)]"
                }`}
              >
                {selectedRow.evidenceStatus === "candidate" ? (
                  <AlertTriangle
                    size={16}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-[var(--ink)]"
                  />
                ) : selectedRow.isScenarioOnly ? (
                  <FlaskConical
                    size={16}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-[var(--ink)]"
                  />
                ) : (
                  <FileCheck2
                    size={16}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-[var(--ink)]"
                  />
                )}
                <span>
                  {selectedRow.evidenceStatus === "candidate"
                    ? "Unverified Candidate: Inherited from baseline structural graph links; unconfirmed B2B contract."
                    : selectedRow.isScenarioOnly
                      ? "Scenario-Only Pathway: Synthetic stress-test assumption excluded from real evidence."
                      : "Disclosed / Verified Link: Supported by cited public filing or registry provenance."}
                </span>
              </div>

              <dl className="m-0 flex flex-col gap-2.5 text-xs">
                <div className="flex justify-between gap-2 border-b border-[var(--ink)]/20 pb-2.5">
                  <dt className="text-[var(--ink-soft)]">Classification</dt>
                  <dd className="m-0 font-mono font-bold text-[var(--ink)]">
                    {selectedRow.relationshipType}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-[var(--ink)]/20 pb-2.5">
                  <dt className="text-[var(--ink-soft)]">Component / Product</dt>
                  <dd className="m-0 text-right text-[var(--ink)]">
                    {selectedRow.componentName ?? selectedRow.productName ? (
                      <>
                        <div className="font-semibold">
                          {selectedRow.componentName ?? "Component not specified"}
                        </div>
                        {selectedRow.productName ? (
                          <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                            {selectedRow.productName}
                          </div>
                        ) : null}
                      </>
                    ) : (
                      <UnavailableState label="Not Component-Specific" />
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-[var(--ink)]/20 pb-2.5">
                  <dt className="text-[var(--ink-soft)]">Source &amp; Evidence Date</dt>
                  <dd className="m-0 text-right font-mono text-[var(--ink)]">
                    <div className="font-semibold">{selectedRow.sourceId}</div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {selectedRow.evidenceDate ?? (selectedRow.period ?? "Date unavailable")}
                    </div>
                  </dd>
                </div>
                <div className="flex flex-col gap-1.5 border-b border-[var(--ink)]/20 pb-2.5">
                  <dt className="text-[var(--ink-soft)]">Provenance &amp; Source Link</dt>
                  <dd className="m-0 leading-relaxed text-[var(--ink)]">
                    {selectedRow.provenanceNote ?? "No provenance note available."}
                  </dd>
                  {selectedRow.evidenceUrl ? (
                    selectedRow.evidenceUrl.startsWith("http") ? (
                      <a
                        href={selectedRow.evidenceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[var(--ink)] underline decoration-[var(--accent-2)] decoration-2 underline-offset-2 hover:bg-[var(--accent)]"
                      >
                        <ExternalLink size={11} aria-hidden="true" />
                        <span>Open cited SEC/registry filing</span>
                      </a>
                    ) : (
                      <span className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                        {selectedRow.evidenceUrl}
                      </span>
                    )
                  ) : (
                    <span className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                      Evidence URL unavailable
                    </span>
                  )}
                </div>
              </dl>

              <details className="nb-well px-3.5 py-2.5 text-xs">
                <summary className="cursor-pointer font-bold text-[var(--ink)] hover:underline">
                  Supplier facility &amp; capacity context
                </summary>
                <dl className="m-0 mt-2.5 flex flex-col gap-1.5 border-t-2 border-[var(--ink)] pt-2.5">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--ink-soft)]">Supplier Facilities</dt>
                    <dd className="m-0 font-mono font-bold text-[var(--ink)]">
                      {selectedRow.supplierManufacturingCount !== null ? (
                        <span>
                          {selectedRow.supplierManufacturingCount} mfg ·{" "}
                          {selectedRow.supplierHqCount ?? 0} HQ
                        </span>
                      ) : (
                        <UnavailableState />
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--ink-soft)]">Supplier Capacity</dt>
                    <dd className="m-0">
                      {selectedRow.supplierCapacityAvailability ? (
                        <MeasurementStatusBadge status={selectedRow.supplierCapacityAvailability} />
                      ) : (
                        <UnavailableState />
                      )}
                    </dd>
                  </div>
                </dl>
              </details>
            </>
          ) : (
            <UnavailableState label="Select a relationship record to inspect provenance details" />
          )}
        </aside>
      </div>
    </div>
  );
}
