import { Info } from "lucide-react";
import { SUPPLYSIGHT_ASSETS } from "../../constants/assets";
import type { NetworkSummaryData } from "../../types/sccs";

interface ExecutiveNetworkPropertiesProps {
  summary: NetworkSummaryData | null;
}

export function ExecutiveNetworkProperties({ summary }: ExecutiveNetworkPropertiesProps) {
  const isDag = summary?.is_dag ?? null;

  return (
    <section
      aria-label="Network Properties"
      className="executive-panel relative flex h-full min-w-0 flex-col justify-between gap-3 overflow-hidden rounded-xl p-4 sm:p-5"
    >
      {/* Subtle atmospheric visual anchor behind bottom chrome */}
      <img
        src={SUPPLYSIGHT_ASSETS.logistics.global}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full object-cover opacity-35"
        style={{
          maskImage: "linear-gradient(to top, rgba(0,0,0,0.85), transparent)",
          WebkitMaskImage: "linear-gradient(to top, rgba(0,0,0,0.85), transparent)",
        }}
      />

      <div className="relative z-10 flex flex-col gap-3">
        <header className="border-b border-[#1A335C]/90 pb-3">
          <div className="flex items-center gap-2">
            <Info size={15} className="shrink-0 text-[#E5B84B]" aria-hidden="true" />
            <h2 className="m-0 text-sm font-semibold tracking-tight text-[#F8F4EA]">
              Network Properties
            </h2>
          </div>
          <p className="mt-1 mb-0 text-xs text-[#879AB8]">
            Verified structural graph invariants
          </p>
        </header>

        <dl className="m-0 flex flex-col divide-y divide-[#1A335C]/75">
          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-xs text-[#B8C7DD]">Network Type</dt>
            <dd className="m-0">
              {isDag === null ? (
                <span className="font-mono text-xs text-[#879AB8]">—</span>
              ) : isDag ? (
                <span className="inline-flex items-center rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                  Directed Acyclic Graph (DAG)
                </span>
              ) : (
                <span className="inline-flex items-center rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                  Directed Cyclic Graph
                </span>
              )}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-xs text-[#B8C7DD]">Average In-Degree</dt>
            <dd className="m-0 font-mono text-sm font-semibold tabular-nums text-[#F8F4EA]">
              {summary ? summary.average_in_degree.toFixed(2) : "—"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-xs text-[#B8C7DD]">Average Out-Degree</dt>
            <dd className="m-0 font-mono text-sm font-semibold tabular-nums text-[#F8F4EA]">
              {summary ? summary.average_out_degree.toFixed(2) : "—"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-xs text-[#B8C7DD]">Is DAG</dt>
            <dd className="m-0 inline-flex items-center gap-1.5 font-mono text-sm font-semibold">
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

          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-xs text-[#B8C7DD]">Total Weakly Connected Components</dt>
            <dd className="m-0 font-mono text-sm font-semibold tabular-nums text-[#F8F4EA]">
              {summary ? summary.number_of_weakly_connected_components : "—"}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 py-2.5">
            <dt className="text-xs text-[#B8C7DD]">Largest Component Size</dt>
            <dd className="m-0 font-mono text-sm font-semibold tabular-nums text-[#F8F4EA]">
              {summary ? summary.size_of_largest_weakly_connected_component : "—"}
            </dd>
          </div>
        </dl>
      </div>

      <div className="relative z-10 rounded-lg border border-[#1A335C]/80 bg-[#050C18]/75 px-3 py-2 text-[11px] text-[#879AB8]">
        {summary
          ? `${summary.number_of_source_nodes} pure sources · ${summary.number_of_sink_nodes} pure sinks · ${summary.number_of_strongly_connected_components} SCCs`
          : "Awaiting network topology summary"}
      </div>
    </section>
  );
}
