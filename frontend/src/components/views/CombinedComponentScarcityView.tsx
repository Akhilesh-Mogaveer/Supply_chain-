import { useCallback, useEffect, useMemo, useState } from "react";
import { Boxes, Eye, FilterX, FlaskConical, Info } from "lucide-react";
import { sccsApi } from "../../api/client";
import { SUPPLYSIGHT_ASSETS } from "../../constants/assets";
import type {
  ComponentCombinedExposureItem,
  ComponentLinkedCompany,
} from "../../types/combined";
import type { IndustryType } from "../../types/operational";
import type { ConsoleTab } from "../../types/sccs";
import { HorizontalBarChart, type BarDatum } from "../charts/HorizontalBarChart";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { CombinedCompanyInspector } from "../common/CombinedCompanyInspector";
import { DataTable, type DataTableColumn } from "../common/DataTable";
import { TablePagination } from "../common/TablePagination";
import {
  EvidenceStatusBadge,
  IndustryBadge,
  MappingStatusBadge,
} from "../common/OperationalBadges";
import { ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { StatusBadge } from "../common/StatusBadge";
import { INDUSTRY_LABELS } from "../common/badgeLabels";

interface CombinedComponentScarcityViewProps {
  onNavigateTab: (tab: ConsoleTab) => void;
  onInspectStructural: (companyId: string) => void;
}

function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined) return "—";
  return Number.isInteger(value) ? value.toLocaleString() : value.toFixed(digits);
}

const FIRST_INDUSTRY = (Object.keys(INDUSTRY_LABELS) as IndustryType[])[0];
const SCARCITY_PAGE_SIZE = 10;

