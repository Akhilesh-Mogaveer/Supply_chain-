import { Info } from "lucide-react";
import type { NetworkSummaryData } from "../../types/sccs";

interface ExecutiveNetworkPropertiesProps {
  summary: NetworkSummaryData | null;
}

export function ExecutiveNetworkProperties({ summary }: ExecutiveNetworkPropertiesProps) {
  const isDag = summary?.is_dag ?? null;

  return (
    <section
      aria-label="Network Properties"
      className="nb-panel flex h-full min-w-0 flex-col justify-between gap-3 p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3">
        <header className="border-b-2 border-[var(--ink)] pb-3">
          <div className="flex items-center gap-2">
            <Info size={15} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
            <h2 className="font-display m-0 text-sm font-bold tracking-tight text-[var(--ink)]">
              Network Properties
            </h2>
          </div>
          <p className="mt-1 mb-0 text-xs text-[var(--ink-soft)]">
            Verified structural graph invariants
          </p>
        </header>

        <dl className="m-0 flex flex-col divide-y divide-[var(--ink)]/20">
          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-xs text-[var(--ink-soft)]">Network Type</dt>
            <dd className="m-0">
              {isDag === null ? (
                <span className="font-mono text-xs text-[var(--ink-muted)]">—</span>
              ) : isDag ? (
                <span className="inline-flex items-center rounded-[4px] border-2 border-[var(--ink)] bg-[var(--risk-low)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--ink)]">
                  Directed Acyclic Graph (DAG)
                </span>
              ) : (
                <span className="inline-flex items-center rounded-[4px] border-2 border-[var(--ink)] bg-[var(--risk-high)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--ink)]">
                  Directed Cyclic Graph
                </span>
              )}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-xs text-[var(--ink-soft)]">Average In-Degree</dt>
            <dd className="m-0 font-mono text-sm font-bold tabular-nums text-[var(--ink)]">
              {summary ? summary.average_in_degree.toFixed(2) : "—"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-xs text-[var(--ink-soft)]">Average Out-Degree</dt>
            <dd className="m-0 font-mono text-sm font-bold tabular-nums text-[var(--ink)]">
              {summary ? summary.average_out_degree.toFixed(2) : "—"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-xs text-[var(--ink-soft)]">Is DAG</dt>
            <dd className="m-0 inline-flex items-center gap-1.5 font-mono text-sm font-bold text-[var(--ink)]">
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

          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-xs text-[var(--ink-soft)]">Total Weakly Connected Components</dt>
            <dd className="m-0 font-mono text-sm font-bold tabular-nums text-[var(--ink)]">
              {summary ? summary.number_of_weakly_connected_components : "—"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-xs text-[var(--ink-soft)]">Largest Component Size</dt>
            <dd className="m-0 font-mono text-sm font-bold tabular-nums text-[var(--ink)]">
              {summary ? summary.size_of_largest_weakly_connected_component : "—"}
            </dd>
          </div>
        </dl>
      </div>

      <div className="nb-tile px-3 py-2 font-mono text-[11px] text-[var(--ink-soft)]">
        {summary
          ? `${summary.number_of_source_nodes} pure sources · ${summary.number_of_sink_nodes} pure sinks · ${summary.number_of_strongly_connected_components} SCCs`
          : "Awaiting network topology summary"}
      </div>
    </section>
  );
}
