import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  CheckCircle2,
  GitFork,
  Link2Off,
  RefreshCw,
  Table2,
} from "lucide-react";
import { sccsApi } from "../../api/client";
import { NB_CLASSIFICATION_COLORS } from "../../constants/theme";
import type {
  CombinedOverviewReport,
  ComparisonClassification,
} from "../../types/combined";
import type { ConsoleTab } from "../../types/sccs";
import { HorizontalBarChart, type BarDatum } from "../charts/HorizontalBarChart";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { MetricReadout } from "../common/KpiCard";
import {
  ComparisonClassificationBadge,
  MappingStatusBadge,
} from "../common/OperationalBadges";
import { StatusBadge } from "../common/StatusBadge";
import {
  CLASSIFICATION_DESCRIPTIONS,
  CLASSIFICATION_LABELS,
} from "../common/badgeLabels";

interface CombinedOverviewViewProps {
  onNavigateTab: (tab: ConsoleTab) => void;
  onInspectCompany?: (companyId: string) => void;
}

interface ClassificationRow {
  classification: ComparisonClassification;
  count: number;
  description: string;
}

export function CombinedClassificationPill({
  classification,
}: {
  classification: ComparisonClassification;
}) {
  return <ComparisonClassificationBadge classification={classification} />;
}

export function CombinedOverviewView(_props: CombinedOverviewViewProps) {
  const [data, setData] = useState<CombinedOverviewReport | null>(null);
  const [includeScenario, setIncludeScenario] = useState(false);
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

  const chartColorMap: Record<ComparisonClassification, string> = NB_CLASSIFICATION_COLORS;

  const classificationChartData: BarDatum[] = classificationRows.map((row) => ({
    id: row.classification,
    label: CLASSIFICATION_LABELS[row.classification],
    value: row.count,
    color: chartColorMap[row.classification],
  }));

  const reviewCount = ambiguous + requiresReview;

  return (
    <div className="flex flex-col gap-5 text-[var(--ink)]">
      {/* Status & Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusBadge label={`Phase ${data.phase} Combined Reconciliation`} variant="teal" />
          <StatusBadge label="No synthetic composite score" variant="neutral" />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
            <span>Include SCENARIO_ONLY highlights</span>
          </label>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => handleRefresh(true)}
            className="nb-button inline-flex h-8 items-center gap-1.5 !bg-[var(--surface)] px-3 text-xs hover:!bg-[var(--accent)] disabled:opacity-60"
          >
            <RefreshCw
              size={13}
              strokeWidth={1.8}
              aria-hidden="true"
              className={refreshing ? "animate-spin text-[var(--ink)]" : "text-[var(--ink)]"}
            />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* 5 Reconciliation KPI Cards */}
      <section aria-label="Reconciliation Coverage KPIs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricReadout
          label="Total Reconciled Entities"
          value={data.total_reconciled_entities}
          tone="teal"
          accentColor="cyan"
          icon={<GitFork size={16} className="shrink-0" aria-hidden="true" />}
          hint={`${data.structural_network_nodes} structural · ${data.operational_pilot_companies} pilot`}
        />
        <MetricReadout
          label="Matched Entities"
          value={matched}
          tone="emerald"
          accentColor="emerald"
          badge={<MappingStatusBadge status="matched" />}
          icon={<CheckCircle2 size={16} className="shrink-0" aria-hidden="true" />}
          hint="LEI / CIK & structural ID"
        />
        <MetricReadout
          label="Unmatched Entities"
          value={unmatched}
          tone="default"
          accentColor="gold"
          badge={<MappingStatusBadge status="unmatched" />}
          icon={<Link2Off size={16} className="shrink-0" aria-hidden="true" />}
          hint="Single-domain only"
        />
        <MetricReadout
          label="Ambiguous / Review"
          value={reviewCount}
          tone={reviewCount > 0 ? "crimson" : "amber"}
          accentColor="magenta"
          badge={<MappingStatusBadge status={ambiguous > 0 ? "ambiguous" : "requires_review"} />}
          icon={<AlertTriangle size={16} className="shrink-0" aria-hidden="true" />}
          hint={`${ambiguous} ambiguous · ${requiresReview} review`}
        />
        <MetricReadout
          label="Limited-Alternative Components"
          value={`${data.components_with_limited_qualified_alternatives} / ${data.components_total}`}
          tone="amber"
          accentColor="gold"
          icon={<Boxes size={16} className="shrink-0" aria-hidden="true" />}
          hint="0 qualified alternatives"
        />
      </section>

      {/* Two-Column Area: Classifications Table + Distribution Horizontal Bar Chart */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="nb-panel flex flex-col gap-3.5 p-5 lg:col-span-7">
          <div className="flex items-start gap-2.5 border-b-2 border-[var(--ink)] pb-3">
            <Table2
              size={18}
              strokeWidth={1.8}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-[var(--ink)]"
            />
            <div>
              <h2 className="font-display m-0 text-sm font-bold tracking-wider text-[var(--ink)] uppercase">
                Structural vs. Operational Exposure Classifications
              </h2>
              <p className="mt-1 mb-0 text-xs text-[var(--ink-soft)]">
                Evidence-based categories across {data.total_reconciled_entities} reconciled entities
              </p>
            </div>
          </div>

          <div className="nb-well overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <caption className="sr-only">Combined Exposure Classifications</caption>
              <thead>
                <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold uppercase tracking-wide text-[var(--ink)]">
                  <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                    Classification
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 text-right whitespace-nowrap">
                    Entities
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 whitespace-nowrap">
                    Evidence Criteria
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ink)]/20 bg-[var(--surface)]">
                {classificationRows.map((row) => (
                  <tr key={row.classification} className="transition-colors hover:bg-[var(--surface-alt)]">
                    <td className="px-3.5 py-2.5 align-middle">
                      <ComparisonClassificationBadge classification={row.classification} />
                    </td>
                    <td className="px-3.5 py-2.5 text-right align-middle font-mono text-sm font-bold text-[var(--ink)] tabular-nums">
                      {row.count}
                    </td>
                    <td className="px-3.5 py-2.5 align-middle text-xs leading-relaxed text-[var(--ink-soft)]">
                      {row.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-col lg:col-span-5">
          <HorizontalBarChart
            title="Classification Count Distribution"
            subtitle="Reconciled entity distribution across exposure categories"
            items={classificationChartData}
            variant="executive"
            className="h-full"
            icon={<BarChart3 size={17} strokeWidth={1.8} aria-hidden="true" />}
          />
        </div>
      </section>
    </div>
  );
}
