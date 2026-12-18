import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink, FilterX, Network, Table2 } from "lucide-react";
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
import { ErrorState, LoadingSkeleton, UnavailableState } from "../common/AsyncStates";
import { DataTable, FilterBar, type DataTableColumn } from "../common/DataTable";
import { MetricReadout } from "../common/KpiCard";
import {
  EvidenceStatusBadge,
  IndustryBadge,
  MeasurementStatusBadge,
} from "../common/OperationalBadges";
import { INDUSTRY_LABELS } from "../common/badgeLabels";
import { ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { StatusBadge } from "../common/StatusBadge";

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

  // Strictly add scenario-only pathways ONLY when explicitly enabled by user toggle
  if (includeScenario) {
    for (const p of scenarioPathways) {
      for (const supId of p.supplier_ids) {
        for (const buyId of p.buyer_ids) {
          const syntheticKey = p.relationship_ids.length > 0
            ? `${p.relationship_ids.join("+")}:${supId}->${buyId}`
            : `scenario:${supId}->${buyId}:${p.component_id}`;
          if (byRelId.has(syntheticKey)) continue;
          const supCo = companyMap.get(supId);
          const buyCo = companyMap.get(buyId);
          const linkedLinkId = p.relationship_ids[0] ?? syntheticKey;
          // Skip if linkedLinkId is actually an already recorded real relationship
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
    <div className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-[#A8B5C8]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5 bg-teal-400" />
            <span>Disclosed / Verified</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5 border-t-2 border-dashed border-amber-400" />
            <span>Candidate (Unverified)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5 border-t-2 border-dotted border-indigo-400" />
            <span>Scenario-Only (Assumed)</span>
          </span>
        </div>
        <span className="text-[11px] text-[#7C8CA4]">
          Showing {cappedRows.length} of {rows.length} recorded edge(s); click an edge to inspect
        </span>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-auto w-full min-w-[540px]"
          role="img"
          aria-label="Supplier-to-buyer operational relationship diagram"
        >
          <text x={leftX} y={16} fill="#7C8CA4" fontSize="10" fontWeight="600">
            SUPPLIERS
          </text>
          <text x={rightX} y={16} fill="#7C8CA4" fontSize="10" fontWeight="600">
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
                ? "#10B981"
                : row.evidenceStatus === "disclosed"
                  ? "#2DD4BF"
                  : row.evidenceStatus === "candidate"
                    ? "#F59E0B"
                    : "#818CF8";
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
                stroke={strokeColor}
                strokeOpacity={isSelected ? 1 : 0.65}
                strokeWidth={isSelected ? 3 : 1.75}
                strokeDasharray={dashArray}
                className="cursor-pointer transition-opacity hover:stroke-white"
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
                  rx={6}
                  fill="#0D131F"
                  stroke="#334155"
                  strokeWidth={1}
                />
                <text x={8} y={16} fill="#E2E8F0" fontSize="10.5" fontFamily="monospace">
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
                  rx={6}
                  fill="#0D131F"
                  stroke="#334155"
                  strokeWidth={1}
                />
                <text x={8} y={16} fill="#E2E8F0" fontSize="10.5" fontFamily="monospace">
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
  const [viewMode, setViewMode] = useState<"table" | "diagram">("table");
  const [selectedRelKey, setSelectedRelKey] = useState<string | null>(null);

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

  const selectedRow = useMemo(() => {
    if (selectedRelKey) {
      const exact = filteredRows.find((r) => r.relationshipId === selectedRelKey);
      if (exact) return exact;
    }
    return filteredRows[0] ?? null;
  }, [filteredRows, selectedRelKey]);

  const resetFilters = () => {
    setIndustry("");
    setSupplierFilter("");
    setBuyerFilter("");
    setEvidenceFilter("");
    setProductFilter("");
    setComponentFilter("");
    setSearch("");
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

  const columns: DataTableColumn<ExploredRelationshipRow>[] = [
    {
      key: "pair",
      header: "Supplier -> Buyer",
      render: (r) => (
        <button
          type="button"
          onClick={() => setSelectedRelKey(r.relationshipId)}
          className={`text-left transition-colors hover:text-teal-300 ${
            selectedRow?.relationshipId === r.relationshipId ? "text-teal-300" : "text-slate-100"
          }`}
        >
          <div className="font-medium">
            {r.supplierName} &rarr; {r.buyerName}
          </div>
          <div className="font-mono text-[11px] text-[#7C8CA4]">
            {r.relationshipId} · {r.relationshipType}
          </div>
        </button>
      ),
    },
    {
      key: "item",
      header: "Component / Product",
      render: (r) =>
        r.componentName || r.productName ? (
          <div className="max-w-[230px]">
            {r.componentName ? (
              <div className="truncate text-xs text-slate-200">{r.componentName}</div>
            ) : null}
            {r.productName ? (
              <div className="truncate font-mono text-[11px] text-[#7C8CA4]">{r.productName}</div>
            ) : null}
          </div>
        ) : (
          <UnavailableState label="Not Component-Specific" />
        ),
    },
    {
      key: "industry",
      header: "Industry",
      render: (r) =>
        r.industry === "cross_industry" || r.industry === "unknown" ? (
          <StatusBadge label={r.industry} variant="neutral" />
        ) : (
          <IndustryBadge industry={r.industry} />
        ),
    },
    {
      key: "evidence",
      header: "Evidence Status",
      render: (r) => <EvidenceStatusBadge status={r.evidenceStatus} />,
    },
    {
      key: "source",
      header: "Source & Date",
      render: (r) => (
        <div>
          <div className="font-mono text-[11px] text-slate-200">{r.sourceId}</div>
          <div className="font-mono text-[11px] text-[#7C8CA4]">
            {r.evidenceDate ?? (r.period ? `Period ${r.period}` : "Date unavailable")}
          </div>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <ScenarioWarningBanner
        title="Evidence vs. Candidate vs. Scenario Boundary"
        message="Disclosed SEC filing links reflect public disclosures, Candidate links come strictly from baseline structural topology (unverified B2B contracts), and Scenario-Only assumptions remain excluded unless explicitly toggled below."
        compact
      />

      {/* Evidence Status Summary Strip */}
      <section
        aria-label="Relationship Evidence Breakdown"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <MetricReadout
          label="Verified Registry Links"
          value={countsByStatus.verified}
          tone="emerald"
          badge={<EvidenceStatusBadge status="verified" />}
        />
        <MetricReadout
          label="Disclosed Links (SEC)"
          value={countsByStatus.disclosed}
          tone="teal"
          badge={<EvidenceStatusBadge status="disclosed" />}
        />
        <MetricReadout
          label="Candidate (Unverified)"
          value={countsByStatus.candidate}
          tone="amber"
          badge={<EvidenceStatusBadge status="candidate" />}
        />
        <MetricReadout
          label="Scenario-Only Included"
          value={includeScenario ? countsByStatus.scenarioOnly : "Hidden"}
          tone="iris"
          badge={<EvidenceStatusBadge status="scenario-only" />}
          hint={
            includeScenario
              ? "Explicitly included via filter toggle"
              : "Excluded from real evidence view"
          }
        />
      </section>

      {/* Interactive Filter Controls */}
      <div className="flex flex-col gap-3">
        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Supplier, buyer, component, ID..."
          selects={[
            {
              id: "rel-ind",
              label: "Industry",
              value: industry,
              onChange: setIndustry,
              options: [
                { label: "All industries", value: "" },
                ...Object.entries(INDUSTRY_LABELS).map(([k, v]) => ({ value: k, label: v })),
              ],
            },
            {
              id: "rel-ev",
              label: "Evidence Status",
              value: evidenceFilter,
              onChange: setEvidenceFilter,
              options: [
                { label: "All active statuses", value: "" },
                { label: "Disclosed", value: "disclosed" },
                { label: "Verified", value: "verified" },
                { label: "Candidate", value: "candidate" },
                ...(includeScenario ? [{ label: "Scenario-Only", value: "scenario-only" }] : []),
              ],
            },
            {
              id: "rel-sup",
              label: "Supplier",
              value: supplierFilter,
              onChange: setSupplierFilter,
              options: [
                { label: "All suppliers", value: "" },
                ...supplierOptions.map(([id, label]) => ({ value: id, label })),
              ],
            },
            {
              id: "rel-buy",
              label: "Buyer",
              value: buyerFilter,
              onChange: setBuyerFilter,
              options: [
                { label: "All buyers", value: "" },
                ...buyerOptions.map(([id, label]) => ({ value: id, label })),
              ],
            },
            {
              id: "rel-comp",
              label: "Component",
              value: componentFilter,
              onChange: setComponentFilter,
              options: [
                { label: "All components", value: "" },
                ...componentOptions.map(([id, label]) => ({ value: id, label })),
              ],
            },
            {
              id: "rel-prod",
              label: "Product",
              value: productFilter,
              onChange: setProductFilter,
              options: [
                { label: "All products", value: "" },
                ...productOptions.map(([id, label]) => ({ value: id, label })),
              ],
            },
          ]}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-indigo-400/30 bg-indigo-400/[0.06] px-2.5 text-xs text-indigo-200">
                <input
                  type="checkbox"
                  checked={includeScenario}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setLoading(true);
                    if (!checked && evidenceFilter === "scenario-only") {
                      setEvidenceFilter("");
                    }
                    setIncludeScenario(checked);
                  }}
                  className="accent-indigo-400"
                />
                <span>Include scenario-only</span>
              </label>

              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-seam-strong bg-basalt px-2.5 text-xs font-medium text-slate-200 hover:border-white/25"
              >
                <FilterX size={13} strokeWidth={1.5} aria-hidden="true" />
                <span>Reset filters</span>
              </button>

              <div className="inline-flex rounded-lg border border-seam-strong bg-basalt p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  aria-pressed={viewMode === "table"}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs ${
                    viewMode === "table" ? "bg-graphite text-slate-100" : "text-[#7C8CA4]"
                  }`}
                >
                  <Table2 size={13} aria-hidden="true" />
                  <span>Table</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("diagram")}
                  aria-pressed={viewMode === "diagram"}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs ${
                    viewMode === "diagram" ? "bg-graphite text-slate-100" : "text-[#7C8CA4]"
                  }`}
                >
                  <Network size={13} aria-hidden="true" />
                  <span>Flow map</span>
                </button>
              </div>
            </div>
          }
        />
      </div>

      {/* Main Grid: Table/Diagram + Relationship Detail Inspector */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(300px,1fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between text-xs text-[#7C8CA4]">
            <span>
              Displaying <strong className="text-slate-200">{filteredRows.length}</strong> relationship record(s)
            </span>
            <span>Click any row or diagram edge to inspect evidence provenance</span>
          </div>

          {viewMode === "diagram" && filteredRows.length > 0 ? (
            <RelationshipFlowSvg
              rows={filteredRows}
              selectedId={selectedRow?.relationshipId ?? null}
              onSelect={(r) => setSelectedRelKey(r.relationshipId)}
            />
          ) : null}

          <DataTable
            caption="Operational Supply Relationships"
            columns={columns}
            rows={filteredRows}
            rowKey={(r) => r.relationshipId}
            emptyTitle="No relationships match active filters"
            emptyMessage="Reset filters or toggle scenario-only pathways if exploring hypothetical commodity assumptions."
          />
        </div>

        {/* Detail Inspector */}
        <aside
          aria-label="Relationship Detail Inspector"
          className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5"
        >
          {selectedRow ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-seam pb-3">
                <div>
                  <div className="font-mono text-[11px] text-[#7C8CA4]">
                    {selectedRow.relationshipId}
                  </div>
                  <h2 className="mt-0.5 mb-0 font-display text-sm font-medium text-slate-100">
                    {selectedRow.supplierName} &rarr; {selectedRow.buyerName}
                  </h2>
                </div>
                <EvidenceStatusBadge status={selectedRow.evidenceStatus} />
              </div>

              <div
                className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                  selectedRow.evidenceStatus === "candidate"
                    ? "border-amber-500/25 bg-amber-500/[0.06] text-amber-200/90"
                    : selectedRow.isScenarioOnly
                      ? "border-indigo-400/25 bg-indigo-400/[0.06] text-indigo-200/90"
                      : "border-teal-400/25 bg-teal-400/[0.06] text-teal-100"
                }`}
              >
                {selectedRow.evidenceStatus === "candidate"
                  ? "Unverified Candidate: Inherited from baseline unweighted SCCS graph links; never confirmed as an active procurement contract."
                  : selectedRow.isScenarioOnly
                    ? "Scenario-Only Pathway: Synthetic stress-test assumption stored under data/operational/scenarios/; excluded from real evidence."
                    : "Disclosed / Verified Link: Supported by cited public filing or registry provenance."}
              </div>

              <dl className="m-0 flex flex-col gap-2.5 text-xs">
                <div className="flex justify-between gap-2 border-b border-seam/60 pb-2">
                  <dt className="text-[#7C8CA4]">Relationship Type</dt>
                  <dd className="m-0 font-mono text-slate-200">{selectedRow.relationshipType}</dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-seam/60 pb-2">
                  <dt className="text-[#7C8CA4]">Product / Component</dt>
                  <dd className="m-0 text-right text-slate-200">
                    {selectedRow.componentName ?? selectedRow.productName ? (
                      <>
                        <div>{selectedRow.componentName ?? "Component not specified"}</div>
                        {selectedRow.productName ? (
                          <div className="font-mono text-[11px] text-[#7C8CA4]">
                            {selectedRow.productName}
                          </div>
                        ) : null}
                      </>
                    ) : (
                      <UnavailableState label="Unknown / Not Component-Specific" />
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-seam/60 pb-2">
                  <dt className="text-[#7C8CA4]">Source &amp; Evidence Date</dt>
                  <dd className="m-0 text-right font-mono text-slate-200">
                    <div>{selectedRow.sourceId}</div>
                    <div className="text-[11px] text-[#7C8CA4]">
                      {selectedRow.evidenceDate ?? "Date unavailable"}
                    </div>
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-seam/60 pb-2">
                  <dt className="text-[#7C8CA4]">Reporting Period</dt>
                  <dd className="m-0">
                    {selectedRow.period ? (
                      <span className="font-mono text-slate-200">{selectedRow.period}</span>
                    ) : (
                      <UnavailableState label="Unknown / Unavailable" />
                    )}
                  </dd>
                </div>
                <div className="flex flex-col gap-1 border-b border-seam/60 pb-2">
                  <dt className="text-[#7C8CA4]">Provenance &amp; Evidence URL</dt>
                  <dd className="m-0 text-slate-200">
                    {selectedRow.provenanceNote ?? "No provenance note available."}
                  </dd>
                  {selectedRow.evidenceUrl ? (
                    selectedRow.evidenceUrl.startsWith("http") ? (
                      <a
                        href={selectedRow.evidenceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-teal-300 underline decoration-teal-400/40"
                      >
                        <ExternalLink size={11} aria-hidden="true" />
                        <span>Open cited SEC/registry filing</span>
                      </a>
                    ) : (
                      <span className="mt-1 font-mono text-[11px] text-[#7C8CA4]">
                        {selectedRow.evidenceUrl}
                      </span>
                    )
                  ) : (
                    <span className="mt-1 text-[11px] text-[#7C8CA4]">Evidence URL unavailable</span>
                  )}
                </div>
                <div className="flex justify-between gap-2 border-b border-seam/60 pb-2">
                  <dt className="text-[#7C8CA4]">Supplier Facilities</dt>
                  <dd className="m-0 text-right font-mono text-slate-200">
                    {selectedRow.supplierManufacturingCount !== null ? (
                      <span>
                        {selectedRow.supplierManufacturingCount} mfg · {selectedRow.supplierHqCount ?? 0} HQ
                      </span>
                    ) : (
                      <UnavailableState />
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-seam/60 pb-2">
                  <dt className="text-[#7C8CA4]">Supplier Capacity</dt>
                  <dd className="m-0">
                    {selectedRow.supplierCapacityAvailability ? (
                      <MeasurementStatusBadge status={selectedRow.supplierCapacityAvailability} />
                    ) : (
                      <UnavailableState />
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#7C8CA4]">Lead Time &amp; Full Excerpt</dt>
                  <dd className="m-0">
                    <UnavailableState
                      label="Unknown / Unavailable"
                      reason="Relationship API payload does not disclose real lead times or full filing excerpts."
                    />
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <UnavailableState label="Select a relationship record to inspect provenance details" />
          )}
        </aside>
      </div>
    </div>
  );
}
