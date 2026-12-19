import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { sccsApi } from "../../api/client";
import { SUPPLYSIGHT_ASSETS } from "../../constants/assets";
import type {
  CombinedOverviewReport,
  ComparisonClassification,
} from "../../types/combined";
import type { ConsoleTab } from "../../types/sccs";
import { HorizontalBarChart, type BarDatum } from "../charts/HorizontalBarChart";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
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

  const chartColorMap: Record<ComparisonClassification, string> = {
    structural_and_operational_exposure: "#38BDF8",
    structural_exposure_only: "#94A3B8",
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
      header: "Evidence Criteria",
      render: (r) => <span className="text-xs leading-relaxed text-[#CBB897]">{r.description}</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Compact Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <img
            src={SUPPLYSIGHT_ASSETS.analytics.analytics}
            alt="Combined supply chain analytics preview"
            className="hidden h-9 w-14 shrink-0 rounded border border-[#284C85] object-cover sm:block"
          />
          <StatusBadge label={`Phase ${data.phase} Combined Reconciliation`} variant="teal" />
          <StatusBadge label="No synthetic composite score" variant="iris" />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-seam-strong bg-carbon px-3 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={includeScenario}
              onChange={(e) => setIncludeScenario(e.target.checked)}
              className="accent-amber-400"
            />
            <span>Include SCENARIO_ONLY highlights</span>
          </label>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => handleRefresh(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-seam-strong bg-basalt px-3 text-xs font-medium text-slate-200 transition-colors hover:border-[#D99B38] disabled:opacity-60"
          >
            <RefreshCw
              size={13}
              strokeWidth={1.5}
              aria-hidden="true"
              className={refreshing ? "animate-spin text-[#F5B841]" : "text-slate-400"}
            />
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Entity Reconciliation KPIs */}
      <section aria-label="Reconciliation Coverage KPIs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricReadout
          label="Total Reconciled Entities"
          value={data.total_reconciled_entities}
          tone="teal"
          hint={`${data.structural_network_nodes} structural · ${data.operational_pilot_companies} pilot`}
        />
        <MetricReadout
          label="Matched Entities"
          value={matched}
          tone="emerald"
          badge={<MappingStatusBadge status="matched" />}
          hint="LEI / CIK & structural ID"
        />
        <MetricReadout
          label="Unmatched Entities"
          value={unmatched}
          badge={<MappingStatusBadge status="unmatched" />}
          hint="Single-domain only"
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
          hint="0 qualified alternatives"
        />
      </section>

      {/* Structural vs. Operational Exposure Classification + Compact Distribution Chart */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-3 rounded-lg border border-seam bg-carbon p-5 lg:col-span-7">
          <div>
            <h2 className="m-0 font-display text-sm font-medium text-slate-100">
              Structural vs. Operational Exposure Classifications
            </h2>
            <p className="mt-1 mb-0 text-xs text-slate-400">
              Evidence-based categories across {data.total_reconciled_entities} reconciled entities
            </p>
          </div>
          <DataTable
            caption="Combined Exposure Classifications"
            columns={columns}
            rows={classificationRows}
            rowKey={(r) => r.classification}
          />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5">
          <HorizontalBarChart
            title="Classification Count Distribution"
            subtitle="Reconciled entity distribution across exposure categories"
            items={classificationChartData}
          />
        </div>
      </section>
    </div>
  );
}