export function CombinedComponentScarcityView({
  onNavigateTab,
  onInspectStructural,
}: CombinedComponentScarcityViewProps) {
  const [items, setItems] = useState<ComponentCombinedExposureItem[]>([]);

  const [industry, setIndustry] = useState<IndustryType>(FIRST_INDUSTRY);
  const [limitedOnly, setLimitedOnly] = useState(false);
  const [includeScenario, setIncludeScenario] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchComponents = useCallback(
    (
      ind: IndustryType,
      limOnly: boolean,
      scenFlag: boolean,
      signal?: AbortSignal
    ) => {
      return sccsApi
        .getCombinedComponents(
          {
            industry: ind,
            limited_alternatives_only: limOnly,
            include_scenario: scenFlag,
            limit: 200,
            offset: 0,
          },
          signal
        )
        .then((res) => {
          if (res.data) {
            setItems(res.data.items);
            setError(null);
            setSelectedComponentId((prev) =>
              prev && res.data?.items.some((i) => i.component_id === prev)
                ? prev
                : res.data?.items[0]?.component_id ?? null
            );
          }
        })
        .catch((err: unknown) => {
          if ((err as { name?: string })?.name === "AbortError") return;
          setError((err as Error)?.message ?? "Failed to load component alternative scarcity data.");
        })
        .finally(() => setLoading(false));
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchComponents(industry, limitedOnly, includeScenario, controller.signal);
    return () => controller.abort();
  }, [industry, limitedOnly, includeScenario, fetchComponents]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (c) =>
        c.component_id.toLowerCase().includes(q) ||
        c.component_name.toLowerCase().includes(q) ||
        c.component_category.toLowerCase().includes(q)
    );
  }, [items, search]);

  const selectedComponent = useMemo(
    () =>
      filteredItems.find((c) => c.component_id === selectedComponentId) ??
      filteredItems[0] ??
      null,
    [filteredItems, selectedComponentId]
  );

  const summary = useMemo(() => {
    const limited = filteredItems.filter((c) => c.has_limited_qualified_alternatives).length;
    const formulationOnly = filteredItems.filter((c) => c.is_formulation_ingredient_only).length;
    return { limited, formulationOnly };
  }, [filteredItems]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / SCARCITY_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * SCARCITY_PAGE_SIZE;
    return filteredItems.slice(start, start + SCARCITY_PAGE_SIZE);
  }, [filteredItems, safePage]);

  const chartItems: BarDatum[] = useMemo(() => {
    const priority = filteredItems.filter(
      (c) =>
        c.procurement_bom_count > 0 ||
        c.has_limited_qualified_alternatives ||
        c.capable_manufacturers_count > 0
    );
    return priority.slice(0, 10).map((c) => ({
      id: c.component_id,
      label: c.component_name,
      value: c.eligible_qualified_alternatives_count,
      secondaryValue: c.capable_manufacturers_count,
      subLabel: `${c.conditionally_eligible_alternatives_count} cond · ${c.ineligible_or_unknown_alternatives_count} inelig/unk`,
      color: c.has_limited_qualified_alternatives ? "#F43F5E" : "#10B981",
    }));
  }, [filteredItems]);

  const columns: DataTableColumn<ComponentCombinedExposureItem>[] = [
    {
      key: "component",
      header: "Component",
      render: (r) => (
        <div className="max-w-[240px]">
          <div className="truncate font-medium text-slate-100" title={r.component_name}>
            {r.component_name}
          </div>
          <div className="truncate font-mono text-[11px] text-slate-400">
            {r.component_id} · {r.unit_of_measure ?? "Unit N/A"}
          </div>
        </div>
      ),
    },
    {
      key: "industry",
      header: "Industry",
      render: (r) => <IndustryBadge industry={r.industry} />,
    },
    {
      key: "bom",
      header: "BOM Scope",
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.is_formulation_ingredient_only || r.formulation_bom_count > 0 ? (
            <StatusBadge label={`Formulation (${r.formulation_bom_count})`} variant="amber" />
          ) : null}
          {r.procurement_bom_count > 0 ? (
            <StatusBadge label={`Procurement (${r.procurement_bom_count})`} variant="teal" />
          ) : null}
        </div>
      ),
    },
    {
      key: "links",
      header: "Real Links (Disc / Cand)",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">
          <span className="text-[#F5B841]">{r.disclosed_or_verified_relationships_count}</span> /{" "}
          <span className="text-amber-300">{r.candidate_relationships_count}</span>
        </span>
      ),
    },
    {
      key: "alternatives",
      header: "Alternatives (Qual / Cond)",
      align: "right",
      render: (r) => (
        <div className="flex flex-col items-end gap-0.5">
          <span className="font-mono tabular-nums">
            <span className="text-emerald-300">{r.eligible_qualified_alternatives_count}</span> /{" "}
            <span className="text-amber-300">{r.conditionally_eligible_alternatives_count}</span>
          </span>
          {r.has_limited_qualified_alternatives ? (
            <StatusBadge label="Limited Alternatives" variant="crimson" />
          ) : null}
        </div>
      ),
    },
    {
      key: "reason",
      header: includeScenario ? "Scarcity & Scenario Notes" : "Scarcity Assessment",
      render: (r) => (
        <div className="flex max-w-[260px] flex-col gap-1 text-[11px] text-[#A8987D]">
          <span title={r.alternative_scarcity_reason}>{r.alternative_scarcity_reason}</span>
          {includeScenario && r.scenario_shortage_observed ? (
            <StatusBadge
              label={`SCENARIO_ONLY Unmet: ${formatNumber(r.scenario_max_unmet_demand, 0)} ${r.unit_of_measure ?? ""}`}
              variant="iris"
            />
          ) : null}
        </div>
      ),
    },
    {
      key: "inspect",
      header: "Details",
      align: "right",
      render: (r) => {
        const active = selectedComponent?.component_id === r.component_id;
        return (
          <button
            type="button"
            onClick={() => setSelectedComponentId(r.component_id)}
            className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
              active
                ? "border-[#D99B38]/60 bg-[#D99B38]/16 text-[#F5D692]"
                : "border-seam bg-basalt text-slate-200 hover:border-[#D99B38]"
            }`}
          >
            <Eye size={12} aria-hidden="true" />
            {active ? "Selected" : "Inspect"}
          </button>
        );
      },
    },
  ];

  const linkedCompanyColumns = (roleLabel: string): DataTableColumn<ComponentLinkedCompany>[] => [
    {
      key: "company",
      header: roleLabel,
      render: (r) => (
        <div>
          <div className="font-medium text-slate-100">{r.official_name}</div>
          <div className="font-mono text-[11px] text-slate-400">{r.canonical_entity_id}</div>
        </div>
      ),
    },
    {
      key: "mapping",
      header: "Mapping",
      render: (r) => <MappingStatusBadge status={r.mapping_status} />,
    },
    {
      key: "evidence",
      header: "Link Evidence",
      render: (r) => <EvidenceStatusBadge status={r.evidence_status} />,
    },
    {
      key: "crit",
      header: "Structural Criticality",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums text-slate-200">
          {r.structural_criticality_score !== null
            ? `${r.structural_criticality_score.toFixed(1)} (${r.criticality_category})`
            : "Not in Graph"}
        </span>
      ),
    },
    {
      key: "action",
      header: "Inspect",
      align: "right",
      render: (r) => (
        <button
          type="button"
          onClick={() => setSelectedCompanyId(r.operational_company_id || r.canonical_entity_id)}
          className="inline-flex h-7 items-center rounded-md border border-seam bg-basalt px-2 text-[11px] font-medium text-[#F5D692] hover:border-[#D99B38]"
        >
          Profile
        </button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Header Controls */}
      <section className="executive-panel flex flex-col gap-3 rounded-xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <img
              src={SUPPLYSIGHT_ASSETS.infrastructure.digital}
              alt="Digital infrastructure and component dependency context"
              className="hidden h-12 w-20 shrink-0 rounded-md border border-[#284C85] object-cover sm:block"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge label={INDUSTRY_LABELS[industry]} variant="teal" />
                <StatusBadge
                  label={includeScenario ? "Scenario Shortages Shown (SCENARIO_ONLY)" : "Real Evidence Default"}
                  variant={includeScenario ? "iris" : "emerald"}
                />
              </div>
              <h2 className="mt-2 mb-1 font-display text-base font-medium text-[#F8F4EA]">
                Component Alternative Scarcity &amp; Structural Exposure
              </h2>
              <p className="m-0 max-w-3xl text-xs leading-relaxed text-[#9CB2D4]">
                Qualified manufacturing alternatives paired with linked buyers and suppliers from the 250-node graph.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab("op_alternatives")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#1E3B6E] bg-[#08152B] px-3 text-xs font-medium text-[#D8E6FA] hover:border-[#E5B84B] hover:text-[#F8F4EA]"
          >
            <Boxes size={13} aria-hidden="true" />
            Alternative Compatibility Workbench
          </button>
        </div>

        {/* Filter Bar */}
        <div className="grid gap-3 border-t border-seam pt-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="comp-scarcity-search" className="text-[11px] font-medium text-[#A8987D]">
              Search Component or Category
            </label>
            <input
              id="comp-scarcity-search"
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search wafer, HBM, inverter, elast..."
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 placeholder:text-slate-400 focus:border-[#D99B38] focus:outline-none"
            />
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="comp-scarcity-industry" className="text-[11px] font-medium text-[#A8987D]">
              Industry Filter
            </label>
            <select
              id="comp-scarcity-industry"
              value={industry}
              onChange={(e) => {
                setLoading(true);
                setIndustry(e.target.value as IndustryType);
                setPage(1);
              }}
              className="h-9 w-full min-w-0 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100 focus:border-[#D99B38] focus:outline-none"
            >
              {(Object.keys(INDUSTRY_LABELS) as IndustryType[]).map((ind) => (
                <option key={ind} value={ind}>
                  {INDUSTRY_LABELS[ind]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col justify-center gap-2 rounded-lg border border-seam bg-basalt px-3 py-2 text-xs">
            <label className="flex cursor-pointer items-center gap-2 text-slate-200">
              <input
                type="checkbox"
                checked={limitedOnly}
                onChange={(e) => {
                  setLoading(true);
                  setLimitedOnly(e.target.checked);
                  setPage(1);
                }}
                className="accent-amber-400"
              />
              <span>Limited qualified alternatives only</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-slate-200">
              <input
                type="checkbox"
                checked={includeScenario}
                onChange={(e) => {
                  setLoading(true);
                  setIncludeScenario(e.target.checked);
                  setPage(1);
                }}
                className="accent-amber-400"
              />
              <span>Include SCENARIO_ONLY unmet flags</span>
            </label>
          </div>

          <div className="flex items-end justify-end">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setIndustry(FIRST_INDUSTRY);
                setLimitedOnly(false);
                setIncludeScenario(false);
                setSearch("");
                setPage(1);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-seam bg-basalt px-3 text-xs font-medium text-slate-200 hover:border-seam-strong"
            >
              <FilterX size={13} aria-hidden="true" />
              Reset filters
            </button>
          </div>
        </div>

        {includeScenario ? (
          <ScenarioWarningBanner
            compact
            title="SCENARIO_ONLY Shortage Overlay"
            message="Scenario shortage counts shown in component rows originate strictly from synthetic stress-test assumptions."
          />
        ) : null}
      </section>

      {/* Formulation Warning */}
      <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-4 py-2.5 text-xs text-amber-200">
        <Info size={14} className="mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />
        <span>
          <strong>Formulation Ingredient Distinction:</strong> Active ingredients marked{" "}
          <em>Formulation BOM</em> come from regulatory filings and are not classified as procurement bottlenecks without disclosed supply links.
        </span>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} label="Loading component alternative scarcity explorer..." />
      ) : error ? (
        <ErrorState
          title="Component scarcity endpoint failed"
          message={error}
          onRetry={() => {
            setLoading(true);
            setError(null);
            void fetchComponents(industry, limitedOnly, includeScenario);
          }}
        />
      ) : (
        <>
          {chartItems.length > 0 ? (
            <HorizontalBarChart
              title="Qualified Alternatives vs. Capable Manufacturers (Key Components)"
              subtitle="Primary emerald/crimson bar = qualified alternatives; slate bar = capable manufacturers"
              items={chartItems}
              unit=" firms"
              secondaryLabel="Capable Mfg"
              selectedId={selectedComponent?.component_id ?? null}
              onSelect={(item) => setSelectedComponentId(item.id)}
            />
          ) : null}

          <section className="flex flex-col gap-3 rounded-lg border border-seam bg-carbon p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="m-0 font-display text-sm font-medium text-slate-100">
                Component Scarcity Matrix ({filteredItems.length})
              </h3>
              <span className="text-xs text-[#A8987D]">
                Limited alternatives: {summary.limited} · Formulation-only: {summary.formulationOnly}
              </span>
            </div>
            <DataTable
              caption="Component alternative scarcity explorer"
              columns={columns}
              rows={pagedItems}
              rowKey={(r) => r.component_id}
              emptyTitle="No matching components"
              emptyMessage="Adjust active filters or reset filters to view components for this industry."
            />
            <TablePagination
              page={safePage}
              pageSize={SCARCITY_PAGE_SIZE}
              totalItems={filteredItems.length}
              onPageChange={setPage}
              entityLabel="components"
            />
          </section>

          {selectedComponent ? (
            <section
              aria-label="Selected component supply chain breakdown"
              className="flex flex-col gap-4 rounded-lg border border-seam-strong bg-carbon p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <IndustryBadge industry={selectedComponent.industry} />
                    <EvidenceStatusBadge status={selectedComponent.evidence_status} />
                    {selectedComponent.has_limited_qualified_alternatives ? (
                      <StatusBadge label="Zero Qualified Alternatives" variant="crimson" />
                    ) : null}
                    {includeScenario && selectedComponent.scenario_shortage_observed ? (
                      <StatusBadge label="SCENARIO_ONLY Shortage" variant="iris" />
                    ) : null}
                  </div>
                  <h3 className="mt-2 mb-0 font-display text-base font-medium text-slate-100">
                    {selectedComponent.component_name}
                  </h3>
                  <p className="mt-1 mb-0 text-xs text-[#A8987D]">
                    {selectedComponent.alternative_scarcity_reason}
                  </p>
                </div>
                {includeScenario && selectedComponent.scenario_provenance_note ? (
                  <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs text-amber-200">
                    <FlaskConical size={13} aria-hidden="true" />
                    <span>{selectedComponent.scenario_provenance_note}</span>
                  </div>
                ) : null}
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <DataTable
                  caption="Component recorded suppliers"
                  columns={linkedCompanyColumns("Recorded Supplier")}
                  rows={selectedComponent.suppliers}
                  rowKey={(r) => `${r.canonical_entity_id}-sup`}
                  emptyTitle="No recorded suppliers"
                  emptyMessage="No direct commercial supplier disclosures in pilot data."
                />
                <DataTable
                  caption="Component linked buyers"
                  columns={linkedCompanyColumns("Connected Buyer")}
                  rows={selectedComponent.buyers}
                  rowKey={(r) => `${r.canonical_entity_id}-buy`}
                  emptyTitle="No linked buyers"
                  emptyMessage="No downstream commercial buyer links recorded for this component."
                />
              </div>
            </section>
          ) : null}

          {selectedCompanyId ? (
            <CombinedCompanyInspector
              companyId={selectedCompanyId}
              includeScenario={includeScenario}
              onClose={() => setSelectedCompanyId(null)}
              onSwitchCompany={(nextId) => setSelectedCompanyId(nextId)}
              onInspectStructural={onInspectStructural}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
