import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, FilterX, GitCompare, Layers, Search } from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  CombinedCompanyComparison,
  ComparisonClassification,
  EvidenceProvenanceTier,
  MappingStatus,
} from "../../types/combined";
import type { IndustryType } from "../../types/operational";
import type { ConsoleTab } from "../../types/sccs";
import { EmptyState, ErrorState, LoadingSkeleton, UnavailableState } from "../common/AsyncStates";
import { CombinedCompanyInspector } from "../common/CombinedCompanyInspector";
import {
  ComparisonClassificationBadge,
  IndustryBadge,
  MappingStatusBadge,
  OperationalExposureBadge,
  StructuralExposureBadge,
} from "../common/OperationalBadges";
import { ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { StatusBadge } from "../common/StatusBadge";
import { TablePagination } from "../common/TablePagination";
import { INDUSTRY_LABELS } from "../common/badgeLabels";

interface CombinedExposureExplorerViewProps {
  onNavigateTab: (tab: ConsoleTab) => void;
  onInspectStructural: (companyId: string) => void;
  onSendToCompare?: (companyIds: string[]) => void;
}

const PAGE_LIMIT = 10;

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

  const currentPage = Math.floor(offset / PAGE_LIMIT) + 1;

  return (
    <div className="flex flex-col gap-4 text-[var(--ink)]">
      {/* 1. Evidence Mode Banner */}
      <section className="nb-panel flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {includeScenario ? (
            <StatusBadge label="Scenario Overlay Enabled (SCENARIO_ONLY)" variant="amber" />
          ) : (
            <StatusBadge label="Real Evidence Default" variant="emerald" />
          )}
          <span className="text-xs font-medium text-[var(--ink-soft)]">
            Independent structural &amp; operational dimensions (no merged score)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {compareBasket.length > 0 && onSendToCompare ? (
            <button
              type="button"
              onClick={() => onSendToCompare(compareBasket)}
              className="nb-button inline-flex h-8 items-center gap-1.5 px-3 text-xs"
            >
              <GitCompare size={13} aria-hidden="true" />
              Compare {compareBasket.length} Queued
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onNavigateTab("comb_compare")}
            className="nb-button inline-flex h-8 items-center gap-1.5 !bg-[var(--surface)] px-3 text-xs hover:!bg-[var(--accent)]"
          >
            <Layers size={13} className="text-[var(--ink)]" aria-hidden="true" />
            Comparison Builder
          </button>
        </div>
      </section>

      {/* 2. Six-Control Filter Panel */}
      <section
        aria-label="Combined Exposure Filters"
        className="nb-panel flex flex-col gap-3 p-4 sm:p-5"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="exp-search" className="text-[11px] font-semibold text-[var(--ink-soft)]">
              Search ID or Company
            </label>
            <div className="relative">
              <Search
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--ink-muted)]"
              />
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
                className="nb-input h-9 w-full min-w-0 pr-2.5 pl-8 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
              />
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="exp-industry" className="text-[11px] font-semibold text-[var(--ink-soft)]">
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
              className="nb-input h-9 w-full min-w-0 px-2.5 text-xs text-[var(--ink)]"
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
            <label htmlFor="exp-sector" className="text-[11px] font-semibold text-[var(--ink-soft)]">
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
              className="nb-input h-9 w-full min-w-0 px-2.5 text-xs text-[var(--ink)]"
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
            <label htmlFor="exp-classification" className="text-[11px] font-semibold text-[var(--ink-soft)]">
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
              className="nb-input h-9 w-full min-w-0 px-2.5 text-xs text-[var(--ink)]"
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
            <label htmlFor="exp-mapping" className="text-[11px] font-semibold text-[var(--ink-soft)]">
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
              className="nb-input h-9 w-full min-w-0 px-2.5 text-xs text-[var(--ink)]"
            >
              <option value="">All mapping statuses</option>
              <option value="matched">Matched</option>
              <option value="unmatched">Unmatched</option>
              <option value="ambiguous">Ambiguous</option>
              <option value="requires_review">Requires Review</option>
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="exp-tier" className="text-[11px] font-semibold text-[var(--ink-soft)]">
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
              className="nb-input h-9 w-full min-w-0 px-2.5 text-xs text-[var(--ink)]"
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

        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[var(--ink)] pt-3">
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
              onChange={(e) => {
                setLoading(true);
                setIncludeScenario(e.target.checked);
              }}
              className="accent-[var(--ink)]"
            />
            <span>Include segregated SCENARIO_ONLY outcomes in entity records</span>
          </label>

          <button
            type="button"
            onClick={handleReset}
            className="nb-button inline-flex h-8 items-center gap-1.5 !bg-[var(--surface)] px-3 text-xs hover:!bg-[var(--accent)]"
          >
            <FilterX size={13} className="text-[var(--ink)]" aria-hidden="true" />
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

      {/* 3. Full-Width Reconciled Entities Table */}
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
        <section className="nb-panel flex flex-col gap-3 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-[var(--ink)] pb-3">
            <div className="flex items-start gap-2.5">
              <Layers
                size={18}
                strokeWidth={1.8}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[var(--ink)]"
              />
              <div>
                <h2 className="font-display m-0 text-sm font-bold tracking-wider text-[var(--ink)] uppercase">
                  Reconciled Entities ({totalCount})
                </h2>
                <p className="mt-1 mb-0 text-xs text-[var(--ink-soft)]">
                  Select Inspect on any entity row to review its structural and operational profile.
                </p>
              </div>
            </div>
          </div>

          <div className="nb-well overflow-x-auto">
            {rows.length === 0 ? (
              <EmptyState
                title="No reconciled entities match filters"
                message="Try resetting one or more classification, industry, or mapping status filters."
              />
            ) : (
              <table className="w-full border-collapse text-left text-xs">
                <caption className="sr-only">Structural vs Operational Exposure Explorer</caption>
                <thead>
                  <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold uppercase tracking-wide text-[var(--ink)]">
                    <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                      Reconciled Entity
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                      Mapping &amp; Classification
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                      Structural Metrics
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                      Operational Evidence
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ink)]/20 bg-[var(--surface)]">
                  {rows.map((r) => {
                    const isInspecting = selectedInspectId === r.canonical_entity_id;
                    const inCompare = compareBasket.includes(r.canonical_entity_id);
                    return (
                      <tr
                        key={r.canonical_entity_id}
                        className={`transition-colors ${
                          isInspecting ? "bg-[var(--surface-alt)]" : "hover:bg-[var(--surface-alt)]"
                        }`}
                      >
                        <td className="px-3.5 py-2.5 align-middle">
                          <div className="flex flex-col gap-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-[var(--ink)]">
                                {r.display_name}
                              </span>
                              {r.entity_mapping.operational_industry ? (
                                <IndustryBadge industry={r.entity_mapping.operational_industry} />
                              ) : null}
                            </div>
                            <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                              {r.canonical_entity_id}
                              {r.entity_mapping.structural_sector
                                ? ` · ${r.entity_mapping.structural_sector}`
                                : ""}
                            </span>
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 align-middle">
                          <div className="flex flex-col items-start gap-1">
                            <ComparisonClassificationBadge
                              classification={r.comparison_classification}
                            />
                            <MappingStatusBadge status={r.entity_mapping.mapping_status} />
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 align-middle">
                          {r.structural_exposure ? (
                            <div className="flex flex-col gap-1">
                              <StructuralExposureBadge
                                present
                                category={r.structural_exposure.criticality_category}
                              />
                              <span className="font-mono text-[11px] whitespace-nowrap text-[var(--ink-soft)] tabular-nums">
                                Crit{" "}
                                {r.structural_exposure.structural_criticality_score !== null
                                  ? r.structural_exposure.structural_criticality_score.toFixed(1)
                                  : "—"}{" "}
                                · Out {r.structural_exposure.out_degree} · In{" "}
                                {r.structural_exposure.in_degree}
                              </span>
                            </div>
                          ) : (
                            <UnavailableState label="Not in Graph" />
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 align-middle">
                          {r.operational_exposure ? (
                            <div className="flex flex-col gap-1">
                              <OperationalExposureBadge
                                hasExposure={r.operational_exposure.has_real_operational_exposure}
                                tier={r.operational_exposure.relationship_evidence_tier}
                              />
                              <span className="font-mono text-[11px] whitespace-nowrap text-[var(--ink-soft)] tabular-nums">
                                {r.operational_exposure.disclosed_or_verified_relationships_count}{" "}
                                disc · {r.operational_exposure.candidate_relationships_count} cand ·{" "}
                                {r.operational_exposure.manufacturing_facility_count} mfg
                              </span>
                            </div>
                          ) : (
                            <UnavailableState label="Outside Pilot" />
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right align-middle">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleCompareCandidate(r.canonical_entity_id)}
                              title="Toggle company in multi-entity comparison selection"
                              className={`nb-button inline-flex h-7 items-center gap-1 px-2 text-[11px] ${
                                inCompare
                                  ? ""
                                  : "!bg-[var(--surface)] hover:!bg-[var(--accent)]"
                              }`}
                            >
                              <GitCompare size={12} aria-hidden="true" />
                              {inCompare ? "Queued" : "Compare"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedInspectId(r.canonical_entity_id)}
                              className={`nb-button inline-flex h-7 items-center gap-1 px-2.5 text-[11px] ${
                                isInspecting
                                  ? ""
                                  : "!bg-[var(--surface)] hover:!bg-[var(--accent)]"
                              }`}
                            >
                              <Eye size={12} aria-hidden="true" />
                              {isInspecting ? "Inspecting" : "Inspect"}
                            </button>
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
            page={currentPage}
            pageSize={PAGE_LIMIT}
            totalItems={totalCount}
            onPageChange={(nextPage) => {
              setLoading(true);
              setOffset((nextPage - 1) * PAGE_LIMIT);
            }}
            entityLabel="entities"
            variant="executive"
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
