import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, FileSearch, FilterX, Target } from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  CombinedCompanyComparison,
  CombinedDataQualityReport,
  MappingStatus,
} from "../../types/combined";
import { HorizontalBarChart, type BarDatum } from "../charts/HorizontalBarChart";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { CombinedCompanyInspector } from "../common/CombinedCompanyInspector";
import { DataTable, type DataTableColumn } from "../common/DataTable";
import { MetricReadout } from "../common/KpiCard";
import {
  ComparisonClassificationBadge,
  EvidenceStatusBadge,
  MappingStatusBadge,
} from "../common/OperationalBadges";
import { ProvenancePanel, ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { StatusBadge } from "../common/StatusBadge";

interface CombinedMappingTraceabilityViewProps {
  mode: "mapping" | "traceability";
  onInspectStructural: (companyId: string) => void;
}

type EngineScopeFilter = "" | "both" | "structural_only" | "operational_only";

export function CombinedMappingTraceabilityView({
  mode,
  onInspectStructural,
}: CombinedMappingTraceabilityViewProps) {
  const [dq, setDq] = useState<CombinedDataQualityReport | null>(null);
  const [entities, setEntities] = useState<CombinedCompanyComparison[]>([]);
  const [totalCount, setTotalCount] = useState(0);

  const [search, setSearch] = useState("");
  const [mappingFilter, setMappingFilter] = useState<"" | MappingStatus>("");
  const [engineScope, setEngineScope] = useState<EngineScopeFilter>("");
  const [includeScenario, setIncludeScenario] = useState(false);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMappingAndQuality = useCallback((scenFlag: boolean, signal?: AbortSignal) => {
    return Promise.all([
      sccsApi.getCombinedDataQuality({ refresh: false }, signal),
      sccsApi.getCombinedExposure(
        {
          include_scenario: scenFlag,
          limit: 300,
          offset: 0,
        },
        signal
      ),
    ])
      .then(([dqRes, expRes]) => {
        setDq(dqRes.data ?? null);
        setEntities(expRes.data?.items ?? []);
        setTotalCount(expRes.data?.total_count ?? 0);
        setError(null);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError((err as Error)?.message ?? "Failed to load entity mapping & traceability audit.");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadMappingAndQuality(includeScenario, controller.signal);
    return () => controller.abort();
  }, [includeScenario, loadMappingAndQuality]);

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

  const mappingBars: BarDatum[] = useMemo(() => {
    if (!dq) return [];
    return [
      {
        id: "matched",
        label: "Matched (Both Engines)",
        value: dq.mapping_status_counts.matched ?? 0,
        color: "#10B981",
      },
      {
        id: "unmatched",
        label: "Unmatched (Single Engine)",
        value: dq.mapping_status_counts.unmatched ?? 0,
        color: "#64748B",
      },
      {
        id: "ambiguous",
        label: "Ambiguous (Blocked Merge)",
        value: dq.mapping_status_counts.ambiguous ?? 0,
        color: "#F43F5E",
      },
      {
        id: "requires_review",
        label: "Requires Review",
        value: dq.mapping_status_counts.requires_review ?? 0,
        color: "#F59E0B",
      },
    ];
  }, [dq]);

  const availabilityBars: BarDatum[] = useMemo(() => {
    if (!dq) return [];
    return [
      {
        id: "inv_usd",
        label: "USD Balance Sheets Excluded (Inventory)",
        value: dq.financial_usd_inventory_records_excluded,
        color: "#F59E0B",
      },
      {
        id: "cap_unknown",
        label: "Capacity Not Disclosed / Unknown",
        value:
          (dq.operational_capacity_availability_counts.not_disclosed ?? 0) +
          (dq.operational_capacity_availability_counts.unknown ?? 0),
        color: "#F43F5E",
      },
      {
        id: "dem_unknown",
        label: "Buyer Demand Not Disclosed",
        value: dq.operational_demand_availability_counts.not_disclosed ?? 0,
        color: "#818CF8",
      },
      {
        id: "cand_only",
        label: "Candidate-Only Pilot Firms",
        value: dq.candidate_only_entities_count,
        color: "#2DD4BF",
      },
    ];
  }, [dq]);

  const columns: DataTableColumn<CombinedCompanyComparison>[] = [
    {
      key: "entity",
      header: "Canonical Entity",
      render: (r) => (
        <div>
          <div className="font-medium text-slate-100">{r.display_name}</div>
          <div className="font-mono text-[11px] text-[#7C8CA4]">{r.canonical_entity_id}</div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Mapping Status",
      render: (r) => (
        <div className="flex flex-col items-start gap-1">
          <MappingStatusBadge status={r.entity_mapping.mapping_status} />
          <span className="font-mono text-[10px] text-[#7C8CA4]">
            {r.entity_mapping.mapping_confidence} ({r.entity_mapping.mapping_method})
          </span>
        </div>
      ),
    },
    {
      key: "ids",
      header: "Structural ID / Operational ID",
      render: (r) => (
        <div className="font-mono text-xs">
          <div>
            Str: <span className="text-teal-300">{r.entity_mapping.structural_company_id ?? "—"}</span>
          </div>
          <div>
            Op: <span className="text-emerald-300">{r.entity_mapping.operational_company_id ?? "—"}</span>
          </div>
        </div>
      ),
    },
    ...(mode === "mapping"
      ? ([
          {
            key: "evidence",
            header: "Identity Proof & Notes",
            render: (r) => (
              <div className="max-w-[300px] text-xs leading-relaxed text-[#A8B5C8]">
                <div>{r.entity_mapping.evidence}</div>
                {r.entity_mapping.ambiguity_reason ? (
                  <div className="mt-0.5 text-rose-300">Ambiguous: {r.entity_mapping.ambiguity_reason}</div>
                ) : null}
              </div>
            ),
          },
          {
            key: "class",
            header: "Classification",
            render: (r) => <ComparisonClassificationBadge classification={r.comparison_classification} />,
          },
        ] satisfies DataTableColumn<CombinedCompanyComparison>[])
      : ([
          {
            key: "sources",
            header: "Source Records (Str / Op)",
            align: "right",
            render: (r) => (
              <span className="font-mono tabular-nums text-slate-200">
                {r.traceability.structural_source_records.length} /{" "}
                {r.traceability.operational_source_records.length}
              </span>
            ),
          },
          {
            key: "statuses",
            header: "Evidence Observed",
            render: (r) => (
              <div className="flex flex-wrap gap-1">
                {r.traceability.evidence_statuses_observed.length > 0 ? (
                  r.traceability.evidence_statuses_observed.map((st) => (
                    <EvidenceStatusBadge key={st} status={st} />
                  ))
                ) : (
                  <span className="text-[11px] text-[#7C8CA4]">Structural graph only</span>
                )}
              </div>
            ),
          },
        ] satisfies DataTableColumn<CombinedCompanyComparison>[])),
    {
      key: "inspect",
      header: "Inspect",
      align: "right",
      render: (r) => (
        <button
          type="button"
          onClick={() => setSelectedCompanyId(r.canonical_entity_id)}
          className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
            selectedCompanyId === r.canonical_entity_id
              ? "border-teal-400/50 bg-teal-400/15 text-teal-200"
              : "border-seam bg-basalt text-slate-200 hover:border-teal-400/40"
          }`}
        >
          <Eye size={12} aria-hidden="true" />
          Trace
        </button>
      ),
    },
  ];

  if (loading && !dq) {
    return (
      <LoadingSkeleton
        rows={5}
        label="Loading entity mapping reconciliation and source traceability audit..."
      />
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Entity mapping & traceability unavailable"
        message={error}
        onRetry={() => {
          setLoading(true);
          setError(null);
          void loadMappingAndQuality(includeScenario);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header Banner */}
      <section className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-seam bg-carbon p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              label={mode === "mapping" ? "Entity Mapping Explorer" : "Evidence Traceability Audit"}
              variant="teal"
            />
            <StatusBadge label="Never Merge by Name Alone" variant="emerald" />
            {dq ? (
              <StatusBadge
                label={`Scenario Consistency: ${dq.scenario_consistency_status}`}
                variant={dq.scenario_consistency_status === "valid" ? "emerald" : "crimson"}
              />
            ) : null}
          </div>
          <h2 className="mt-2 mb-1 flex items-center gap-2 font-display text-base font-medium text-slate-100">
            {mode === "mapping" ? (
              <Target size={16} className="text-teal-300" aria-hidden="true" />
            ) : (
              <FileSearch size={16} className="text-teal-300" aria-hidden="true" />
            )}
            {mode === "mapping"
              ? "Cross-Engine Entity Reconciliation Explorer"
              : "Evidence Traceability, USD Exclusions & Provenance Audit"}
          </h2>
          <p className="m-0 max-w-3xl text-xs leading-relaxed text-[#8B9BB4]">
            Reconciles 250 structural companies with 30 operational pilot firms using verified LEI/CIK
            and structural ID matches. Unmatched, ambiguous, and review-required records remain explicit.
          </p>
        </div>

        <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-200">
          <input
            type="checkbox"
            checked={includeScenario}
            onChange={(e) => {
              setLoading(true);
              setIncludeScenario(e.target.checked);
            }}
            className="accent-indigo-400"
          />
          <span>Include SCENARIO_ONLY provenance</span>
        </label>
      </section>

      {includeScenario ? (
        <ScenarioWarningBanner
          compact
          title="Scenario Provenance Traceability Included"
          message="Scenario pathway notes are surfaced inside inspected entities cleanly under SCENARIO_ONLY markers."
        />
      ) : null}

      {/* KPI Metrics */}
      {dq ? (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <MetricReadout
            label="Reconciled Entities"
            value={dq.total_reconciled_entities}
            tone="teal"
            hint={`${dq.total_structural_nodes} structural + ${dq.total_operational_companies} pilot`}
          />
          <MetricReadout
            label="Matched Both Engines"
            value={dq.mapping_status_counts.matched ?? 0}
            tone="emerald"
            hint="Verified structural <-> pilot links"
          />
          <MetricReadout
            label="Unmatched Entities"
            value={dq.mapping_status_counts.unmatched ?? 0}
            hint="235 outside pilot + 15 new pilot firms"
          />
          <MetricReadout
            label="Ambiguous / Review"
            value={(dq.mapping_status_counts.ambiguous ?? 0) + (dq.mapping_status_counts.requires_review ?? 0)}
            tone={
              (dq.mapping_status_counts.ambiguous ?? 0) + (dq.mapping_status_counts.requires_review ?? 0) > 0
                ? "crimson"
                : "emerald"
            }
            hint={`${dq.ambiguous_entity_ids.length} ambiguous · ${dq.requires_review_entity_ids.length} review`}
          />
          <MetricReadout
            label="Excluded USD Balances"
            value={dq.financial_usd_inventory_records_excluded}
            tone="amber"
            hint={`${dq.candidate_only_entities_count} candidate-only pilot firms`}
          />
        </section>
      ) : null}

      {/* Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <HorizontalBarChart
          title="Entity Reconciliation Breakdown"
          subtitle="Canonical mapping statuses across all 265 reconciled entities"
          items={mappingBars}
          unit=" entities"
          selectedId={mappingFilter || null}
          onSelect={(item) =>
            setMappingFilter(mappingFilter === item.id ? "" : (item.id as MappingStatus))
          }
        />
        <HorizontalBarChart
          title="Operational Evidence & Measurement Gaps"
          subtitle="Excluded USD inventories, unknown capacities, and candidate-only counts"
          items={availabilityBars}
          unit=" records"
        />
      </div>

      {/* Filters + Table */}
      <section className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="map-search" className="text-[11px] font-medium text-[#8B9BB4]">
              Search Entity or Proof
            </label>
            <input
              id="map-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, name, LEI, CIK..."
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 placeholder:text-[#7C8CA4] focus:border-teal-400 focus:outline-none"
            />
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="map-status" className="text-[11px] font-medium text-[#8B9BB4]">
              Mapping Status
            </label>
            <select
              id="map-status"
              value={mappingFilter}
              onChange={(e) => setMappingFilter(e.target.value as "" | MappingStatus)}
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
            >
              <option value="">All statuses</option>
              <option value="matched">Matched</option>
              <option value="unmatched">Unmatched</option>
              <option value="ambiguous">Ambiguous</option>
              <option value="requires_review">Requires Review</option>
            </select>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="map-scope" className="text-[11px] font-medium text-[#8B9BB4]">
              Dataset Presence
            </label>
            <select
              id="map-scope"
              value={engineScope}
              onChange={(e) => setEngineScope(e.target.value as EngineScopeFilter)}
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
            >
              <option value="">All entities ({totalCount})</option>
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
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-seam bg-basalt px-3 text-xs font-medium text-slate-200 hover:border-seam-strong"
            >
              <FilterX size={13} aria-hidden="true" />
              Reset filters
            </button>
          </div>
        </div>

        <DataTable
          caption="Entity mapping and evidence traceability explorer"
          columns={columns}
          rows={filteredEntities}
          rowKey={(r) => r.canonical_entity_id}
          emptyTitle="No matching entity records"
          emptyMessage="Broaden your search or mapping status filter."
        />
      </section>

      {selectedCompanyId ? (
        <CombinedCompanyInspector
          companyId={selectedCompanyId}
          includeScenario={includeScenario}
          onClose={() => setSelectedCompanyId(null)}
          onSwitchCompany={(nextId) => setSelectedCompanyId(nextId)}
          onInspectStructural={onInspectStructural}
        />
      ) : null}

      {dq ? (
        <ProvenancePanel
          title="Phase O6 Data Quality & Reconciliation Limitations"
          subtitle={`${dq.valid_scenario_pathways} valid / ${dq.invalid_scenario_pathways} invalid scenario pathways audited separately`}
          rows={dq.limitations.map((lim, idx) => ({
            label: `Limitation ${idx + 1}`,
            detail: lim,
            statusNode: <StatusBadge label="Documented Gap" variant="amber" />,
          }))}
        />
      ) : null}
    </div>
  );
}
