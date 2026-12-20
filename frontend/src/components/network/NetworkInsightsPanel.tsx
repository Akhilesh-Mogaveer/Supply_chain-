import { BarChart3 } from "lucide-react";
import type { NetworkSummaryData } from "../../types/sccs";

interface NetworkInsightsPanelProps {
  summary: NetworkSummaryData | null;
}

export function NetworkInsightsPanel({ summary }: NetworkInsightsPanelProps) {
  const isDag = summary?.is_dag ?? null;

  return (
    <section
      aria-label="Network Insights"
      className="nb-panel p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3">
        <header className="border-b-2 border-[var(--ink)] pb-2.5">
          <div className="flex items-center gap-2">
            <BarChart3 size={15} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
            <h2 className="font-display m-0 text-sm font-bold tracking-[0.01em] text-[var(--ink)]">
              Network Insights
            </h2>
          </div>
          <p className="mt-0.5 mb-0 text-[11px] text-[var(--ink-soft)]">
            Degree &amp; acyclicity properties
          </p>
        </header>

        <dl className="m-0 flex flex-col divide-y divide-[var(--ink)]/20">
          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-xs text-[var(--ink-soft)]">Network Type</dt>
            <dd className="m-0 text-right text-xs font-semibold text-[var(--ink)]">
              {isDag === null
                ? "—"
                : isDag
                ? "Directed Acyclic Graph (DAG)"
                : "Directed Cyclic Graph"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-xs text-[var(--ink-soft)]">Average In-Degree</dt>
            <dd className="m-0 font-mono text-xs font-bold tabular-nums text-[var(--ink)]">
              {summary ? summary.average_in_degree.toFixed(2) : "—"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-xs text-[var(--ink-soft)]">Average Out-Degree</dt>
            <dd className="m-0 font-mono text-xs font-bold tabular-nums text-[var(--ink)]">
              {summary ? summary.average_out_degree.toFixed(2) : "—"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-xs text-[var(--ink-soft)]">Is DAG</dt>
            <dd className="m-0 inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[var(--ink)]">
              {isDag === null ? (
                <span className="text-[var(--ink-muted)]">—</span>
              ) : isDag ? (
                <>
                  <span className="h-2.5 w-2.5 border-2 border-[var(--ink)] bg-[var(--risk-low)]" aria-hidden="true" />
                  <span>Yes</span>
                </>
              ) : (
                <>
                  <span className="h-2.5 w-2.5 border-2 border-[var(--ink)] bg-[var(--risk-high)]" aria-hidden="true" />
                  <span>No</span>
                </>
              )}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-xs text-[var(--ink-soft)]">Total Components (WCC)</dt>
            <dd className="m-0 font-mono text-xs font-bold tabular-nums text-[var(--ink)]">
              {summary ? summary.number_of_weakly_connected_components : "—"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-xs text-[var(--ink-soft)]">Largest Component Size</dt>
            <dd className="m-0 font-mono text-xs font-bold tabular-nums text-[var(--ink)]">
              {summary ? summary.size_of_largest_weakly_connected_component : "—"}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
