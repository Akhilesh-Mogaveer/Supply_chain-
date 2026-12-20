import { GitFork, Layers, Maximize2, Network, Share2 } from "lucide-react";
import type { NetworkSummaryData } from "../../types/sccs";

interface ExecutiveKpiStripProps {
  summary: NetworkSummaryData | null;
  graphTotals: { nodes: number; edges: number } | null;
}

interface KpiItem {
  label: string;
  value: string;
  sublabel: string;
  icon: typeof Network;
  tone: "gold" | "cyan";
}

export function ExecutiveKpiStrip({ summary, graphTotals }: ExecutiveKpiStripProps) {
  const totalCompanies = summary?.total_nodes ?? graphTotals?.nodes ?? null;
  const totalEdges = summary?.total_edges ?? graphTotals?.edges ?? null;
  const density =
    summary?.network_density !== undefined ? summary.network_density.toFixed(6) : "—";
  const wccCount = summary?.number_of_weakly_connected_components ?? null;
  const largestWcc = summary?.size_of_largest_weakly_connected_component ?? null;
  const isolatedCount = summary?.number_of_isolated_companies ?? null;

  const items: KpiItem[] = [
    {
      label: "Total Companies",
      value: totalCompanies !== null ? totalCompanies.toLocaleString() : "—",
      sublabel: "Recorded firms",
      icon: Network,
      tone: "gold",
    },
    {
      label: "Directed Connections",
      value: totalEdges !== null ? totalEdges.toLocaleString() : "—",
      sublabel: "Supplier → customer",
      icon: Share2,
      tone: "cyan",
    },
    {
      label: "Network Density",
      value: density,
      sublabel: "Edge saturation ratio",
      icon: Layers,
      tone: "gold",
    },
    {
      label: "Weakly Connected Components",
      value: wccCount !== null ? wccCount.toLocaleString() : "—",
      sublabel:
        isolatedCount !== null ? `${isolatedCount} isolated firms` : "Topological clusters",
      icon: GitFork,
      tone: "cyan",
    },
    {
      label: "Largest Component Size",
      value: largestWcc !== null ? largestWcc.toLocaleString() : "—",
      sublabel:
        totalCompanies && largestWcc !== null
          ? `${((largestWcc / totalCompanies) * 100).toFixed(1)}% of network`
          : "Largest WCC span",
      icon: Maximize2,
      tone: "gold",
    },
  ];

  return (
    <section
      aria-label="Master Network KPIs"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isGold = item.tone === "gold";
        return (
          <div
            key={item.label}
            className="nb-panel flex items-center gap-3.5 px-4 py-3.5 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)]"
          >
            <div
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] text-[var(--ink)] ${
                isGold ? "bg-[var(--accent)]" : "bg-[var(--risk-moderate)]"
              }`}
            >
              <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-semibold leading-snug text-[var(--ink-soft)]">
                {item.label}
              </div>
              <div
                className={`mt-1 inline-block border-b-[3px] pb-0.5 font-mono text-2xl font-bold leading-none tracking-tight tabular-nums text-[var(--ink)] ${
                  isGold ? "border-[var(--accent)]" : "border-[var(--risk-moderate)]"
                }`}
              >
                {item.value}
              </div>
              <div className="mt-1 truncate text-[11px] text-[var(--ink-muted)]">
                {item.sublabel}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
