import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Boxes, Eye, FilterX, FlaskConical, Info, Search } from "lucide-react";
import { sccsApi } from "../../api/client";
import { NB_RISK_COLORS } from "../../constants/theme";
import type {
  ComponentCombinedExposureItem,
  ComponentLinkedCompany,
} from "../../types/combined";
import type { IndustryType } from "../../types/operational";
import type { ConsoleTab } from "../../types/sccs";
import { HorizontalBarChart, type BarDatum } from "../charts/HorizontalBarChart";
import { EmptyState, ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { CombinedCompanyInspector } from "../common/CombinedCompanyInspector";
import { DataTable, type DataTableColumn } from "../common/DataTable";
import {
  EvidenceStatusBadge,
  IndustryBadge,
  MappingStatusBadge,
} from "../common/OperationalBadges";
import { ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { StatusBadge } from "../common/StatusBadge";
import { TablePagination } from "../common/TablePagination";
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
      color: c.has_limited_qualified_alternatives
        ? NB_RISK_COLORS.critical
        : NB_RISK_COLORS.low,
    }));
  }, [filteredItems]);

  const linkedCompanyColumns = (roleLabel: string): DataTableColumn<ComponentLinkedCompany>[] => [
    {
      key: "company",
      header: roleLabel,
      render: (r) => (
        <div>
          <div className="font-bold text-[var(--ink)]">{r.official_name}</div>
          <div className="font-mono text-[11px] text-[var(--ink-muted)]">{r.canonical_entity_id}</div>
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
        <span className="font-mono font-bold tabular-nums text-[var(--ink)]">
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
          className="nb-button inline-flex h-7 items-center !bg-[var(--surface)] px-2.5 text-[11px] hover:!bg-[var(--accent)]"
        >
          Profile
        </button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5 text-[var(--ink)]">
      {/* Component Intelligence Overview Panel */}
      <section className="nb-panel flex flex-col gap-3.5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={INDUSTRY_LABELS[industry]} variant="teal" />
              {includeScenario ? (
                <StatusBadge label="Scenario Shortages Shown (SCENARIO_ONLY)" variant="amber" />
              ) : (
                <StatusBadge label="Real Evidence Default" variant="emerald" />
              )}
            </div>
            <h2 className="font-display mt-2 mb-1 text-base font-bold tracking-wider text-[var(--ink)] uppercase">
              Component Alternative Scarcity &amp; Structural Exposure
            </h2>
            <p className="m-0 max-w-3xl text-xs leading-relaxed text-[var(--ink-soft)]">
              Qualified manufacturing alternatives paired with linked buyers and suppliers from the 250-node graph.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab("op_alternatives")}
            className="nb-button inline-flex h-9 items-center gap-1.5 !bg-[var(--surface)] px-3.5 text-xs hover:!bg-[var(--accent)]"
          >
            <Boxes size={13} className="text-[var(--ink)]" aria-hidden="true" />
            Alternative Compatibility Workbench
          </button>
        </div>

        {/* Filter Bar */}
        <div className="grid gap-3 border-t-2 border-[var(--ink)] pt-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="comp-scarcity-search" className="text-[11px] font-semibold text-[var(--ink-soft)]">
              Search Component or Category
            </label>
            <div className="relative">
              <Search
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <input
                id="comp-scarcity-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search wafer, HBM, inverter, elast..."
                className="nb-input h-9 w-full min-w-0 pr-2.5 pl-8 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
              />
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="comp-scarcity-industry" className="text-[11px] font-semibold text-[var(--ink-soft)]">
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
              className="nb-input h-9 w-full min-w-0 px-3 text-xs text-[var(--ink)]"
            >
              {(Object.keys(INDUSTRY_LABELS) as IndustryType[]).map((ind) => (
                <option key={ind} value={ind}>
                  {INDUSTRY_LABELS[ind]}
                </option>
              ))}
            </select>
          </div>

          <div className="nb-well flex flex-col justify-center gap-2 px-3 py-2 text-xs">
            <label className="flex cursor-pointer items-center gap-2 font-medium text-[var(--ink)]">
              <input
                type="checkbox"
                checked={limitedOnly}
                onChange={(e) => {
                  setLoading(true);
                  setLimitedOnly(e.target.checked);
                  setPage(1);
                }}
                className="accent-[var(--ink)]"
              />
              <span>Limited qualified alternatives only</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-medium text-[var(--ink)]">
              <input
                type="checkbox"
                checked={includeScenario}
                onChange={(e) => {
                  setLoading(true);
                  setIncludeScenario(e.target.checked);
                  setPage(1);
                }}
                className="accent-[var(--ink)]"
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
              className="nb-button inline-flex h-9 items-center gap-1.5 !bg-[var(--surface)] px-3.5 text-xs hover:!bg-[var(--accent)]"
            >
              <FilterX size={13} className="text-[var(--ink)]" aria-hidden="true" />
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

      {/* Formulation Ingredient Distinction Warning */}
      <div className="nb-panel-alt flex items-start gap-2.5 border-l-[6px] border-l-[var(--risk-high)] px-4 py-3 text-xs text-[var(--ink-soft)]">
        <Info size={15} className="mt-0.5 shrink-0 text-[var(--ink)]" aria-hidden="true" />
        <span>
          <strong className="text-[var(--ink)]">Formulation Ingredient Distinction:</strong> Active ingredients marked{" "}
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
              subtitle="Primary emerald/crimson bar = qualified alternatives; secondary bar = capable manufacturers"
              items={chartItems}
              unit=" firms"
              secondaryLabel="Capable Mfg"
              selectedId={selectedComponent?.component_id ?? null}
              onSelect={(item) => setSelectedComponentId(item.id)}
              variant="executive"
              icon={<BarChart3 size={16} aria-hidden="true" />}
            />
          ) : null}

          {/* Component Scarcity Matrix */}
          <section className="nb-panel flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] pb-3">
              <h3 className="font-display m-0 text-sm font-bold tracking-wider text-[var(--ink)] uppercase">
                Component Scarcity Matrix ({filteredItems.length})
              </h3>
              <span className="font-mono text-xs text-[var(--ink-soft)]">
                Limited alternatives:{" "}
                <strong className="border-b-2 border-[var(--risk-critical)] text-[var(--ink)]">
                  {summary.limited}
                </strong>{" "}
                · Formulation-only:{" "}
                <strong className="border-b-2 border-[var(--risk-high)] text-[var(--ink)]">
                  {summary.formulationOnly}
                </strong>
              </span>
            </div>

            <div className="nb-well overflow-x-auto">
              {pagedItems.length === 0 ? (
                <EmptyState
                  title="No matching components"
                  message="Adjust active filters or reset filters to view components for this industry."
                />
              ) : (
                <table className="w-full border-collapse text-left text-xs">
                  <caption className="sr-only">Component alternative scarcity explorer</caption>
                  <thead>
                    <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold uppercase tracking-wide text-[var(--ink)]">
                      <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                        Component
                      </th>
                      <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                        Industry
                      </th>
                      <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                        BOM Scope
                      </th>
                      <th scope="col" className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        Real Links (Disc / Cand)
                      </th>
                      <th scope="col" className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        Alternatives (Qual / Cond)
                      </th>
                      <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                        Scarcity Assessment
                      </th>
                      <th scope="col" className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        Details
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ink)]/20 bg-[var(--surface)]">
                    {pagedItems.map((r) => {
                      const active = selectedComponent?.component_id === r.component_id;
                      return (
                        <tr
                          key={r.component_id}
                          className={`transition-colors ${
                            active ? "bg-[var(--surface-alt)]" : "hover:bg-[var(--surface-alt)]"
                          }`}
                        >
                          <td className="px-3.5 py-2.5 align-middle">
                            <div className="max-w-[230px]">
                              <div className="truncate font-bold text-[var(--ink)]" title={r.component_name}>
                                {r.component_name}
                              </div>
                              <div className="truncate font-mono text-[11px] text-[var(--ink-muted)]">
                                {r.component_id} · {r.unit_of_measure ?? "Unit N/A"}
                              </div>
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 align-middle">
                            <IndustryBadge industry={r.industry} />
                          </td>
                          <td className="px-3.5 py-2.5 align-middle">
                            <div className="flex flex-wrap gap-1">
                              {r.is_formulation_ingredient_only || r.formulation_bom_count > 0 ? (
                                <StatusBadge label={`Formulation (${r.formulation_bom_count})`} variant="amber" />
                              ) : null}
                              {r.procurement_bom_count > 0 ? (
                                <StatusBadge label={`Procurement (${r.procurement_bom_count})`} variant="teal" />
                              ) : null}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 text-right align-middle font-mono font-bold tabular-nums text-[var(--ink)]">
                            <span className="border-b-2 border-[var(--risk-moderate)]">
                              {r.disclosed_or_verified_relationships_count}
                            </span>{" "}
                            <span className="text-[var(--ink-muted)]">/</span>{" "}
                            <span className="border-b-2 border-[var(--risk-high)]">
                              {r.candidate_relationships_count}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 text-right align-middle">
                            <div className="flex flex-col items-end gap-1">
                              <span className="font-mono font-bold tabular-nums text-[var(--ink)]">
                                <span className="border-b-2 border-[var(--risk-low)]">
                                  {r.eligible_qualified_alternatives_count}
                                </span>{" "}
                                <span className="text-[var(--ink-muted)]">/</span>{" "}
                                <span className="border-b-2 border-[var(--risk-high)]">
                                  {r.conditionally_eligible_alternatives_count}
                                </span>
                              </span>
                              {r.has_limited_qualified_alternatives ? (
                                <StatusBadge label="Limited Alternatives" variant="crimson" />
                              ) : null}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 align-middle">
                            <div className="flex max-w-[260px] flex-col gap-1 text-[11px] leading-relaxed text-[var(--ink-soft)]">
                              <span title={r.alternative_scarcity_reason}>{r.alternative_scarcity_reason}</span>
                              {includeScenario && r.scenario_shortage_observed ? (
                                <StatusBadge
                                  label={`SCENARIO_ONLY Unmet: ${formatNumber(r.scenario_max_unmet_demand, 0)} ${r.unit_of_measure ?? ""}`}
                                  variant="iris"
                                />
                              ) : null}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 text-right align-middle">
                            <button
                              type="button"
                              onClick={() => setSelectedComponentId(r.component_id)}
                              className={`nb-button inline-flex h-7 items-center gap-1 px-2.5 text-[11px] ${
                                active
                                  ? ""
                                  : "!bg-[var(--surface)] hover:!bg-[var(--accent)]"
                              }`}
                            >
                              <Eye size={12} aria-hidden="true" />
                              {active ? "Selected" : "Inspect"}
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
              pageSize={SCARCITY_PAGE_SIZE}
              totalItems={filteredItems.length}
              onPageChange={setPage}
              entityLabel="components"
              variant="executive"
            />
          </section>

          {/* Selected Component Supply Chain Breakdown */}
          {selectedComponent ? (
            <section
              aria-label="Selected component supply chain breakdown"
              className="nb-panel flex flex-col gap-4 p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-[var(--ink)] pb-3">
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
                  <h3 className="font-display mt-2 mb-0 text-base font-bold tracking-wide text-[var(--ink)]">
                    {selectedComponent.component_name}
                  </h3>
                  <p className="mt-1 mb-0 text-xs text-[var(--ink-soft)]">
                    {selectedComponent.alternative_scarcity_reason}
                  </p>
                </div>
                {includeScenario && selectedComponent.scenario_provenance_note ? (
                  <div className="nb-tile flex items-center gap-1.5 border-l-[6px] border-l-[var(--accent-2)] px-3 py-1.5 text-xs font-medium text-[var(--ink)]">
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
