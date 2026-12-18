import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  CombinedOverviewReport,
  ComparisonClassification,
} from "../../types/combined";
import type { ConsoleTab } from "../../types/sccs";
import { HorizontalBarChart, type BarDatum } from "../charts/HorizontalBarChart";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { CombinedCompanyInspector } from "../common/CombinedCompanyInspector";
import { DataTable, type DataTableColumn } from "../common/DataTable";
import { MetricReadout } from "../common/KpiCard";
import {
  ComparisonClassificationBadge,
  MappingStatusBadge,
} from "../common/OperationalBadges";
import {
  CLASSIFICATION_DESCRIPTIONS,
  CLASSIFICATION_LABELS,
} from "../common/badgeLabels";
import { ProvenancePanel, ScenarioWarningBanner } from "../common/ScenarioWarningBanner";
import { ScientificDisclaimer } from "../common/ScientificDisclaimer";
import { StatusBadge } from "../common/StatusBadge";

interface CombinedOverviewViewProps {
  onNavigateTab: (tab: ConsoleTab) => void;
  onInspectCompany?: (companyId: string) => void;
}

interface ClassificationRow {
  classification: ComparisonClassification;
  count: number;
  description: string;
}

export function CombinedOverviewView({
  onNavigateTab,
  onInspectCompany,
}: CombinedOverviewViewProps) {
  const [data, setData] = useState<CombinedOverviewReport | null>(null);
  const [includeScenario, setIncludeScenario] = useState(false);
  const [selectedCombinedId, setSelectedCombinedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCombinedOverview = useCallback(
    (scenarioFlag: boolean, forceRefresh: boolean, signal?: AbortSignal) => {
      return sccsApi
        .getCombinedOverview(
          { include_scenario: scenarioFlag, refresh: forceRefresh },
          signal
        )
        .then((res) => {
          if (res.data) {
            setData(res.data);
            setError(null);
          }
        })
        .catch((err: unknown) => {
          if ((err as { name?: string })?.name === "AbortError") return;
          setError((err as Error)?.message ?? "Failed to load combined intelligence overview");
        })
        .finally(() => {
          setLoading(false);
          setRefreshing(false);
        });
    },
    []
  );

  const handleRefresh = (forceRefresh = true) => {
    if (forceRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    void fetchCombinedOverview(includeScenario, forceRefresh);
  };

  useEffect(() => {
    const controller = new AbortController();
    void fetchCombinedOverview(includeScenario, false, controller.signal);
    return () => controller.abort();
  }, [includeScenario, fetchCombinedOverview]);

  if (loading && !data) {
    return <LoadingSkeleton rows={4} label="Loading Phase O6 combined overview..." />;
  }

  if (error && !data) {
    return (
      <ErrorState
        title="Combined intelligence overview unavailable"
        message={error}
        onRetry={() => handleRefresh(false)}
      />
    );
  }

  if (!data) {
    return null;
  }

  const matched = data.mapping_status_counts.matched ?? 0;
  const unmatched = data.mapping_status_counts.unmatched ?? 0;
  const ambiguous = data.mapping_status_counts.ambiguous ?? 0;
  const requiresReview = data.mapping_status_counts.requires_review ?? 0;

  const classificationOrder: ComparisonClassification[] = [
    "structural_and_operational_exposure",
    "structural_exposure_only",
    "operational_exposure_only",
    "insufficient_operational_evidence",
    "insufficient_structural_evidence",
    "no_detected_exposure_in_available_data",
  ];

  const classificationRows: ClassificationRow[] = classificationOrder.map((cls) => ({
    classification: cls,
    count: data.comparison_classification_counts[cls] ?? 0,
    description: CLASSIFICATION_DESCRIPTIONS[cls],
  }));

  const chartColorMap: Record<ComparisonClassification, string> = {
    structural_and_operational_exposure: "#2DD4BF",
    structural_exposure_only: "#818CF8",
    operational_exposure_only: "#10B981",
    insufficient_operational_evidence: "#F59E0B",
    insufficient_structural_evidence: "#F43F5E",
    no_detected_exposure_in_available_data: "#64748B",
  };

  const classificationChartData: BarDatum[] = classificationRows.map((row) => ({
    id: row.classification,
    label: CLASSIFICATION_LABELS[row.classification],
    value: row.count,
    color: chartColorMap[row.classification],
  }));

  const columns: DataTableColumn<ClassificationRow>[] = [
    {
      key: "classification",
      header: "Classification",
      render: (r) => <ComparisonClassificationBadge classification={r.classification} />,
    },
    {
      key: "count",
      header: "Entities",
      align: "right",
      render: (r) => <span className="font-mono font-medium tabular-nums">{r.count}</span>,
    },
    {
      key: "meaning",
      header: "Meaning & Evidence Criteria",
      render: (r) => <span className="text-xs leading-relaxed text-[#A8B5C8]">{r.description}</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label={`Phase ${data.phase} Combined Integration`} variant="teal" />
          <StatusBadge
            label={`${data.structural_network_nodes} structural · ${data.operational_pilot_companies} pilot`}
            variant="neutral"
          />
          <StatusBadge
            label="No artificial composite score"
            variant="iris"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-seam-strong bg-carbon px-3 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={includeScenario}
              onChange={(e) => setIncludeScenario(e.target.checked)}
              className="accent-indigo-400"
            />
            <span>Include SCENARIO_ONLY highlights</span>
          </label>
          <button
            type="button"
            onClick={() => onNavigateTab("comb_exposure")}
            className="inline-flex h-8 items-center rounded-lg border border-seam-strong bg-carbon px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-teal-300"
          >
            Filter exposure matrix
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("comb_compare")}
            className="inline-flex h-8 items-center rounded-lg border border-seam-strong bg-carbon px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-teal-300"
          >
            Compare entities
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("comb_components")}
            className="inline-flex h-8 items-center rounded-lg border border-seam-strong bg-carbon px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-teal-300"
          >
            Component alternatives
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("comb_mapping")}
            className="inline-flex h-8 items-center rounded-lg border border-seam-strong bg-carbon px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-teal-300"
          >
            Mapping &amp; traceability
          </button>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => handleRefresh(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-seam-strong bg-basalt px-3 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/40 disabled:opacity-60"
          >
            <RefreshCw
              size={13}
              strokeWidth={1.5}
              aria-hidden="true"
              className={refreshing ? "animate-spin text-teal-300" : "text-[#7C8CA4]"}
            />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      <ScenarioWarningBanner
        title={includeScenario ? "Scenario Highlights Active (SCENARIO_ONLY)" : "Real-Evidence View Only"}
        message={
          includeScenario
            ? "Scenario-demonstrated chokepoint shortages (Q5) are now shown with explicit SCENARIO_ONLY boundaries. Underlying real evidence counts and structural topology remain unchanged."
            : "Scenario-only stress-test highlights (Q5) are suppressed by default. Toggle 'Include SCENARIO_ONLY highlights' above to inspect hypothetical chokepoint shortages separately."
        }
        compact
      />

      {/* Reconciliation KPIs */}
      <section aria-label="Reconciliation Coverage KPIs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricReadout
          label="Total Reconciled Entities"
          value={data.total_reconciled_entities}
          tone="teal"
          hint={`${data.structural_network_nodes} structural + ${data.operational_pilot_companies} pilot`}
        />
        <MetricReadout
          label="Matched Entities"
          value={matched}
          tone="emerald"
          badge={<MappingStatusBadge status="matched" />}
          hint="Verified LEI / CIK & structural ID links"
        />
        <MetricReadout
          label="Unmatched Entities"
          value={unmatched}
          badge={<MappingStatusBadge status="unmatched" />}
          hint="Structural-only or operational-only"
        />
        <MetricReadout
          label="Ambiguous / Review"
          value={ambiguous + requiresReview}
          tone={ambiguous + requiresReview > 0 ? "crimson" : "default"}
          badge={<MappingStatusBadge status={ambiguous > 0 ? "ambiguous" : "requires_review"} />}
          hint={`${ambiguous} ambiguous · ${requiresReview} review`}
        />
        <MetricReadout
          label="Limited-Alternative Components"
          value={`${data.components_with_limited_qualified_alternatives} / ${data.components_total}`}
          tone="amber"
          hint="Zero qualified alternatives in real evidence"
        />
      </section>

      {/* Classifications Breakdown + Chart */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5 lg:col-span-7">
          <div>
            <h2 className="m-0 font-display text-sm font-medium text-slate-100">
              Structural vs. Operational Exposure Classifications
            </h2>
            <p className="mt-1 mb-0 text-xs text-[#7C8CA4]">
              Transparent evidence-describing classes across all {data.total_reconciled_entities} reconciled entities (never collapsed into a composite number)
            </p>
          </div>
          <DataTable
            caption="Combined Exposure Classifications"
            columns={columns}
            rows={classificationRows}
            rowKey={(r) => r.classification}
          />
        </div>

        <div className="flex flex-col gap-4 rounded-xl border border-seam bg-carbon p-5 lg:col-span-5">
          <HorizontalBarChart
            title="Classification Count Distribution"
            subtitle="Entity count across combined exposure categories"
            items={classificationChartData}
          />
          <div className="rounded-lg border border-seam bg-basalt p-4 text-xs">
            <h3 className="m-0 font-display text-xs font-medium uppercase tracking-wide text-[#7C8CA4]">
              Structural vs Operational Coverage Overlap
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <div className="text-[#7C8CA4]">Structural Graph Nodes</div>
                <div className="mt-0.5 font-mono text-base font-medium text-slate-100 tabular-nums">
                  {data.structural_network_nodes}
                </div>
              </div>
              <div>
                <div className="text-[#7C8CA4]">Structural Directed Edges</div>
                <div className="mt-0.5 font-mono text-base font-medium text-slate-100 tabular-nums">
                  {data.structural_network_edges}
                </div>
              </div>
              <div>
                <div className="text-[#7C8CA4]">Operational Pilot Firms</div>
                <div className="mt-0.5 font-mono text-base font-medium text-teal-300 tabular-nums">
                  {data.operational_pilot_companies}
                </div>
              </div>
              <div>
                <div className="text-[#7C8CA4]">Cross-Engine Matched</div>
                <div className="mt-0.5 font-mono text-base font-medium text-emerald-300 tabular-nums">
                  {matched}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Six Core Analytical Question Highlights */}
      <section className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-5">
        <div>
          <h2 className="m-0 font-display text-sm font-medium text-slate-100">
            Six Cross-Engine Analytical Highlights (Q1–Q6)
          </h2>
          <p className="mt-1 mb-0 text-xs text-[#7C8CA4]">
            Direct diagnostic queries answered by combining Phase 1–6 graph topology and O1–O5 operational records
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {data.question_highlights.map((q) => (
            <article
              key={q.question_id}
              className="flex flex-col justify-between gap-3 rounded-lg border border-seam bg-basalt p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="rounded bg-graphite px-1.5 py-0.5 font-mono text-[11px] font-medium text-teal-300">
                  {q.question_id}
                </span>
                <span className="font-mono text-lg font-medium text-slate-100 tabular-nums">
                  {q.count}
                </span>
              </div>
              <div>
                <h3 className="m-0 text-xs font-medium leading-snug text-slate-100">
                  {q.question}
                </h3>
                <p className="mt-1.5 mb-0 text-xs leading-relaxed text-[#7C8CA4]">{q.notes}</p>
              </div>
              {q.sample_entity_ids.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {q.sample_entity_ids.slice(0, 6).map((eid) =>
                    q.question_id !== "Q4" ? (
                      <button
                        key={eid}
                        type="button"
                        onClick={() => setSelectedCombinedId(eid)}
                        className={`rounded border px-1.5 py-0.5 font-mono text-[11px] transition-colors ${
                          selectedCombinedId === eid
                            ? "border-teal-400/60 bg-teal-400/15 text-teal-200"
                            : "border-seam-strong bg-carbon text-teal-300 hover:border-teal-400/50"
                        }`}
                      >
                        {eid}
                      </button>
                    ) : (
                      <span
                        key={eid}
                        className="rounded border border-seam-strong bg-carbon px-1.5 py-0.5 font-mono text-[11px] text-slate-200"
                      >
                        {eid}
                      </span>
                    )
                  )}
                </div>
              ) : (
                <span className="text-[11px] text-[#7C8CA4]">No entities currently flagged for active mode.</span>
              )}
            </article>
          ))}
        </div>
      </section>

      {selectedCombinedId ? (
        <CombinedCompanyInspector
          companyId={selectedCombinedId}
          includeScenario={includeScenario}
          onClose={() => setSelectedCombinedId(null)}
          onSwitchCompany={(nextId) => setSelectedCombinedId(nextId)}
          onInspectStructural={onInspectCompany}
        />
      ) : null}

      <ProvenancePanel
        title="Data Sufficiency & Scientific Boundaries"
        rows={data.assumptions_and_limitations.map((item, idx) => ({
          label: `Boundary Note ${idx + 1}`,
          detail: item,
        }))}
      />

      <ScientificDisclaimer note={data.scientific_disclaimer} />
    </div>
  );
}
