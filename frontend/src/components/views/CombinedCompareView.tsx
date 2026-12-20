import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BarChart3, Eye, GitCompare, Layers, Plus, X } from "lucide-react";
import { sccsApi } from "../../api/client";
import {
  NB_CLASSIFICATION_COLORS,
  NB_RISK_COLORS,
} from "../../constants/theme";
import type {
  CombinedCompanyComparison,
  CombinedCompareResponse,
  ComparisonClassification,
} from "../../types/combined";
import { HorizontalBarChart, type BarDatum } from "../charts/HorizontalBarChart";
import { EmptyState, ErrorState, LoadingSkeleton, UnavailableState } from "../common/AsyncStates";
import { CombinedCompanyInspector } from "../common/CombinedCompanyInspector";
import {
  ComparisonClassificationBadge,
  EvidenceStatusBadge,
  IndustryBadge,
  MappingStatusBadge,
  MeasurementStatusBadge,
} from "../common/OperationalBadges";
import { ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { StatusBadge } from "../common/StatusBadge";
import { CLASSIFICATION_LABELS } from "../common/badgeLabels";

interface CombinedCompareViewProps {
  initialCompanyIds?: string[];
  onInspectStructural: (companyId: string) => void;
}

const COMPARE_PRESETS: Array<{ label: string; ids: string[]; description: string }> = [
  {
    label: "NVIDIA · TSMC · Micron",
    ids: ["nvda", "tsm", "mu"],
    description: "Electronics GPU, wafer foundry & HBM disclosures",
  },
  {
    label: "NVIDIA · AMD · Intel",
    ids: ["nvda", "amd", "intc"],
    description: "Matched semiconductor leaders & candidate overlap",
  },
  {
    label: "BorgWarner · GM · Ford",
    ids: ["bwa", "gm", "f"],
    description: "Automotive inverter supplier & OEM buyers",
  },
  {
    label: "Eli Lilly · West Pharma · Thermo Fisher",
    ids: ["lly", "wst", "tmo"],
    description: "Pharmaceutical containment & drug sponsor links",
  },
];

const BAR_COLOR_MAP: Partial<Record<ComparisonClassification, string>> =
  NB_CLASSIFICATION_COLORS;

function formatNumber(val: number | null | undefined, digits = 2): string {
  if (val === null || val === undefined) return "—";
  return Number.isInteger(val) ? val.toLocaleString() : val.toFixed(digits);
}

export function CombinedCompareView({
  initialCompanyIds,
  onInspectStructural,
}: CombinedCompareViewProps) {
  const [directory, setDirectory] = useState<CombinedCompanyComparison[]>([]);
  const [dirLoading, setDirLoading] = useState(true);
  const [dirError, setDirError] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    initialCompanyIds && initialCompanyIds.length > 0 ? initialCompanyIds : ["nvda", "tsm", "mu"]
  );
  const [pickerValue, setPickerValue] = useState("");
  const [manualIdInput, setManualIdInput] = useState("");
  const [includeScenario, setIncludeScenario] = useState(false);

  const [comparing, setComparing] = useState(false);
  const inFlightRef = useRef(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [result, setResult] = useState<CombinedCompareResponse | null>(null);
  const [selectedInspectId, setSelectedInspectId] = useState<string | null>(null);

  const runComparison = useCallback(
    (ids: string[], scenFlag: boolean, signal?: AbortSignal) => {
      if (ids.length === 0) {
        setValidationError("Select at least 1 company ID before running comparison.");
        return;
      }
      if (ids.length > 25) {
        setValidationError("POST /api/v1/combined/compare allows at most 25 company IDs.");
        return;
      }
      if (inFlightRef.current) return;

      inFlightRef.current = true;
      setComparing(true);
      setValidationError(null);
      setCompareError(null);

      void sccsApi
        .compareCombinedCompanies({ company_ids: ids, include_scenario: scenFlag }, signal)
        .then((res) => {
          if (res.data) {
            setResult(res.data);
          }
        })
        .catch((err: unknown) => {
          if ((err as { name?: string })?.name === "AbortError") return;
          setCompareError((err as Error)?.message ?? "Combined company comparison failed.");
        })
        .finally(() => {
          inFlightRef.current = false;
          setComparing(false);
        });
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    sccsApi
      .getCombinedExposure({ include_scenario: false, limit: 300, offset: 0 }, controller.signal)
      .then((res) => {
        if (res.data) {
          setDirectory(res.data.items);
          setDirError(null);
        }
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setDirError((err as Error)?.message ?? "Failed to load company directory.");
      })
      .finally(() => setDirLoading(false));

    return () => controller.abort();
  }, []);

  // Run initial comparison cleanly once on mount when defaults exist
  useEffect(() => {
    const controller = new AbortController();
    if (selectedIds.length > 0) {
      inFlightRef.current = false;
      void sccsApi
        .compareCombinedCompanies(
          { company_ids: selectedIds, include_scenario: includeScenario },
          controller.signal
        )
        .then((res) => {
          if (res.data) {
            setResult(res.data);
            setCompareError(null);
          }
        })
        .catch((err: unknown) => {
          if ((err as { name?: string })?.name === "AbortError") return;
          setCompareError((err as Error)?.message ?? "Initial comparison request failed.");
        })
        .finally(() => {
          setComparing(false);
        });
    }
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addCompanyId = (rawId: string) => {
    const id = rawId.trim().toLowerCase();
    if (!id) return;
    if (selectedIds.includes(id)) {
      setValidationError(`'${id}' is already in the comparison set.`);
      return;
    }
    if (selectedIds.length >= 25) {
      setValidationError("Maximum 25 companies allowed per comparison request.");
      return;
    }
    setValidationError(null);
    setSelectedIds((prev) => [...prev, id]);
  };

  const removeCompanyId = (id: string) => {
    setValidationError(null);
    setSelectedIds((prev) => prev.filter((item) => item !== id));
  };

  const sortedDirectory = useMemo(() => {
    return [...directory].sort((a, b) => a.display_name.localeCompare(b.display_name));
  }, [directory]);

  const entityLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of directory) {
      map.set(item.canonical_entity_id.toLowerCase(), item.display_name);
    }
    return map;
  }, [directory]);

  const classificationBars: BarDatum[] = useMemo(() => {
    if (!result) return [];
    return Object.entries(result.classification_breakdown).map(([cls, count]) => ({
      id: cls,
      label: CLASSIFICATION_LABELS[cls as keyof typeof CLASSIFICATION_LABELS] ?? cls,
      value: count,
      color: BAR_COLOR_MAP[cls as ComparisonClassification] ?? NB_RISK_COLORS.moderate,
    }));
  }, [result]);

  return (
    <div className="flex flex-col gap-5 text-[var(--ink)]">
      {/* Multi-Company Selection Builder */}
      <section className="nb-panel flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[var(--ink)] pb-3">
          <div>
            <h2 className="font-display m-0 mb-1 text-base font-bold tracking-wider text-[var(--ink)] uppercase">
              Multi-Company Comparison Builder ({selectedIds.length} / 25 selected)
            </h2>
            <p className="m-0 max-w-3xl text-xs leading-relaxed text-[var(--ink-soft)]">
              Compare structural centrality and operational component dependencies side-by-side without blended scores.
            </p>
          </div>
        </div>

        {/* Preset diagnostic bundles */}
        <div className="flex flex-wrap gap-2">
          {COMPARE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setSelectedIds(preset.ids);
                setValidationError(null);
                runComparison(preset.ids, includeScenario);
              }}
              title={preset.description}
              className="nb-button inline-flex items-center gap-1.5 !bg-[var(--surface)] px-3 py-1.5 text-xs hover:!bg-[var(--accent)]"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Directory Dropdown + Direct ID Input */}
        <div className="grid gap-3 md:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="cmp-directory" className="text-[11px] font-semibold text-[var(--ink-soft)]">
              Add Company from Reconciled Directory ({sortedDirectory.length})
            </label>
            <div className="flex gap-2">
              <select
                id="cmp-directory"
                disabled={dirLoading}
                value={pickerValue}
                onChange={(e) => {
                  const val = e.target.value;
                  setPickerValue("");
                  if (val) addCompanyId(val);
                }}
                className="nb-input h-9 min-w-0 flex-1 px-3 text-xs text-[var(--ink)]"
              >
                <option value="">
                  {dirLoading ? "Loading entities..." : "Select company to add..."}
                </option>
                {sortedDirectory.map((co) => (
                  <option key={co.canonical_entity_id} value={co.canonical_entity_id}>
                    {co.display_name} ({co.canonical_entity_id}) — {co.entity_mapping.mapping_status}
                  </option>
                ))}
              </select>
            </div>
            {dirError ? (
              <span className="text-[11px] font-semibold text-[var(--ink)]">Directory warning: {dirError}</span>
            ) : null}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              addCompanyId(manualIdInput);
              setManualIdInput("");
            }}
            className="flex min-w-0 flex-col gap-1"
          >
            <label htmlFor="cmp-manual-id" className="text-[11px] font-semibold text-[var(--ink-soft)]">
              Or Add Exact Company ID Directly
            </label>
            <div className="flex gap-2">
              <input
                id="cmp-manual-id"
                type="text"
                value={manualIdInput}
                onChange={(e) => setManualIdInput(e.target.value)}
                placeholder="e.g. nvda, amzn, wst, bg..."
                className="nb-input h-9 min-w-0 flex-1 px-3 font-mono text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
              />
              <button
                type="submit"
                className="nb-button inline-flex h-9 shrink-0 items-center gap-1 !bg-[var(--surface)] px-3.5 text-xs hover:!bg-[var(--accent)]"
              >
                <Plus size={13} className="text-[var(--ink)]" aria-hidden="true" />
                Add
              </button>
            </div>
          </form>
        </div>

        {/* Selected Chips */}
        <div className="nb-well flex flex-wrap items-center gap-2 px-3.5 py-2.5">
          {selectedIds.length === 0 ? (
            <span className="text-xs text-[var(--ink-muted)]">
              No companies selected. Pick at least one company above.
            </span>
          ) : (
            selectedIds.map((id) => (
              <span
                key={id}
                className="inline-flex items-center gap-1.5 rounded-[4px] border-2 border-[var(--ink)] bg-[var(--accent)] px-2.5 py-1 text-xs font-bold text-[var(--ink)]"
              >
                <span>{entityLabelById.get(id) ?? id.toUpperCase()}</span>
                <span className="font-mono text-[10px] text-[var(--ink-soft)]">({id})</span>
                <button
                  type="button"
                  onClick={() => removeCompanyId(id)}
                  aria-label={`Remove ${id} from comparison`}
                  className="ml-0.5 rounded-[2px] p-0.5 text-[var(--ink)] hover:bg-[var(--surface)]"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            ))
          )}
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
              onChange={(e) => setIncludeScenario(e.target.checked)}
              className="accent-[var(--ink)]"
            />
            <span>Include segregated SCENARIO_ONLY outcomes in comparison</span>
          </label>

          <button
            type="button"
            disabled={comparing || selectedIds.length === 0}
            onClick={() => runComparison(selectedIds, includeScenario)}
            className="nb-button inline-flex h-9 items-center gap-2 px-4 text-xs disabled:cursor-not-allowed disabled:opacity-55"
          >
            <GitCompare size={14} aria-hidden="true" />
            {comparing ? "Running Comparison..." : "Compare Selected Companies"}
          </button>
        </div>

        {includeScenario ? (
          <ScenarioWarningBanner
            compact
            title="Segregated SCENARIO_ONLY Active"
            message="Hypothetical scenario outcomes are included solely under `scenario_outcomes` and never mixed with real operational evidence or structural metrics."
          />
        ) : null}

        {validationError ? (
          <div
            role="alert"
            className="nb-panel-alt border-l-[6px] border-l-[var(--risk-high)] px-3.5 py-2.5 text-xs font-semibold text-[var(--ink)]"
          >
            {validationError}
          </div>
        ) : null}

        {compareError ? (
          <ErrorState
            title="Company comparison failed"
            message={compareError}
            onRetry={() => runComparison(selectedIds, includeScenario)}
          />
        ) : null}
      </section>

      {/* Results Display */}
      {comparing && !result ? (
        <LoadingSkeleton rows={4} label="Running multi-company combined comparison..." />
      ) : !result ? (
        <EmptyState
          title="No comparison executed yet"
          message="Select up to 25 companies above and click Compare Selected Companies to compare structural and operational positions side by side."
        />
      ) : (
        <div className="flex flex-col gap-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <HorizontalBarChart
              title="Selected Set Classification Breakdown"
              subtitle="Entity counts across independent comparison categories"
              items={classificationBars}
              unit=" entities"
              variant="executive"
              className="h-full"
              icon={<BarChart3 size={16} aria-hidden="true" />}
            />

            <section className="nb-panel flex flex-col gap-3.5 p-5">
              <div className="flex items-center gap-2 border-b-2 border-[var(--ink)] pb-3">
                <Layers
                  size={16}
                  className="shrink-0 text-[var(--ink)]"
                  aria-hidden="true"
                />
                <h3 className="font-display m-0 text-sm font-bold tracking-wider text-[var(--ink)] uppercase">
                  Inter-Company Links &amp; Shared Components
                </h3>
              </div>

              <div className="nb-tile p-3.5 text-xs">
                <div className="mb-2 font-bold text-[var(--ink)]">
                  Shared Operational Components ({result.shared_operational_components.length})
                </div>
                {result.shared_operational_components.length === 0 ? (
                  <p className="m-0 text-[var(--ink-muted)]">None shared across the selected entities.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {result.shared_operational_components.map((cid) => (
                      <span
                        key={cid}
                        className="rounded-[4px] border-2 border-[var(--ink)] bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--ink)]"
                      >
                        {cid}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="nb-tile p-3.5 text-xs">
                  <div className="mb-2 font-bold text-[var(--ink)]">
                    Structural Edges ({result.direct_structural_edges_between_selected.length})
                  </div>
                  {result.direct_structural_edges_between_selected.length === 0 ? (
                    <p className="m-0 text-[var(--ink-muted)]">No direct structural links in set.</p>
                  ) : (
                    <ul className="m-0 list-none space-y-1.5 p-0 font-mono text-[11px] font-bold text-[var(--ink)]">
                      {result.direct_structural_edges_between_selected.map((e, i) => (
                        <li key={i} className="flex items-center gap-1.5">
                          <span>{e.source_company_id}</span>
                          <ArrowRight size={11} className="text-[var(--ink)]" aria-hidden="true" />
                          <span>{e.target_company_id}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="nb-tile p-3.5 text-xs">
                  <div className="mb-2 font-bold text-[var(--ink)]">
                    Operational Links ({result.direct_operational_relationships_between_selected.length})
                  </div>
                  {result.direct_operational_relationships_between_selected.length === 0 ? (
                    <p className="m-0 text-[var(--ink-muted)]">No direct operational links in set.</p>
                  ) : (
                    <ul className="m-0 list-none space-y-2 p-0 text-[11px]">
                      {result.direct_operational_relationships_between_selected.map((rel, i) => (
                        <li key={i} className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-mono font-bold text-[var(--ink)]">
                            {rel.supplier_id} → {rel.customer_id}
                          </span>
                          <EvidenceStatusBadge status={rel.evidence_status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* Side-by-Side Comparison Matrix */}
          <section className="nb-panel flex flex-col gap-3 p-5">
            <div className="border-b-2 border-[var(--ink)] pb-3">
              <h3 className="font-display m-0 text-sm font-bold tracking-wider text-[var(--ink)] uppercase">
                Side-by-Side Structural &amp; Operational Comparison ({result.compared_entities.length})
              </h3>
              <p className="mt-1 mb-0 text-xs text-[var(--ink-soft)]">
                Preserves structural centrality, operational disclosures, and measurement boundaries separately.
              </p>
            </div>

            <div className="nb-well overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <caption className="sr-only">Multi-company combined comparison matrix</caption>
                <thead>
                  <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold uppercase tracking-wide text-[var(--ink)]">
                    <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                      Entity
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
                    <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                      {includeScenario ? "Scenario Outcome" : "Real Impact Limits"}
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      Dossier
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ink)]/20 bg-[var(--surface)]">
                  {result.compared_entities.map((r) => {
                    const isInspecting = selectedInspectId === r.canonical_entity_id;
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
                            </span>
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 align-middle">
                          <div className="flex flex-col items-start gap-1">
                            <MappingStatusBadge status={r.entity_mapping.mapping_status} />
                            <ComparisonClassificationBadge
                              classification={r.comparison_classification}
                            />
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 align-middle">
                          {r.structural_exposure ? (
                            <div className="flex flex-col gap-0.5 font-mono text-xs tabular-nums text-[var(--ink)]">
                              <span>
                                Crit:{" "}
                                <strong className="font-bold text-[var(--ink)]">
                                  {formatNumber(r.structural_exposure.structural_criticality_score)}
                                </strong>{" "}
                                ({r.structural_exposure.criticality_category})
                              </span>
                              <span className="text-[11px] text-[var(--ink-soft)]">
                                Vuln: {formatNumber(r.structural_exposure.structural_vulnerability_score)}{" "}
                                · Out: {r.structural_exposure.out_degree} · In:{" "}
                                {r.structural_exposure.in_degree}
                              </span>
                              <span className="text-[11px] font-semibold text-[var(--ink)]">
                                Resilience:{" "}
                                {r.structural_exposure.disruption_impact_summary
                                  .structural_resilience_percentage !== null
                                  ? `${r.structural_exposure.disruption_impact_summary.structural_resilience_percentage.toFixed(1)}%`
                                  : "—"}
                              </span>
                            </div>
                          ) : (
                            <UnavailableState label="Not in Graph" />
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 align-middle">
                          {r.operational_exposure ? (
                            <div className="flex flex-col gap-1 text-xs">
                              <span className="font-mono font-semibold text-[var(--ink)] tabular-nums">
                                {r.operational_exposure.disclosed_or_verified_relationships_count}{" "}
                                disc · {r.operational_exposure.candidate_relationships_count} cand ·{" "}
                                {r.operational_exposure.manufacturing_facility_count} mfg
                              </span>
                              <div className="flex flex-wrap gap-1">
                                <MeasurementStatusBadge
                                  status={r.operational_exposure.physical_inventory_availability}
                                />
                                {r.operational_exposure.financial_usd_inventory_records_excluded > 0 ? (
                                  <StatusBadge
                                    label={`${r.operational_exposure.financial_usd_inventory_records_excluded} USD excl.`}
                                    variant="amber"
                                    showIcon={false}
                                  />
                                ) : null}
                              </div>
                            </div>
                          ) : (
                            <UnavailableState label="Outside Pilot" />
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 align-middle">
                          {includeScenario && r.operational_exposure?.scenario_outcomes ? (
                            <div className="flex flex-col gap-1">
                              <StatusBadge
                                label={r.operational_exposure.scenario_outcomes.provenance_label}
                                variant="iris"
                              />
                              <span className="font-mono text-[11px] font-semibold text-[var(--ink)] tabular-nums">
                                {r.operational_exposure.scenario_outcomes.scenarios_evaluated} run(s) ·
                                Max unmet:{" "}
                                {r.operational_exposure.scenario_outcomes.max_scenario_unmet_demand !==
                                null
                                  ? formatNumber(
                                      r.operational_exposure.scenario_outcomes.max_scenario_unmet_demand,
                                      0
                                    )
                                  : "0"}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] leading-relaxed text-[var(--ink-soft)]">
                              {r.limitations[0] ?? "Independent engine views preserved."}
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right align-middle">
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
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {result.comparison_notes.length > 0 ? (
              <ul className="m-0 list-disc space-y-1 pl-4 text-xs text-[var(--ink-soft)]">
                {result.comparison_notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            ) : null}
          </section>

          {selectedInspectId ? (
            <CombinedCompanyInspector
              companyId={selectedInspectId}
              includeScenario={includeScenario}
              onClose={() => setSelectedInspectId(null)}
              onSwitchCompany={(id) => setSelectedInspectId(id)}
              onInspectStructural={onInspectStructural}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}
