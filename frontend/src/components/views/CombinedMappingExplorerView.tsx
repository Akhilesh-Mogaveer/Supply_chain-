import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, FilterX, GitFork, Search } from "lucide-react";
import { sccsApi } from "../../api/client";
import type { CombinedCompanyComparison, MappingStatus } from "../../types/combined";
import { EmptyState, ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { CombinedCompanyInspector } from "../common/CombinedCompanyInspector";
import { IndustryBadge, MappingStatusBadge } from "../common/OperationalBadges";
import { TablePagination } from "../common/TablePagination";

interface CombinedMappingExplorerViewProps {
  onInspectStructural: (companyId: string) => void;
}

type EngineScopeFilter = "" | "both" | "structural_only" | "operational_only";

const MAPPING_PAGE_SIZE = 10;

export function CombinedMappingExplorerView({
  onInspectStructural,
}: CombinedMappingExplorerViewProps) {
  const [entities, setEntities] = useState<CombinedCompanyComparison[]>([]);

  const [search, setSearch] = useState("");
  const [mappingFilter, setMappingFilter] = useState<"" | MappingStatus>("");
  const [engineScope, setEngineScope] = useState<EngineScopeFilter>("");
  const [page, setPage] = useState(1);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEntities = useCallback((signal?: AbortSignal) => {
    return sccsApi
      .getCombinedExposure(
        {
          include_scenario: false,
          limit: 300,
          offset: 0,
        },
        signal
      )
      .then((res) => {
        setEntities(res.data?.items ?? []);
        setError(null);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError((err as Error)?.message ?? "Failed to load reconciled entities.");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadEntities(controller.signal);
    return () => controller.abort();
  }, [loadEntities]);

  const filteredEntities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entities.filter((item) => {
      const m = item.entity_mapping;
      if (mappingFilter && m.mapping_status !== mappingFilter) return false;
      if (engineScope === "both" && (!m.structural_company_id || !m.operational_company_id)) {
        return false;
      }
      if (engineScope === "structural_only" && (!m.structural_company_id || m.operational_company_id)) {
        return false;
      }
      if (engineScope === "operational_only" && (m.structural_company_id || !m.operational_company_id)) {
        return false;
      }
      if (q) {
        const hay = `${item.canonical_entity_id} ${item.display_name} ${m.structural_company_id ?? ""} ${m.operational_company_id ?? ""} ${m.evidence}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entities, search, mappingFilter, engineScope]);

  const totalPages = Math.max(1, Math.ceil(filteredEntities.length / MAPPING_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedEntities = useMemo(() => {
    const start = (safePage - 1) * MAPPING_PAGE_SIZE;
    return filteredEntities.slice(start, start + MAPPING_PAGE_SIZE);
  }, [filteredEntities, safePage]);

  if (loading && entities.length === 0) {
    return <LoadingSkeleton rows={5} label="Loading entity mapping index..." />;
  }

  if (error) {
    return (
      <ErrorState
        title="Entity mapping unavailable"
        message={error}
        onRetry={() => {
          setLoading(true);
          setError(null);
          void loadEntities();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <section
        aria-label="Entity Mapping Table"
        className="nb-panel flex flex-col gap-4 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <GitFork
              size={18}
              strokeWidth={2}
              aria-hidden="true"
              className="shrink-0 text-[var(--ink)]"
            />
            <h2 className="font-display m-0 text-sm font-bold tracking-wider text-[var(--ink)] uppercase">
              Reconciled Entities ({filteredEntities.length})
            </h2>
          </div>
        </div>

        {/* Filter Row */}
        <div className="grid gap-3 border-t-2 border-[var(--ink)] pt-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="map-search" className="text-[11px] font-semibold text-[var(--ink-soft)]">
              Search Company or Proof
            </label>
            <div className="relative">
              <Search
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--ink-soft)]"
              />
              <input
                id="map-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search ID, name, LEI, CIK..."
                className="nb-input h-9 w-full min-w-0 pr-2.5 pl-8 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
              />
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="map-status" className="text-[11px] font-semibold text-[var(--ink-soft)]">
              Mapping Status
            </label>
            <select
              id="map-status"
              value={mappingFilter}
              onChange={(e) => {
                setMappingFilter(e.target.value as "" | MappingStatus);
                setPage(1);
              }}
              className="nb-input h-9 w-full min-w-0 px-3 text-xs text-[var(--ink)]"
            >
              <option value="">All statuses</option>
              <option value="matched">Matched</option>
              <option value="unmatched">Unmatched</option>
              <option value="ambiguous">Ambiguous</option>
              <option value="requires_review">Requires Review</option>
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="map-scope" className="text-[11px] font-semibold text-[var(--ink-soft)]">
              Dataset Presence
            </label>
            <select
              id="map-scope"
              value={engineScope}
              onChange={(e) => {
                setEngineScope(e.target.value as EngineScopeFilter);
                setPage(1);
              }}
              className="nb-input h-9 w-full min-w-0 px-3 text-xs text-[var(--ink)]"
            >
              <option value="">All entities</option>
              <option value="both">Matched in both engines</option>
              <option value="operational_only">Operational pilot only</option>
              <option value="structural_only">Structural graph only</option>
            </select>
          </div>

          <div className="flex items-end justify-end">
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setMappingFilter("");
                setEngineScope("");
                setPage(1);
              }}
              className="nb-button inline-flex h-9 items-center gap-1.5 bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-alt)]"
            >
              <FilterX size={13} className="text-[var(--ink)]" aria-hidden="true" />
              Reset filters
            </button>
          </div>
        </div>

        {/* Entity Mapping Table */}
        <div className="nb-well overflow-x-auto">
          {pagedEntities.length === 0 ? (
            <EmptyState
              title="No matching entity records"
              message="Broaden your search or mapping status filter."
            />
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <caption className="sr-only">Entity mapping index</caption>
              <thead>
                <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold tracking-wide text-[var(--ink)] uppercase">
                  <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                    Company
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                    Structural / Operational IDs
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                    Status &amp; Confidence
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                    Identity Proof
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 text-right whitespace-nowrap">
                    Evidence
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ink)]/20 bg-[var(--surface)]">
                {pagedEntities.map((r) => {
                  const isInspecting = selectedCompanyId === r.canonical_entity_id;
                  const m = r.entity_mapping;
                  return (
                    <tr
                      key={r.canonical_entity_id}
                      className={`transition-colors even:bg-[var(--paper)]/60 ${
                        isInspecting ? "bg-[var(--surface-alt)]" : "hover:bg-[var(--surface-alt)]"
                      }`}
                    >
                      <td className="px-3.5 py-2.5 align-middle">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[var(--ink)]">{r.display_name}</span>
                          {m.operational_industry ? (
                            <IndustryBadge industry={m.operational_industry} />
                          ) : null}
                        </div>
                        <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                          {r.canonical_entity_id}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 align-middle font-mono text-xs whitespace-nowrap">
                        <div>
                          <span className="text-[var(--ink-muted)]">Str: </span>
                          <span
                            className={
                              m.structural_company_id
                                ? "font-bold text-[var(--ink)] border-b-2 border-[var(--risk-low)]"
                                : "text-[var(--ink-muted)]"
                            }
                          >
                            {m.structural_company_id ?? "—"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--ink-muted)]">Op: </span>
                          <span
                            className={
                              m.operational_company_id
                                ? "font-bold text-[var(--ink)] border-b-2 border-[var(--risk-low)]"
                                : "text-[var(--ink-muted)]"
                            }
                          >
                            {m.operational_company_id ?? "—"}
                          </span>
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 align-middle">
                        <div className="flex flex-col items-start gap-1">
                          <MappingStatusBadge status={m.mapping_status} />
                          <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                            {m.mapping_confidence} ({m.mapping_method})
                          </span>
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 align-middle">
                        <div className="max-w-[360px] text-xs leading-relaxed text-[var(--ink-soft)]">
                          <div>{m.evidence}</div>
                          {m.ambiguity_reason ? (
                            <div className="mt-0.5 inline-block border-b-2 border-[var(--risk-critical)] font-semibold text-[var(--ink)]">
                              Ambiguous: {m.ambiguity_reason}
                            </div>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-right align-middle">
                        <button
                          type="button"
                          onClick={() => setSelectedCompanyId(r.canonical_entity_id)}
                          className={`nb-button inline-flex h-7 items-center gap-1 px-2.5 text-[11px] font-bold ${
                            isInspecting
                              ? "bg-[var(--accent)] text-[var(--ink)]"
                              : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-alt)]"
                          }`}
                        >
                          <Eye size={12} aria-hidden="true" />
                          Inspect
                        </button>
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
          pageSize={MAPPING_PAGE_SIZE}
          totalItems={filteredEntities.length}
          onPageChange={setPage}
          entityLabel="entities"
          variant="executive"
        />
      </section>

      {selectedCompanyId ? (
        <CombinedCompanyInspector
          companyId={selectedCompanyId}
          includeScenario={false}
          onClose={() => setSelectedCompanyId(null)}
          onSwitchCompany={(nextId) => setSelectedCompanyId(nextId)}
          onInspectStructural={onInspectStructural}
        />
      ) : null}
    </div>
  );
}
