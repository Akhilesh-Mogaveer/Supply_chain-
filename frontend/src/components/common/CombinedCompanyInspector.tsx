import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ExternalLink,
  FileSearch,
  FlaskConical,
  GitBranch,
  Layers,
  ShieldAlert,
  Target,
  X,
} from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  CombinedCompanyComparison,
  OperationalAlternativeSummary,
  OperationalDependencyItem,
  OperationalScenarioOutcomeDetail,
  OperationalSourceRecord,
  StructuralSourceRecord,
} from "../../types/combined";
import { ErrorState, LoadingSkeleton, UnavailableState } from "./AsyncStates";
import { DataTable, type DataTableColumn } from "./DataTable";
import { MetricReadout } from "./KpiCard";
import {
  ComparisonClassificationBadge,
  EvidenceStatusBadge,
  IndustryBadge,
  MappingStatusBadge,
  MeasurementStatusBadge,
  OperationalExposureBadge,
  StructuralExposureBadge,
} from "./OperationalBadges";
import { ScenarioWarningBanner } from "./ScenarioWarningBanner";
import { StatusBadge } from "./StatusBadge";

interface CombinedCompanyInspectorProps {
  companyId: string;
  includeScenario: boolean;
  onClose?: () => void;
  onSwitchCompany?: (companyId: string) => void;
  onInspectStructural?: (companyId: string) => void;
}

function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return null;
}

function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined) return "Unknown / Unavailable";
  return Number.isInteger(value) ? value.toLocaleString() : value.toFixed(digits);
}

