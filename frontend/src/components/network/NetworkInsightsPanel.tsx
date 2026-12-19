import { BarChart3 } from "lucide-react";
import { SUPPLYSIGHT_ASSETS } from "../../constants/assets";
import type { NetworkSummaryData } from "../../types/sccs";

interface NetworkInsightsPanelProps {
  summary: NetworkSummaryData | null;
}

export function NetworkInsightsPanel({ summary }: NetworkInsightsPanelProps) {
  const isDag = summary?.is_dag ?? null;

  return (
    <section
      aria-label="Network Insights"
      className="executive-panel executive-panel-gold relative overflow-hidden rounded-xl p-4 sm:p-5"
    >
      <div
        aria-hidden="true"
        data-testid="network-insights-panel-bg"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `url(${SUPPLYSIGHT_ASSETS.logistics.global})`,
          backgroundSize: "cover",
          backgroundPosition: "center 70%",
          backgroundRepeat: "no-repeat",
          opacity: 0.72,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(8,19,38,0.88) 0%, rgba(7,17,34,0.68) 46%, rgba(5,12,24,0.34) 100%)",
        }}
      />

      <div className="relative z-10 flex flex-col gap-3">
        <header className="border-b border-[#E5B84B]/25 pb-2.5">
          <div className="flex items-center gap-2">
            <BarChart3 size={15} className="shrink-0 text-[#E5B84B]" aria-hidden="true" />
            <h2 className="font-industrial m-0 text-sm font-semibold tracking-[0.02em] text-[#F8F4EA]">
              Network Insights
            </h2>
          </div>
          <p className="mt-0.5 mb-0 text-[11px] text-[#879AB8]">
            Degree &amp; acyclicity properties
          </p>
        </header>

        <dl className="m-0 flex flex-col divide-y divide-[#1A335C]/75">
          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-xs text-[#B8C7DD]">Network Type</dt>
            <dd className="m-0 text-right text-xs font-medium text-[#F8F4EA]">
              {isDag === null
                ? "—"
                : isDag
                ? "Directed Acyclic Graph (DAG)"
                : "Directed Cyclic Graph"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-xs text-[#B8C7DD]">Average In-Degree</dt>
            <dd className="m-0 font-mono text-xs font-semibold tabular-nums text-[#F8F4EA]">
              {summary ? summary.average_in_degree.toFixed(2) : "—"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-xs text-[#B8C7DD]">Average Out-Degree</dt>
            <dd className="m-0 font-mono text-xs font-semibold tabular-nums text-[#F8F4EA]">
              {summary ? summary.average_out_degree.toFixed(2) : "—"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-xs text-[#B8C7DD]">Is DAG</dt>
            <dd className="m-0 inline-flex items-center gap-1.5 font-mono text-xs font-semibold">
              {isDag === null ? (
                <span className="text-[#879AB8]">—</span>
              ) : isDag ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-300">Yes</span>
                </>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
                  <span className="text-amber-300">No</span>
                </>
              )}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-xs text-[#B8C7DD]">Total Components (WCC)</dt>
            <dd className="m-0 font-mono text-xs font-semibold tabular-nums text-[#F8F4EA]">
              {summary ? summary.number_of_weakly_connected_components : "—"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2 py-2">
            <dt className="text-xs text-[#B8C7DD]">Largest Component Size</dt>
            <dd className="m-0 font-mono text-xs font-semibold tabular-nums text-[#F8F4EA]">
              {summary ? summary.size_of_largest_weakly_connected_component : "—"}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
