import {
  Building2,
  GitFork,
  Layers,
  Link2,
  Maximize2,
  Network,
  ShieldCheck,
} from "lucide-react";
import { SUPPLYSIGHT_ASSETS } from "../../constants/assets";
import type { NetworkSummaryData } from "../../types/sccs";

interface NetworkOverviewPanelProps {
  summary: NetworkSummaryData | null;
  fallbackNodes: number;
  fallbackEdges: number;
}

export function NetworkOverviewPanel({
  summary,
  fallbackNodes,
  fallbackEdges,
}: NetworkOverviewPanelProps) {
  const companiesCount = summary?.total_nodes ?? (fallbackNodes || null);
  const edgesCount = summary?.total_edges ?? (fallbackEdges || null);
  const density =
    summary?.network_density !== undefined ? summary.network_density.toFixed(6) : "—";
  const wccCount = summary?.number_of_weakly_connected_components ?? null;
  const largestWcc = summary?.size_of_largest_weakly_connected_component ?? null;
  const isDag = summary?.is_dag ?? null;

  return (
    <section
      aria-label="Network Overview"
      className="executive-panel executive-panel-gold relative overflow-hidden rounded-xl p-4 sm:p-5"
    >
      <div
        aria-hidden="true"
        data-testid="network-overview-panel-bg"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `url(${SUPPLYSIGHT_ASSETS.network.supplierConnectivity})`,
          backgroundSize: "cover",
          backgroundPosition: "center center",
          backgroundRepeat: "no-repeat",
          opacity: 0.25,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(7,17,34,0.85) 0%, rgba(6,15,31,0.78) 55%, rgba(4,10,21,0.92) 100%)",
        }}
      />

      <header className="relative z-10 mb-3.5 border-b border-[#E5B84B]/25 pb-2.5">
        <div className="flex items-center gap-2">
          <Network size={15} className="shrink-0 text-[#E5B84B]" aria-hidden="true" />
          <h2 className="font-industrial m-0 text-sm font-semibold tracking-[0.02em] text-[#F8F4EA]">
            Network Overview
          </h2>
        </div>
        <p className="mt-0.5 mb-0 text-[11px] text-[#879AB8]">
          Verified topology &amp; graph summary metrics
        </p>
      </header>

      <div className="relative z-10 grid grid-cols-2 gap-2.5">
        <div className="executive-kpi-card flex items-center gap-2.5 rounded-lg px-3 py-2.5">
          <div className="executive-kpi-icon grid h-8 w-8 shrink-0 place-items-center rounded-md border border-[#E5B84B]/35 bg-[#E5B84B]/10 text-[#E5B84B]">
            <Building2 size={15} strokeWidth={1.6} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-mono text-lg font-bold leading-none tabular-nums text-[#F8F4EA]">
              {companiesCount !== null ? companiesCount.toLocaleString() : "—"}
            </div>
            <div className="mt-1 truncate text-[11px] text-[#9EB0CC]">Companies</div>
          </div>
        </div>

        <div className="executive-kpi-card flex items-center gap-2.5 rounded-lg px-3 py-2.5">
          <div className="executive-kpi-icon grid h-8 w-8 shrink-0 place-items-center rounded-md border border-[#E5B84B]/35 bg-[#E5B84B]/10 text-[#E5B84B]">
            <Link2 size={15} strokeWidth={1.6} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-mono text-lg font-bold leading-none tabular-nums text-[#F8F4EA]">
              {edgesCount !== null ? edgesCount.toLocaleString() : "—"}
            </div>
            <div className="mt-1 truncate text-[11px] text-[#9EB0CC]">Directed Edges</div>
          </div>
        </div>

        <div className="executive-kpi-card flex items-center gap-2.5 rounded-lg px-3 py-2.5">
          <div className="executive-kpi-icon grid h-8 w-8 shrink-0 place-items-center rounded-md border border-[#E5B84B]/35 bg-[#E5B84B]/10 text-[#E5B84B]">
            <Layers size={15} strokeWidth={1.6} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-mono text-base font-bold leading-none tabular-nums text-[#F8F4EA]">
              {density}
            </div>
            <div className="mt-1 truncate text-[11px] text-[#9EB0CC]">Network Density</div>
          </div>
        </div>

        <div className="executive-kpi-card flex items-center gap-2.5 rounded-lg px-3 py-2.5">
          <div className="executive-kpi-icon grid h-8 w-8 shrink-0 place-items-center rounded-md border border-[#E5B84B]/35 bg-[#E5B84B]/10 text-[#E5B84B]">
            <GitFork size={15} strokeWidth={1.6} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-mono text-lg font-bold leading-none tabular-nums text-[#F8F4EA]">
              {wccCount !== null ? wccCount.toLocaleString() : "—"}
            </div>
            <div className="mt-1 truncate text-[11px] text-[#9EB0CC]">WCC Clusters</div>
          </div>
        </div>

        <div className="executive-kpi-card flex items-center gap-2.5 rounded-lg px-3 py-2.5">
          <div className="executive-kpi-icon grid h-8 w-8 shrink-0 place-items-center rounded-md border border-[#E5B84B]/35 bg-[#E5B84B]/10 text-[#E5B84B]">
            <Maximize2 size={15} strokeWidth={1.6} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-mono text-lg font-bold leading-none tabular-nums text-[#F8F4EA]">
              {largestWcc !== null ? largestWcc.toLocaleString() : "—"}
            </div>
            <div className="mt-1 truncate text-[11px] text-[#9EB0CC]">Largest WCC</div>
          </div>
        </div>

        <div
          className={`executive-kpi-card flex items-center gap-2.5 rounded-lg px-3 py-2.5 ${
            isDag ? "executive-kpi-card-active" : ""
          }`}
        >
          <div
            className={`executive-kpi-icon grid h-8 w-8 shrink-0 place-items-center rounded-md border ${
              isDag === false
                ? "border-amber-400/40 bg-amber-400/12 text-amber-300"
                : "border-emerald-400/40 bg-emerald-400/12 text-emerald-300"
            }`}
          >
            <ShieldCheck size={15} strokeWidth={1.6} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div
              className={`font-mono text-sm font-bold leading-tight ${
                isDag === null
                  ? "text-[#879AB8]"
                  : isDag
                  ? "text-emerald-300"
                  : "text-amber-300"
              }`}
            >
              {isDag === null ? "—" : isDag ? "DAG" : "Cyclic"}
            </div>
            <div className="mt-0.5 truncate text-[10px] text-[#9EB0CC]">
              {isDag === null
                ? "Network Type"
                : isDag
                ? "No Cycles (DAG)"
                : "Contains Cycles"}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