export function CombinedCompanyInspector({
  companyId,
  includeScenario,
  onClose,
  onSwitchCompany,
  onInspectStructural,
}: CombinedCompanyInspectorProps) {
  const [data, setData] = useState<CombinedCompanyComparison | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lookupInput, setLookupInput] = useState("");

  const fetchCompany = useCallback(
    (id: string, scenFlag: boolean, signal?: AbortSignal) => {
      return sccsApi
        .getCombinedCompany(id, { include_scenario: scenFlag }, signal)
        .then((res) => {
          if (res.data) {
            setData(res.data);
            setError(null);
          }
        })
        .catch((err: unknown) => {
          if ((err as { name?: string })?.name === "AbortError") return;
          setData(null);
          setError((err as Error)?.message ?? `Failed to load combined profile for '${id}'.`);
        })
        .finally(() => setLoading(false));
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchCompany(companyId, includeScenario, controller.signal);
    return () => controller.abort();
  }, [companyId, includeScenario, fetchCompany]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    void fetchCompany(companyId, includeScenario);
  };

  const handleQuickLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupInput.trim();
    if (!cleaned || !onSwitchCompany) return;
    setLoading(true);
    setError(null);
    onSwitchCompany(cleaned);
    setLookupInput("");
  };

  if (loading && (!data || data.canonical_entity_id !== companyId)) {
    return (
      <LoadingSkeleton
        rows={5}
        label={`Fetching combined intelligence profile for '${companyId}'...`}
      />
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-[#8B9BB4]">Company ID: {companyId}</span>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close combined company inspector"
              className="grid h-8 w-8 place-items-center rounded-lg border border-seam bg-basalt text-slate-300 hover:border-seam-strong"
            >
              <X size={15} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <ErrorState title="Combined company lookup failed" message={error} onRetry={handleRetry} />
      </div>
    );
  }

  if (!data) return null;

  const { entity_mapping: map, structural_exposure: strExp, operational_exposure: opExp } = data;

  const questionPills: Array<{ id: string; active: boolean; label: string }> = [
    {
      id: "Q1",
      active: data.question_flags.is_structurally_central_with_disclosed_deps,
      label: "Central w/ Disclosed Deps",
    },
    {
      id: "Q2",
      active: data.question_flags.is_high_structural_insufficient_operational,
      label: "High Structural / Limited Op Data",
    },
    {
      id: "Q3",
      active: data.question_flags.has_operational_deps_low_structural_centrality,
      label: "Active Op / Low Structural",
    },
    {
      id: "Q4",
      active: data.question_flags.has_limited_qualified_alternatives,
      label: "Limited Qualified Alternatives",
    },
    {
      id: "Q5",
      active: data.question_flags.is_structural_chokepoint_with_scenario_shortage,
      label: "Chokepoint w/ Scenario Shortage",
    },
    {
      id: "Q6",
      active: data.question_flags.has_insufficient_operational_impact_data,
      label: "Insufficient Impact Data",
    },
  ];

  const dependencyColumns: DataTableColumn<OperationalDependencyItem>[] = [
    {
      key: "dir",
      header: "Direction",
      render: (r) => (
        <span className="inline-flex items-center gap-1 text-xs text-slate-200">
          {r.direction === "upstream_supplier" ? (
            <>
              <ArrowUpRight size={13} className="text-teal-300" aria-hidden="true" />
              Upstream Supplier
            </>
          ) : (
            <>
              <ArrowDownRight size={13} className="text-amber-300" aria-hidden="true" />
              Downstream Buyer
            </>
          )}
        </span>
      ),
    },
    {
      key: "counterparty",
      header: "Counterparty",
      render: (r) => (
        <div className="flex flex-col gap-0.5">
          {onSwitchCompany ? (
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                onSwitchCompany(r.counterparty_id);
              }}
              className="text-left font-medium text-slate-100 underline decoration-white/20 underline-offset-4 hover:text-teal-300"
            >
              {r.counterparty_name}
            </button>
          ) : (
            <span className="font-medium text-slate-100">{r.counterparty_name}</span>
          )}
          <span className="font-mono text-[11px] text-[#7C8CA4]">{r.counterparty_id}</span>
        </div>
      ),
    },
    {
      key: "component",
      header: "Component & Relation",
      render: (r) => (
        <div>
          <div className="text-slate-200">{r.component_name ?? "Unmapped SKU (Structural Candidate)"}</div>
          <div className="font-mono text-[11px] text-[#7C8CA4]">{r.relationship_type}</div>
        </div>
      ),
    },
    {
      key: "evidence",
      header: "Evidence",
      render: (r) => <EvidenceStatusBadge status={r.evidence_status} />,
    },
    {
      key: "provenance",
      header: "Source / Filing",
      render: (r) => {
        const href = safeExternalUrl(r.evidence_url);
        return (
          <div className="flex max-w-[240px] flex-col gap-0.5 text-[11px] text-[#8B9BB4]">
            <span className="truncate" title={r.provenance_note ?? undefined}>
              {r.provenance_note ?? r.source_id}
            </span>
            {href ? (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-teal-300 hover:underline"
              >
                Source filing {r.evidence_date ? `(${r.evidence_date})` : ""}
                <ExternalLink size={11} aria-hidden="true" />
              </a>
            ) : null}
          </div>
        );
      },
    },
  ];

  const altSummaryColumns: DataTableColumn<OperationalAlternativeSummary>[] = [
    {
      key: "component",
      header: "Component",
      render: (r) => (
        <div>
          <div className="font-medium text-slate-100">{r.component_name}</div>
          <div className="font-mono text-[11px] text-[#7C8CA4]">{r.component_id}</div>
        </div>
      ),
    },
    {
      key: "disrupted",
      header: "Against Disrupted Supplier",
      render: (r) => <span className="font-mono text-xs text-slate-200">{r.disrupted_supplier_id}</span>,
    },
    {
      key: "qualified",
      header: "Qualified / Cond / Inelig",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">
          <span className="text-emerald-300">{r.eligible_qualified_count}</span> /{" "}
          <span className="text-amber-300">{r.conditionally_eligible_count}</span> /{" "}
          <span className="text-[#8B9BB4]">{r.ineligible_or_unknown_count}</span>
        </span>
      ),
    },
    {
      key: "scarcity",
      header: "Alternative Availability",
      render: (r) =>
        r.limited_qualified_alternatives ? (
          <StatusBadge label="Limited Qualified Alternatives" variant="crimson" />
        ) : (
          <StatusBadge label="Qualified Candidate Present" variant="emerald" />
        ),
    },
  ];

  const scenarioOutcomeColumns: DataTableColumn<OperationalScenarioOutcomeDetail>[] = [
    {
      key: "role",
      header: "Scenario Role",
      render: (r) => (
        <div className="flex flex-col gap-0.5">
          <StatusBadge label={r.provenance_label} variant="iris" />
          <span className="text-[11px] text-[#8B9BB4]">{r.role_in_scenario.replaceAll("_", " ")}</span>
        </div>
      ),
    },
    {
      key: "pair",
      header: "Supplier -> Buyer / Component",
      render: (r) => (
        <div>
          <div className="font-mono text-xs text-slate-100">
            {r.disrupted_supplier_id} → {r.buyer_company_id}
          </div>
          <div className="font-mono text-[11px] text-[#7C8CA4]">{r.component_id} ({r.period})</div>
        </div>
      ),
    },
    {
      key: "demand",
      header: "Demand",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums text-indigo-200">
          {r.demand_quantity !== null ? `${formatNumber(r.demand_quantity, 0)} ${r.unit ?? ""}` : "Unknown"}
        </span>
      ),
    },
    {
      key: "inv",
      header: "Inv / Alt Applied",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums text-teal-300">
          {r.applied_inventory_quantity !== null ? formatNumber(r.applied_inventory_quantity, 0) : "—"} /{" "}
          {r.alternative_allocated_quantity !== null ? formatNumber(r.alternative_allocated_quantity, 0) : "—"}
        </span>
      ),
    },
    {
      key: "unmet",
      header: "Residual Unmet",
      align: "right",
      render: (r) => (
        <span
          className={`font-mono font-medium tabular-nums ${
            (r.residual_unmet_demand ?? 0) > 0 ? "text-rose-400" : "text-emerald-400"
          }`}
        >
          {r.residual_unmet_demand !== null
            ? `${formatNumber(r.residual_unmet_demand, 0)} ${r.unit ?? ""}${
                r.unmet_demand_pct !== null ? ` (${r.unmet_demand_pct.toFixed(1)}%)` : ""
              }`
            : "Unknown"}
        </span>
      ),
    },
  ];

  const structSourceCols: DataTableColumn<StructuralSourceRecord>[] = [
    {
      key: "dataset",
      header: "Structural Dataset",
      render: (r) => <span className="font-mono text-xs text-slate-100">{r.dataset}</span>,
    },
    {
      key: "id",
      header: "Record ID",
      render: (r) => <span className="font-mono text-xs text-teal-300">{r.record_id ?? "—"}</span>,
    },
    {
      key: "metric",
      header: "Metric Scope",
      render: (r) => <span className="text-xs text-[#8B9BB4]">{r.metric_source}</span>,
    },
  ];

  const opSourceCols: DataTableColumn<OperationalSourceRecord>[] = [
    {
      key: "table",
      header: "Operational Table",
      render: (r) => <span className="font-mono text-xs text-slate-100">{r.table}</span>,
    },
    {
      key: "id",
      header: "Record ID",
      render: (r) => <span className="font-mono text-xs text-teal-300">{r.record_id}</span>,
    },
    {
      key: "status",
      header: "Evidence & Measurement",
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          <EvidenceStatusBadge status={r.evidence_status} />
          {r.measurement_status ? <MeasurementStatusBadge status={r.measurement_status} /> : null}
        </div>
      ),
    },
    {
      key: "note",
      header: "Provenance Note",
      render: (r) => <span className="text-xs text-[#8B9BB4]">{r.provenance_note ?? r.source_id ?? "—"}</span>,
    },
  ];

  return (
    <section
      aria-label={`Combined Company Inspector: ${data.display_name}`}
      className="flex flex-col gap-5 rounded-xl border border-seam-strong bg-carbon p-5"
    >
      {/* Inspector Header & Identity Badges */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-seam pb-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={`Canonical: ${data.canonical_entity_id}`} variant="teal" />
            <MappingStatusBadge status={map.mapping_status} />
            <ComparisonClassificationBadge classification={data.comparison_classification} />
            {map.operational_industry ? <IndustryBadge industry={map.operational_industry} /> : null}
          </div>
          <h3 className="mt-2 mb-1 font-display text-base font-medium text-slate-100 sm:text-lg">
            {data.display_name}
          </h3>
          <p className="m-0 max-w-3xl text-xs leading-relaxed text-[#8B9BB4]">
            {data.classification_rationale}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSwitchCompany ? (
            <form onSubmit={handleQuickLookup} className="flex items-center gap-1.5">
              <label htmlFor="comb-inspector-lookup" className="sr-only">
                Inspect company ID
              </label>
              <input
                id="comb-inspector-lookup"
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Inspect ID (e.g. nvda, mu)..."
                className="h-8 w-44 rounded-lg border border-seam-strong bg-basalt px-2.5 font-mono text-xs text-slate-100 placeholder:text-[#64748B] focus:border-teal-400 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-8 items-center rounded-lg border border-seam-strong bg-basalt px-2.5 text-xs font-medium text-slate-200 hover:border-teal-400/50 hover:text-teal-200"
              >
                Load ID
              </button>
            </form>
          ) : null}

          {onInspectStructural && map.structural_company_id ? (
            <button
              type="button"
              onClick={() => onInspectStructural(map.structural_company_id!)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-seam-strong bg-basalt px-3 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/40 hover:text-teal-200"
            >
              <Target size={13} aria-hidden="true" />
              Structural Inspector ({map.structural_company_id})
            </button>
          ) : null}

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close combined company inspector"
              className="grid h-8 w-8 place-items-center rounded-lg border border-seam bg-basalt text-[#A8B5C8] transition-colors hover:border-seam-strong hover:text-slate-100"
            >
              <X size={15} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Entity Mapping Reconciliation Metadata */}
      <div className="rounded-xl border border-seam bg-basalt p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch size={15} className="text-teal-300" aria-hidden="true" />
            <h4 className="m-0 font-display text-xs font-medium uppercase tracking-wider text-slate-200">
              Identity Reconciliation &amp; Provenance
            </h4>
          </div>
          <span className="font-mono text-[11px] text-[#8B9BB4]">
            Confidence: {map.mapping_confidence} · Method: {map.mapping_method}
          </span>
        </div>

        <dl className="mt-3 mb-0 grid gap-3 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-[11px] text-[#7C8CA4]">Structural Graph ID</dt>
            <dd className="m-0 mt-0.5 font-mono text-slate-100">
              {map.structural_company_id ?? "Absent in 250-node graph"}
              {map.structural_name ? ` (${map.structural_name})` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-[#7C8CA4]">Operational Pilot ID</dt>
            <dd className="m-0 mt-0.5 font-mono text-slate-100">
              {map.operational_company_id ?? "Outside 30-company pilot"}
              {map.operational_name ? ` (${map.operational_name})` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-[#7C8CA4]">Country / Domain</dt>
            <dd className="m-0 mt-0.5 text-slate-100">
              {map.country ?? "Unknown"} · {map.structural_sector ?? map.operational_industry ?? "Unclassified"}
            </dd>
          </div>
        </dl>
        <p className="mt-2.5 mb-0 text-xs leading-relaxed text-[#A8B5C8]">
          <strong className="text-slate-200">Reconciliation evidence: </strong>
          {map.evidence}
        </p>
        {map.ambiguity_reason ? (
          <div className="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            <strong>Ambiguity detected: </strong>
            {map.ambiguity_reason}
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-seam pt-2.5">
          {questionPills.map((q) => (
            <StatusBadge
              key={q.id}
              label={`${q.id}: ${q.label}`}
              variant={q.active ? "teal" : "neutral"}
              showIcon={q.active}
            />
          ))}
        </div>
      </div>

      {/* Strict Two-Column Structural vs Operational Separation */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Left: Preserved Structural Exposure */}
        <div className="flex flex-col gap-3 rounded-xl border border-seam bg-basalt p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers size={15} className="text-teal-300" aria-hidden="true" />
              <h4 className="m-0 font-display text-sm font-medium text-slate-100">
                Structural Exposure (250-Node Graph)
              </h4>
            </div>
            <StructuralExposureBadge
              present={strExp !== null}
              category={strExp?.criticality_category}
            />
          </div>

          {!strExp ? (
            <div className="rounded-lg border border-seam bg-carbon px-4 py-5 text-xs text-[#8B9BB4]">
              <UnavailableState label="Not in Structural Graph" />
              <p className="mt-2 mb-0 leading-relaxed">
                This company is part of the operational pilot and is not represented in the 250-company
                structural topology graph. Structural centrality metrics are unavailable.
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <MetricReadout
                  label="Supplier Criticality"
                  value={formatNumber(strExp.structural_criticality_score)}
                  tone={strExp.criticality_category === "Critical" ? "crimson" : "teal"}
                  hint={`Rank #${strExp.criticality_rank ?? "—"} · ${strExp.criticality_category ?? "Unranked"}`}
                />
                <MetricReadout
                  label="Structural Vulnerability"
                  value={formatNumber(strExp.structural_vulnerability_score)}
                  tone={strExp.vulnerability_category === "Critical" ? "amber" : "default"}
                  hint={`Rank #${strExp.vulnerability_rank ?? "—"} · ${strExp.vulnerability_category ?? "Unranked"}`}
                />
              </div>

              <dl className="m-0 grid grid-cols-2 gap-2.5 rounded-lg border border-seam bg-carbon px-3.5 py-3 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-[11px] text-[#7C8CA4]">In / Out Degree</dt>
                  <dd className="m-0 mt-0.5 font-mono text-slate-100 tabular-nums">
                    {strExp.in_degree} / {strExp.out_degree}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#7C8CA4]">Downstream Reach</dt>
                  <dd className="m-0 mt-0.5 font-mono text-slate-100 tabular-nums">
                    {strExp.downstream_reachable_count ?? "—"} (
                    {strExp.downstream_reachability_pct !== null
                      ? `${strExp.downstream_reachability_pct.toFixed(1)}%`
                      : "—"}
                    )
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#7C8CA4]">Max Cascade Depth</dt>
                  <dd className="m-0 mt-0.5 font-mono text-slate-100 tabular-nums">
                    {strExp.disruption_impact_summary.max_cascade_depth ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#7C8CA4]">Structural Resilience</dt>
                  <dd className="m-0 mt-0.5 font-mono text-emerald-300 tabular-nums">
                    {strExp.disruption_impact_summary.structural_resilience_percentage !== null
                      ? `${strExp.disruption_impact_summary.structural_resilience_percentage.toFixed(1)}%`
                      : "—"}
                  </dd>
                </div>
              </dl>

              <p className="m-0 text-[11px] text-[#8B9BB4]">
                Role: <strong className="text-slate-200">{strExp.structural_role ?? "Standard Node"}</strong> ·
                WCC Component <code className="font-mono text-slate-200">{strExp.component_id ?? "—"}</code> (
                {strExp.component_size ?? 0} nodes)
              </p>
            </>
          )}
        </div>

        {/* Right: Independent Operational Exposure */}
        <div className="flex flex-col gap-3 rounded-xl border border-seam bg-basalt p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert size={15} className="text-emerald-300" aria-hidden="true" />
              <h4 className="m-0 font-display text-sm font-medium text-slate-100">
                Operational Exposure (30-Company Pilot)
              </h4>
            </div>
            {opExp ? (
              <OperationalExposureBadge
                hasExposure={opExp.has_real_operational_exposure}
                tier={opExp.relationship_evidence_tier}
              />
            ) : (
              <UnavailableState label="Outside Operational Pilot" />
            )}
          </div>

          {!opExp ? (
            <div className="rounded-lg border border-seam bg-carbon px-4 py-5 text-xs text-[#8B9BB4]">
              <UnavailableState label="Outside 30-Company Pilot Scope" />
              <p className="mt-2 mb-0 leading-relaxed">
                No product BOM, operational facility, or component dependency audit exists for this firm
                in Phase O1–O5. Absence here does not mean zero real-world dependencies.
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <MetricReadout
                  label="Supply Relationships (Disc / Cand)"
                  value={`${opExp.disclosed_or_verified_relationships_count} / ${opExp.candidate_relationships_count}`}
                  tone="teal"
                  hint={`${opExp.upstream_dependencies_count} upstream · ${opExp.downstream_dependencies_count} downstream`}
                />
                <MetricReadout
                  label="Facilities (Mfg / HQ)"
                  value={`${opExp.manufacturing_facility_count} / ${opExp.headquarters_facility_count}`}
                  tone={opExp.has_manufacturing_evidence ? "emerald" : "amber"}
                  hint={`${opExp.product_count} products · ${opExp.procurement_bom_count} proc BOM · ${opExp.formulation_bom_count} form BOM`}
                />
              </div>

              <div className="grid gap-2 rounded-lg border border-seam bg-carbon px-3.5 py-3 text-xs sm:grid-cols-3">
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-[#7C8CA4]">Physical Inventory</span>
                  <MeasurementStatusBadge status={opExp.physical_inventory_availability} />
                  {opExp.financial_usd_inventory_records_excluded > 0 ? (
                    <span className="text-[10px] text-amber-300">
                      {opExp.financial_usd_inventory_records_excluded} USD balance(s) excluded
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-[#7C8CA4]">Supplier Capacity</span>
                  <MeasurementStatusBadge status={opExp.supplier_capacity_availability} />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-[#7C8CA4]">Buyer Unit Demand</span>
                  <MeasurementStatusBadge status={opExp.buyer_demand_availability} />
                </div>
              </div>

              <p className="m-0 text-[11px] text-[#8B9BB4]">
                Business Role: <strong className="text-slate-200">{opExp.business_role}</strong>
              </p>
            </>
          )}
        </div>
      </div>

      {/* Operational Dependencies & Alternatives Tables */}
      {opExp && opExp.dependencies.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h4 className="m-0 font-display text-sm font-medium text-slate-100">
            Recorded Operational Dependencies ({opExp.dependencies.length})
          </h4>
          <DataTable
            caption="Operational supplier and customer dependencies"
            columns={dependencyColumns}
            rows={opExp.dependencies}
            rowKey={(r) => `${r.relationship_id}-${r.direction}-${r.counterparty_id}`}
          />
        </div>
      ) : null}

      {opExp && opExp.alternative_summaries.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h4 className="m-0 font-display text-sm font-medium text-slate-100">
            Buyer Component Alternative Coverage ({opExp.alternative_summaries.length})
          </h4>
          <DataTable
            caption="Component alternative qualification summaries"
            columns={altSummaryColumns}
            rows={opExp.alternative_summaries}
            rowKey={(r) => `${r.component_id}-${r.disrupted_supplier_id}`}
          />
        </div>
      ) : null}

      {/* Segregated Scenario Outcomes */}
      {includeScenario && opExp?.scenario_outcomes ? (
        <div className="flex flex-col gap-3 rounded-xl border border-indigo-400/30 bg-indigo-400/[0.05] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FlaskConical size={15} className="text-indigo-300" aria-hidden="true" />
              <h4 className="m-0 font-display text-sm font-medium text-indigo-100">
                Segregated Scenario Outcomes ({opExp.scenario_outcomes.provenance_label})
              </h4>
            </div>
            <StatusBadge
              label={`${opExp.scenario_outcomes.scenarios_evaluated} pathway run(s)`}
              variant="iris"
            />
          </div>
          <ScenarioWarningBanner
            compact
            title="Hypothetical Stress Outcomes Only"
            message="Scenario shortage figures below do not alter structural metrics or real operational dependency counts."
          />
          <DataTable
            caption="Segregated scenario stress outcomes for entity"
            columns={scenarioOutcomeColumns}
            rows={opExp.scenario_outcomes.details}
            rowKey={(r) => `${r.role_in_scenario}-${r.disrupted_supplier_id}-${r.buyer_company_id}-${r.component_id}`}
          />
        </div>
      ) : null}

      {/* Signals, Limitations, & Full Traceability */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-xl border border-seam bg-basalt p-4">
          <h4 className="m-0 font-display text-xs font-medium uppercase tracking-wider text-slate-200">
            Diagnostic Signals &amp; Measurement Limitations
          </h4>
          {data.risk_signals.length > 0 ? (
            <ul className="m-0 list-disc space-y-1 pl-4 text-xs text-teal-200/90">
              {data.risk_signals.map((sig, i) => (
                <li key={i}>{sig}</li>
              ))}
            </ul>
          ) : null}
          {data.limitations.length > 0 ? (
            <ul className="m-0 list-disc space-y-1 pl-4 text-xs text-[#8B9BB4]">
              {data.limitations.map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-seam bg-basalt p-4">
          <div className="flex items-center gap-2">
            <FileSearch size={14} className="text-teal-300" aria-hidden="true" />
            <h4 className="m-0 font-display text-xs font-medium uppercase tracking-wider text-slate-200">
              Evidence Traceability Summary
            </h4>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {data.traceability.evidence_statuses_observed.map((st) => (
              <EvidenceStatusBadge key={st} status={st} />
            ))}
            {data.traceability.measurement_statuses_observed.map((ms) => (
              <MeasurementStatusBadge key={ms} status={ms} />
            ))}
          </div>
          {data.traceability.scenario_provenance_notes.map((n, idx) => (
            <p key={idx} className="m-0 text-xs text-indigo-200/85">
              {n}
            </p>
          ))}
        </div>
      </div>

      {data.traceability.structural_source_records.length > 0 ? (
        <DataTable
          caption="Structural source traceability records"
          columns={structSourceCols}
          rows={data.traceability.structural_source_records}
          rowKey={(r) => `${r.dataset}-${r.metric_source}`}
        />
      ) : null}

      {data.traceability.operational_source_records.length > 0 ? (
        <DataTable
          caption="Operational source traceability records"
          columns={opSourceCols}
          rows={data.traceability.operational_source_records}
          rowKey={(r) => `${r.table}-${r.record_id}`}
        />
      ) : null}
    </section>
  );
}
