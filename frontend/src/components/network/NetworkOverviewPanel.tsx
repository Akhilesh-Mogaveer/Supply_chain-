import {
  Building2,
  GitFork,
  Layers,
  Link2,
  Maximize2,
  Network,
  ShieldCheck,
} from "lucide-react";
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
      className="nb-panel p-4 sm:p-5"
    >
      <header className="mb-3.5 border-b-2 border-[var(--ink)] pb-2.5">
        <div className="flex items-center gap-2">
          <Network size={15} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
          <h2 className="font-display m-0 text-sm font-bold tracking-[0.01em] text-[var(--ink)]">
            Network Overview
          </h2>
        </div>
        <p className="mt-0.5 mb-0 text-[11px] text-[var(--ink-soft)]">
          Verified topology &amp; graph summary metrics
        </p>
      </header>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="nb-tile flex items-center gap-2.5 px-3 py-2.5">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-[4px] border-2 border-[var(--ink)] bg-[var(--accent)] text-[var(--ink)]">
            <Building2 size={15} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-mono text-lg font-bold leading-none tabular-nums text-[var(--ink)]">
              {companiesCount !== null ? companiesCount.toLocaleString() : "—"}
            </div>
            <div className="mt-1 truncate text-[11px] text-[var(--ink-soft)]">Companies</div>
          </div>
        </div>

        <div className="nb-tile flex items-center gap-2.5 px-3 py-2.5">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-[4px] border-2 border-[var(--ink)] bg-[var(--accent)] text-[var(--ink)]">
            <Link2 size={15} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-mono text-lg font-bold leading-none tabular-nums text-[var(--ink)]">
              {edgesCount !== null ? edgesCount.toLocaleString() : "—"}
            </div>
            <div className="mt-1 truncate text-[11px] text-[var(--ink-soft)]">Directed Edges</div>
          </div>
        </div>

        <div className="nb-tile flex items-center gap-2.5 px-3 py-2.5">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-[4px] border-2 border-[var(--ink)] bg-[var(--accent)] text-[var(--ink)]">
            <Layers size={15} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-mono text-base font-bold leading-none tabular-nums text-[var(--ink)]">
              {density}
            </div>
            <div className="mt-1 truncate text-[11px] text-[var(--ink-soft)]">Network Density</div>
          </div>
        </div>

        <div className="nb-tile flex items-center gap-2.5 px-3 py-2.5">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-[4px] border-2 border-[var(--ink)] bg-[var(--accent)] text-[var(--ink)]">
            <GitFork size={15} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-mono text-lg font-bold leading-none tabular-nums text-[var(--ink)]">
              {wccCount !== null ? wccCount.toLocaleString() : "—"}
            </div>
            <div className="mt-1 truncate text-[11px] text-[var(--ink-soft)]">WCC Clusters</div>
          </div>
        </div>

        <div className="nb-tile flex items-center gap-2.5 px-3 py-2.5">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-[4px] border-2 border-[var(--ink)] bg-[var(--accent)] text-[var(--ink)]">
            <Maximize2 size={15} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-mono text-lg font-bold leading-none tabular-nums text-[var(--ink)]">
              {largestWcc !== null ? largestWcc.toLocaleString() : "—"}
            </div>
            <div className="mt-1 truncate text-[11px] text-[var(--ink-soft)]">Largest WCC</div>
          </div>
        </div>

        <div className="nb-tile flex items-center gap-2.5 px-3 py-2.5">
          <div
            className={`grid h-8 w-8 shrink-0 place-items-center rounded-[4px] border-2 border-[var(--ink)] text-[var(--ink)] ${
              isDag === false ? "bg-[var(--risk-high)]" : "bg-[var(--risk-low)]"
            }`}
          >
            <ShieldCheck size={15} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-mono text-sm font-bold leading-tight text-[var(--ink)]">
              {isDag === null ? "—" : isDag ? "DAG" : "Cyclic"}
            </div>
            <div className="mt-0.5 truncate text-[10px] text-[var(--ink-soft)]">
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
