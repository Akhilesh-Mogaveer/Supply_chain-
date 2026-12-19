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
            className="executive-kpi-card flex items-center gap-3 rounded-xl px-3.5 py-3 transition-all duration-150"
          >
            <div
              className={`executive-kpi-icon grid h-10 w-10 shrink-0 place-items-center rounded-lg border ${
                isGold
                  ? "border-[#E5B84B]/40 bg-[#E5B84B]/10 text-[#E5B84B]"
                  : "border-sky-400/35 bg-sky-400/10 text-sky-300"
              }`}
            >
              <Icon size={18} strokeWidth={1.65} aria-hidden="true" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-medium leading-snug text-[#9EB0CC]">
                {item.label}
              </div>
              <div className="mt-0.5 font-mono text-2xl font-bold leading-none tracking-tight tabular-nums text-[#F8F4EA]">
                {item.value}
              </div>
              <div className="mt-1 truncate text-[11px] text-[#7D92B2]">{item.sublabel}</div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
