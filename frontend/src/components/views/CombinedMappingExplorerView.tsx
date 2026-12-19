import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, FilterX } from "lucide-react";
import { sccsApi } from "../../api/client";
import type { CombinedCompanyComparison, MappingStatus } from "../../types/combined";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { CombinedCompanyInspector } from "../common/CombinedCompanyInspector";
import { DataTable, type DataTableColumn } from "../common/DataTable";
import { MappingStatusBadge } from "../common/OperationalBadges";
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

  const columns: DataTableColumn<CombinedCompanyComparison>[] = [
    {
      key: "entity",
      header: "Company",
      render: (r) => (
        <div>
          <div className="font-medium text-slate-100">{r.display_name}</div>
          <div className="font-mono text-[11px] text-slate-400">{r.canonical_entity_id}</div>
        </div>
      ),
    },
    {
      key: "ids",
      header: "Structural / Operational IDs",
      render: (r) => (
        <div className="font-mono text-xs">
          <div>
            Str: <span className="text-[#F5B841]">{r.entity_mapping.structural_company_id ?? "—"}</span>
          </div>
          <div>
            Op: <span className="text-emerald-300">{r.entity_mapping.operational_company_id ?? "—"}</span>
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status & Confidence",
      render: (r) => (
        <div className="flex flex-col items-start gap-1">
          <MappingStatusBadge status={r.entity_mapping.mapping_status} />
          <span className="font-mono text-[10px] text-slate-400">
            {r.entity_mapping.mapping_confidence} ({r.entity_mapping.mapping_method})
          </span>
        </div>
      ),
    },
    {
      key: "evidence",
      header: "Identity Proof",
      render: (r) => (
        <div className="max-w-[320px] text-xs leading-relaxed text-[#CBB897]">
          <div>{r.entity_mapping.evidence}</div>
          {r.entity_mapping.ambiguity_reason ? (
            <div className="mt-0.5 text-rose-300">Ambiguous: {r.entity_mapping.ambiguity_reason}</div>
          ) : null}
        </div>
      ),
    },
    {
      key: "inspect",
      header: "Evidence",
      align: "right",
      render: (r) => (
        <button
          type="button"
          onClick={() => setSelectedCompanyId(r.canonical_entity_id)}
          className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
            selectedCompanyId === r.canonical_entity_id
              ? "border-[#D99B38]/60 bg-[#D99B38]/16 text-[#F5D692]"
              : "border-seam bg-basalt text-slate-200 hover:border-[#D99B38]"
          }`}
        >
          <Eye size={12} aria-hidden="true" />
          Inspect
        </button>
      ),
    },
  ];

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
        className="flex flex-col gap-4 rounded-lg border border-seam bg-carbon p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 font-display text-sm font-medium text-slate-100">
            Reconciled Entities ({filteredEntities.length})
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="map-search" className="text-[11px] font-medium text-[#A8987D]">
              Search Company or Proof
            </label>
            <input
              id="map-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ID, name, LEI, CIK..."
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 placeholder:text-slate-400 focus:border-[#D99B38] focus:outline-none"
            />
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="map-status" className="text-[11px] font-medium text-[#A8987D]">
              Mapping Status
            </label>
            <select
              id="map-status"
              value={mappingFilter}
              onChange={(e) => {
                setMappingFilter(e.target.value as "" | MappingStatus);
                setPage(1);
              }}
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 focus:border-[#D99B38] focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="matched">Matched</option>
              <option value="unmatched">Unmatched</option>
              <option value="ambiguous">Ambiguous</option>
              <option value="requires_review">Requires Review</option>
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="map-scope" className="text-[11px] font-medium text-[#A8987D]">
              Dataset Presence
            </label>
            <select
              id="map-scope"
              value={engineScope}
              onChange={(e) => {
                setEngineScope(e.target.value as EngineScopeFilter);
                setPage(1);
              }}
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 focus:border-[#D99B38] focus:outline-none"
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
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-seam bg-basalt px-3 text-xs font-medium text-slate-200 hover:border-seam-strong"
            >
              <FilterX size={13} aria-hidden="true" />
              Reset filters
            </button>
          </div>
        </div>

        <DataTable
          caption="Entity mapping index"
          columns={columns}
          rows={pagedEntities}
          rowKey={(r) => r.canonical_entity_id}
          emptyTitle="No matching entity records"
          emptyMessage="Broaden your search or mapping status filter."
        />

        <TablePagination
          page={safePage}
          pageSize={MAPPING_PAGE_SIZE}
          totalItems={filteredEntities.length}
          onPageChange={setPage}
          entityLabel="entities"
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
