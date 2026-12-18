import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, FilterX, GitCompare, Layers } from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  CombinedCompanyComparison,
  ComparisonClassification,
  EvidenceProvenanceTier,
  MappingStatus,
} from "../../types/combined";
import type { IndustryType } from "../../types/operational";
import type { ConsoleTab } from "../../types/sccs";
import { ErrorState, LoadingSkeleton, UnavailableState } from "../common/AsyncStates";
import { CombinedCompanyInspector } from "../common/CombinedCompanyInspector";
import { DataTable, type DataTableColumn } from "../common/DataTable";
import { MetricReadout } from "../common/KpiCard";
import {
  ComparisonClassificationBadge,
  IndustryBadge,
  MappingStatusBadge,
  OperationalExposureBadge,
  StructuralExposureBadge,
} from "../common/OperationalBadges";
import { ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { StatusBadge } from "../common/StatusBadge";
import { INDUSTRY_LABELS } from "../common/badgeLabels";

interface CombinedExposureExplorerViewProps {
  onNavigateTab: (tab: ConsoleTab) => void;
  onInspectStructural: (companyId: string) => void;
  onSendToCompare?: (companyIds: string[]) => void;
}

const PAGE_LIMIT = 50;

export function CombinedExposureExplorerView({
  onNavigateTab,
  onInspectStructural,
  onSendToCompare,
}: CombinedExposureExplorerViewProps) {
  const [rows, setRows] = useState<CombinedCompanyComparison[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [offset, setOffset] = useState(0);

  const [search, setSearch] = useState("");
  const [industry, setIndustry] = useState<"" | IndustryType>("");
  const [sector, setSector] = useState("");
  const [classification, setClassification] = useState<"" | ComparisonClassification>("");
  const [mappingStatus, setMappingStatus] = useState<"" | MappingStatus>("");
  const [evidenceTier, setEvidenceTier] = useState<"" | EvidenceProvenanceTier>("");
  const [includeScenario, setIncludeScenario] = useState(false);

  const [selectedInspectId, setSelectedInspectId] = useState<string | null>(null);
  const [compareBasket, setCompareBasket] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchExposure = useCallback(
    (
      params: {
        q: string;
        ind: "" | IndustryType;
        sec: string;
        cls: "" | ComparisonClassification;
        map: "" | MappingStatus;
        tier: "" | EvidenceProvenanceTier;
        scen: boolean;
        pageOffset: number;
      },
      signal?: AbortSignal
    ) => {
      return sccsApi
        .getCombinedExposure(
          {
            search: params.q.trim() || undefined,
            industry: params.ind || undefined,
            sector: params.sec.trim() || undefined,
            classification: params.cls || undefined,
            mapping_status: params.map || undefined,
            evidence_tier: params.tier || undefined,
            include_scenario: params.scen,
            limit: PAGE_LIMIT,
            offset: params.pageOffset,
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
          setError((err as Error)?.message ?? "Failed to load combined exposure explorer.");
        })
        .finally(() => setLoading(false));
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchExposure(
      {
        q: search,
        ind: industry,
        sec: sector,
        cls: classification,
        map: mappingStatus,
        tier: evidenceTier,
        scen: includeScenario,
        pageOffset: offset,
      },
      controller.signal
    );
    return () => controller.abort();
  }, [
    search,
    industry,
    sector,
    classification,
    mappingStatus,
    evidenceTier,
    includeScenario,
    offset,
    fetchExposure,
  ]);

  const handleReset = () => {
    setLoading(true);
    setError(null);
    setSearch("");
    setIndustry("");
    setSector("");
    setClassification("");
    setMappingStatus("");
    setEvidenceTier("");
    setIncludeScenario(false);
    setOffset(0);
  };

  const toggleCompareCandidate = (id: string) => {
    setCompareBasket((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id].slice(0, 25)
    );
  };

  const sectorOptions = useMemo(() => {
    const defaults = ["ai", "semicond", "medicin", "tech", "software", "cloud"];
    const set = new Set<string>(defaults);
    for (const r of rows) {
      if (r.structural_exposure?.sector) {
        set.add(r.structural_exposure.sector);
      }
    }
    return Array.from(set).sort();
  }, [rows]);

  const pageStats = useMemo(() => {
    let matched = 0;
    let both = 0;
    let opOnly = 0;
    let strOnly = 0;
    for (const r of rows) {
      if (r.entity_mapping.mapping_status === "matched") matched += 1;
      if (r.comparison_classification === "structural_and_operational_exposure") both += 1;
      if (r.comparison_classification === "operational_exposure_only") opOnly += 1;
      if (r.comparison_classification === "structural_exposure_only") strOnly += 1;
    }
    return { matched, both, opOnly, strOnly };
  }, [rows]);

  const columns: DataTableColumn<CombinedCompanyComparison>[] = [
    {
      key: "entity",
      header: "Reconciled Entity",
      render: (r) => (
        <div className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-slate-100">{r.display_name}</span>
            {r.entity_mapping.operational_industry ? (
              <IndustryBadge industry={r.entity_mapping.operational_industry} />
            ) : null}
          </div>
          <span className="font-mono text-[11px] text-[#7C8CA4]">
            {r.canonical_entity_id}
            {r.entity_mapping.structural_sector ? ` · ${r.entity_mapping.structural_sector}` : ""}
          </span>
        </div>
      ),
    },
    {
      key: "classification",
      header: "Mapping & Classification",
      render: (r) => (
        <div className="flex flex-col items-start gap-1">
          <ComparisonClassificationBadge classification={r.comparison_classification} />
          <MappingStatusBadge status={r.entity_mapping.mapping_status} />
        </div>
      ),
    },
    {
      key: "structural",
      header: "Structural Metrics",
      render: (r) =>
        r.structural_exposure ? (
          <div className="flex flex-col gap-1">
            <StructuralExposureBadge
              present
              category={r.structural_exposure.criticality_category}
            />
            <span className="font-mono text-[11px] text-[#8B9BB4] tabular-nums">
              Crit{" "}
              {r.structural_exposure.structural_criticality_score !== null
                ? r.structural_exposure.structural_criticality_score.toFixed(1)
                : "—"}{" "}
              · Out {r.structural_exposure.out_degree} · In {r.structural_exposure.in_degree}
            </span>
          </div>
        ) : (
          <UnavailableState label="Not in Graph" />
        ),
    },
    {
      key: "operational",
      header: "Operational Evidence",
      render: (r) =>
        r.operational_exposure ? (
          <div className="flex flex-col gap-1">
            <OperationalExposureBadge
              hasExposure={r.operational_exposure.has_real_operational_exposure}
              tier={r.operational_exposure.relationship_evidence_tier}
            />
            <span className="font-mono text-[11px] text-[#8B9BB4] tabular-nums">
              {r.operational_exposure.disclosed_or_verified_relationships_count} disc ·{" "}
              {r.operational_exposure.candidate_relationships_count} cand ·{" "}
              {r.operational_exposure.manufacturing_facility_count} mfg
            </span>
          </div>
        ) : (
          <UnavailableState label="Outside Pilot" />
        ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => {
        const isInspecting = selectedInspectId === r.canonical_entity_id;
        const inCompare = compareBasket.includes(r.canonical_entity_id);
        return (
          <div className="inline-flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => toggleCompareCandidate(r.canonical_entity_id)}
              title="Toggle company in multi-entity comparison selection"
              className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                inCompare
                  ? "border-indigo-400/50 bg-indigo-400/15 text-indigo-200"
                  : "border-seam bg-basalt text-[#A8B5C8] hover:border-seam-strong hover:text-slate-100"
              }`}
            >
              <GitCompare size={12} aria-hidden="true" />
              {inCompare ? "Queued" : "Compare"}
            </button>
            <button
              type="button"
              onClick={() => setSelectedInspectId(r.canonical_entity_id)}
              className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
                isInspecting
                  ? "border-teal-400/60 bg-teal-400/15 text-teal-200"
                  : "border-seam bg-basalt text-slate-200 hover:border-teal-400/40"
              }`}
            >
              <Eye size={12} aria-hidden="true" />
              {isInspecting ? "Inspecting" : "Inspect"}
            </button>
          </div>
        );
      },
    },
  ];

  const currentPage = Math.floor(offset / PAGE_LIMIT) + 1;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_LIMIT));

  return (
    <div className="flex flex-col gap-5">
      {/* Top Action & Boundary Strip */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-seam bg-carbon px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label="Combined Exposure Matrix" variant="teal" />
          <StatusBadge
            label={includeScenario ? "Scenario Overlay Enabled (SCENARIO_ONLY)" : "Real Evidence Default"}
            variant={includeScenario ? "iris" : "emerald"}
          />
          <StatusBadge label="Independent Dimensions · No Merged Score" variant="neutral" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {compareBasket.length > 0 && onSendToCompare ? (
            <button
              type="button"
              onClick={() => onSendToCompare(compareBasket)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-400 px-3 text-xs font-medium text-abyss transition-colors hover:bg-teal-300"
            >
              <GitCompare size={13} aria-hidden="true" />
              Compare {compareBasket.length} Queued
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onNavigateTab("comb_compare")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-seam-strong bg-basalt px-3 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/40 hover:text-teal-200"
          >
            <Layers size={13} aria-hidden="true" />
            Comparison Builder
          </button>
        </div>
      </section>

      {/* Filters */}
      <section
        aria-label="Combined Exposure Filters"
        className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="exp-search" className="text-[11px] font-medium text-[#8B9BB4]">
              Search ID or Company
            </label>
            <input
              id="exp-search"
              type="search"
              value={search}
              onChange={(e) => {
                setLoading(true);
                setOffset(0);
                setSearch(e.target.value);
              }}
              placeholder="Search nvda, tsm, Eli Lilly..."
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 placeholder:text-[#7C8CA4] focus:border-teal-400 focus:outline-none"
            />
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="exp-industry" className="text-[11px] font-medium text-[#8B9BB4]">
              Operational Industry
            </label>
            <select
              id="exp-industry"
              value={industry}
              onChange={(e) => {
                setLoading(true);
                setOffset(0);
                setIndustry(e.target.value as "" | IndustryType);
              }}
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
            >
              <option value="">All industries</option>
              {(Object.keys(INDUSTRY_LABELS) as IndustryType[]).map((ind) => (
                <option key={ind} value={ind}>
                  {INDUSTRY_LABELS[ind]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="exp-sector" className="text-[11px] font-medium text-[#8B9BB4]">
              Structural Sector
            </label>
            <select
              id="exp-sector"
              value={sector}
              onChange={(e) => {
                setLoading(true);
                setOffset(0);
                setSector(e.target.value);
              }}
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
            >
              <option value="">All structural sectors</option>
              {sectorOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="exp-classification" className="text-[11px] font-medium text-[#8B9BB4]">
              Classification
            </label>
            <select
              id="exp-classification"
              value={classification}
              onChange={(e) => {
                setLoading(true);
                setOffset(0);
                setClassification(e.target.value as "" | ComparisonClassification);
              }}
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
            >
              <option value="">All classifications</option>
              <option value="structural_and_operational_exposure">Structural + Operational</option>
              <option value="structural_exposure_only">Structural Exposure Only</option>
              <option value="operational_exposure_only">Operational Exposure Only</option>
              <option value="insufficient_operational_evidence">Insufficient Operational</option>
              <option value="insufficient_structural_evidence">Insufficient Structural</option>
              <option value="no_detected_exposure_in_available_data">No Detected Exposure</option>
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="exp-mapping" className="text-[11px] font-medium text-[#8B9BB4]">
              Mapping Status
            </label>
            <select
              id="exp-mapping"
              value={mappingStatus}
              onChange={(e) => {
                setLoading(true);
                setOffset(0);
                setMappingStatus(e.target.value as "" | MappingStatus);
              }}
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
            >
              <option value="">All mapping statuses</option>
              <option value="matched">Matched</option>
              <option value="unmatched">Unmatched</option>
              <option value="ambiguous">Ambiguous</option>
              <option value="requires_review">Requires Review</option>
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="exp-tier" className="text-[11px] font-medium text-[#8B9BB4]">
              Evidence Tier
            </label>
            <select
              id="exp-tier"
              value={evidenceTier}
              onChange={(e) => {
                setLoading(true);
                setOffset(0);
                setEvidenceTier(e.target.value as "" | EvidenceProvenanceTier);
              }}
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
            >
              <option value="">All evidence tiers</option>
              <option value="disclosed">Disclosed</option>
              <option value="verified">Verified</option>
              <option value="mixed">Mixed (Disclosed + Cand)</option>
              <option value="candidate">Candidate Only</option>
              <option value="none">None / Outside Pilot</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-seam pt-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={includeScenario}
              onChange={(e) => {
                setLoading(true);
                setIncludeScenario(e.target.checked);
              }}
              className="accent-indigo-400"
            />
            <span>Include segregated SCENARIO_ONLY outcomes in entity records</span>
          </label>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-seam bg-basalt px-3 text-xs font-medium text-slate-200 transition-colors hover:border-seam-strong"
          >
            <FilterX size={13} aria-hidden="true" />
            Reset filters
          </button>
        </div>

        {includeScenario ? (
          <ScenarioWarningBanner
            compact
            title="SCENARIO_ONLY Outcomes Included"
            message="Scenario shortage results are fetched only under `scenario_outcomes` inside inspected company profiles without altering real evidence totals."
          />
        ) : null}
      </section>

      {/* Active Result Summary Cards */}
      <section aria-label="Filtered Exposure Summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricReadout
          label="Matching Reconciled Entities"
          value={totalCount}
          tone="teal"
          hint={`Showing ${rows.length} on page ${currentPage} of ${totalPages}`}
        />
        <MetricReadout
          label="Cross-Engine Matched (Page)"
          value={pageStats.matched}
          tone="emerald"
          hint="Present in both structural graph & operational pilot"
        />
        <MetricReadout
          label="Structural + Operational (Page)"
          value={pageStats.both}
          tone="teal"
          hint="Real dependencies alongside topological graph node"
        />
        <MetricReadout
          label="Engine-Exclusive (Page)"
          value={pageStats.opOnly + pageStats.strOnly}
          tone="amber"
          hint={`${pageStats.opOnly} operational-only · ${pageStats.strOnly} structural-only`}
        />
      </section>

      {/* Main Table */}
      {loading && rows.length === 0 ? (
        <LoadingSkeleton rows={5} label="Loading Structural vs Operational Exposure explorer..." />
      ) : error ? (
        <ErrorState
          title="Combined exposure query failed"
          message={error}
          onRetry={() => {
            setLoading(true);
            setError(null);
            void fetchExposure({
              q: search,
              ind: industry,
              sec: sector,
              cls: classification,
              map: mappingStatus,
              tier: evidenceTier,
              scen: includeScenario,
              pageOffset: offset,
            });
          }}
        />
      ) : (
        <section className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="m-0 font-display text-sm font-medium text-slate-100">
                Reconciled Entities ({totalCount})
              </h2>
              <p className="mt-0.5 mb-0 text-xs text-[#8B9BB4]">
                Click Inspect on any row to fetch its complete `GET /api/v1/combined/company/{'{id}'}` dossier.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                disabled={offset === 0 || loading}
                onClick={() => {
                  setLoading(true);
                  setOffset((prev) => Math.max(0, prev - PAGE_LIMIT));
                }}
                className="h-8 rounded-lg border border-seam-strong bg-basalt px-3 text-slate-200 disabled:opacity-45"
              >
                Previous
              </button>
              <span className="font-mono text-[#8B9BB4] tabular-nums">
                Page {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={offset + rows.length >= totalCount || loading}
                onClick={() => {
                  setLoading(true);
                  setOffset((prev) => prev + PAGE_LIMIT);
                }}
                className="h-8 rounded-lg border border-seam-strong bg-basalt px-3 text-slate-200 disabled:opacity-45"
              >
                Next
              </button>
            </div>
          </div>

          <DataTable
            caption="Structural vs Operational Exposure Explorer"
            columns={columns}
            rows={rows}
            rowKey={(r) => r.canonical_entity_id}
            emptyTitle="No reconciled entities match filters"
            emptyMessage="Try resetting one or more classification, industry, or mapping status filters."
          />
        </section>
      )}

      {/* Embedded Combined Company Detail Inspector */}
      {selectedInspectId ? (
        <CombinedCompanyInspector
          companyId={selectedInspectId}
          includeScenario={includeScenario}
          onClose={() => setSelectedInspectId(null)}
          onSwitchCompany={(nextId) => setSelectedInspectId(nextId)}
          onInspectStructural={onInspectStructural}
        />
      ) : null}
    </div>
  );
}
