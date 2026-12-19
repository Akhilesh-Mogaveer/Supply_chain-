import { lazy, Suspense, useMemo, useState } from "react";
import { Globe2, MapPin, Network } from "lucide-react";
import {
  VERIFIED_GLOBE_ARCS,
  VERIFIED_GLOBE_NODES,
  type GlobeCategory,
} from "../../data/verifiedGlobeNodes";
import type { CombinedOverviewReport } from "../../types/combined";
import type { GraphNodeItem, NetworkSummaryData } from "../../types/sccs";
import { CommandPanel } from "./CommandPanel";

const LazyGlobeEarthCanvas = lazy(() => import("../landing/GlobeEarthCanvas"));

const GLOBE_CATEGORIES: GlobeCategory[] = [
  "Manufacturing",
  "Suppliers",
  "Shipping",
  "Warehousing",
  "Logistics",
  "Aviation",
];

interface GeographicIntelligenceCardProps {
  nodes: GraphNodeItem[];
  combinedOverview: CombinedOverviewReport | null;
  onInspectCompany: (companyId: string) => void;
  onNavigateCombined?: () => void;
}

export function GeographicIntelligenceCard({
  nodes,
  combinedOverview,
  onInspectCompany,
  onNavigateCombined,
}: GeographicIntelligenceCardProps) {
  const [activeCategory, setActiveCategory] = useState<GlobeCategory | null>(null);
  const [showPins, setShowPins] = useState(false);

  const jurisdictionCount = useMemo(() => {
    const set = new Set<string>();
    for (const node of nodes) {
      if (node.country?.trim()) set.add(node.country.trim());
    }
    return set.size;
  }, [nodes]);

  const filteredPins = useMemo(() => {
    if (!activeCategory) return VERIFIED_GLOBE_NODES;
    return VERIFIED_GLOBE_NODES.filter((n) => n.category === activeCategory);
  }, [activeCategory]);

  const disclosedArcCount = VERIFIED_GLOBE_ARCS.filter(
    (a) => a.evidenceStatus === "disclosed"
  ).length;
  const candidateArcCount = VERIFIED_GLOBE_ARCS.filter(
    (a) => a.evidenceStatus === "candidate"
  ).length;
  const structuralArcCount = VERIFIED_GLOBE_ARCS.filter(
    (a) => a.evidenceStatus === "structural"
  ).length;

  return (
    <CommandPanel
      title="Geographic Intelligence"
      subtitle="Verified pilot facilities, international hubs & disclosed corridors"
      provenance="operational"
      accent="cyan"
      icon={<Globe2 size={14} className="text-[#D99B38]" aria-hidden="true" />}
      headerAction={
        <button
          type="button"
          onClick={() => setShowPins((v) => !v)}
          className="inline-flex h-7 items-center gap-1 rounded-md border border-[#7A5A32] bg-[#14100C] px-2 font-mono text-[10px] text-[#F5D692] transition-colors hover:border-[#D99B38]"
        >
          <span>{showPins ? "3D Globe" : `Pins (${VERIFIED_GLOBE_NODES.length})`}</span>
        </button>
      }
      className="h-full"
    >
      <div className="flex flex-1 flex-col justify-between gap-2.5">
        {/* Interactive 3D Globe or Verified Facility Pin List */}
        {showPins ? (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setActiveCategory(null)}
                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                  activeCategory === null
                    ? "border-[#D99B38] bg-[#D99B38]/18 text-[#F6ECD4]"
                    : "border-[#4E3A21] bg-[#14100C] text-slate-300"
                }`}
              >
                All ({VERIFIED_GLOBE_NODES.length})
              </button>
              {GLOBE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory((prev) => (prev === cat ? null : cat))}
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                    activeCategory === cat
                      ? "border-[#D99B38] bg-[#D99B38]/18 text-[#F6ECD4]"
                      : "border-[#4E3A21] bg-[#14100C] text-slate-300"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
              <div className="max-h-[156px] overflow-y-auto rounded-lg border border-seam cosmic-glass-tile divide-y divide-seam/60">
              {filteredPins.map((pin) => (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => onInspectCompany(pin.companyId)}
                  className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-[#D99B38]/12"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 font-medium text-slate-100">
                      <MapPin size={11} className="shrink-0 text-[#F5B841]" aria-hidden="true" />
                      <span className="truncate">{pin.label}</span>
                    </div>
                    <div className="pl-3.5 font-mono text-[10px] text-slate-400">
                      {pin.city}, {pin.country}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="relative h-[196px] w-full overflow-hidden rounded-lg border border-seam bg-basalt">
            <Suspense
              fallback={
                <div className="grid h-full w-full place-items-center font-mono text-[11px] text-[#F5B841]">
                  Loading 3D Earth...
                </div>
              }
            >
              <LazyGlobeEarthCanvas
                activeCategory={activeCategory}
                pointerOffset={{ x: 0, y: 0 }}
              />
            </Suspense>
          </div>
        )}

        {/* Compact 3-Column Geographic & Reconciliation KPIs */}
        <div className="grid grid-cols-3 gap-2 rounded-lg border border-seam bg-basalt p-3 text-left">
          <div>
            <div className="text-[11px] text-slate-400">Jurisdictions</div>
            <div className="font-mono text-lg font-semibold tabular-nums text-white">
              {jurisdictionCount || "—"}
            </div>
          </div>

          <div className="border-x border-seam px-2">
            <div className="text-[11px] text-slate-400">Mapped (verified)</div>
            <div className="font-mono text-lg font-semibold tabular-nums text-[#F5B841]">
              {combinedOverview?.mapping_status_counts.matched ?? "—"}
            </div>
          </div>

          <div>
            <div className="text-[11px] text-slate-400">Total entities</div>
            {onNavigateCombined ? (
              <button
                type="button"
                onClick={onNavigateCombined}
                className="font-mono text-lg font-semibold tabular-nums text-[#F5D692] underline decoration-[#D99B38]/60 underline-offset-4 hover:text-white"
              >
                {combinedOverview?.total_reconciled_entities ?? "—"}
              </button>
            ) : (
              <div className="font-mono text-lg font-semibold tabular-nums text-[#F5D692]">
                {combinedOverview?.total_reconciled_entities ?? "—"}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-seam bg-basalt px-3 py-2 font-mono text-[10px] text-slate-300">
        <span>
          {VERIFIED_GLOBE_ARCS.length} verified arcs ({disclosedArcCount} disclosed ·{" "}
          {candidateArcCount} candidate · {structuralArcCount} structural)
        </span>
        <span className="text-slate-400">No synthetic coordinates</span>
      </div>
    </CommandPanel>
  );
}

interface NetworkTopologyCardProps {
  summary: NetworkSummaryData | null;
  nodes: GraphNodeItem[];
}

export function NetworkTopologyCard({ summary, nodes }: NetworkTopologyCardProps) {
  const countryDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    for (const node of nodes) {
      const key = node.country?.trim() || "Unspecified";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count || a.country.localeCompare(b.country));
  }, [nodes]);

  const topCountries = countryDistribution.slice(0, 5);
  const maxCountryCount = Math.max(1, topCountries[0]?.count ?? 1);

  return (
    <CommandPanel
      title="Network Topology Statistics"
      subtitle="Master directed graph invariants from GET /api/v1/network/summary"
      provenance="structural"
      accent="subtle"
      icon={<Network size={14} className="text-[#D99B38]" aria-hidden="true" />}
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-lg border border-seam bg-basalt p-3">
          <div className="text-[11px] font-medium text-slate-400">
            Recorded Nodes
          </div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
            {summary?.total_nodes ?? "—"}
          </div>
          <div className="text-[11px] text-slate-400">
            {summary?.number_of_source_nodes ?? 0} src · {summary?.number_of_sink_nodes ?? 0} sink
          </div>
        </div>

        <div className="rounded-lg border border-seam bg-basalt p-3">
          <div className="text-[11px] font-medium text-slate-400">
            Directed Links
          </div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
            {summary?.total_edges ?? "—"}
          </div>
          <div className="text-[11px] text-slate-400">supplier &rarr; customer</div>
        </div>

        <div className="rounded-lg border border-seam bg-basalt p-3">
          <div className="text-[11px] font-medium text-slate-400">
            Network Density
          </div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F5B841]">
            {summary ? summary.network_density.toFixed(5) : "—"}
          </div>
          <div className="text-[11px] text-slate-400">
            Avg deg {summary ? summary.average_out_degree.toFixed(2) : "—"}
          </div>
        </div>

        <div className="rounded-lg border border-seam bg-basalt p-3">
          <div className="text-[11px] font-medium text-slate-400">
            Weak Components
          </div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
            {summary?.number_of_weakly_connected_components ?? "—"}
          </div>
          <div className="text-[11px] text-slate-400">
            Max WCC: {summary?.size_of_largest_weakly_connected_component ?? 0}
          </div>
        </div>

        <div className="rounded-lg border border-seam bg-basalt p-3">
          <div className="text-[11px] font-medium text-slate-400">
            Strong Components
          </div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
            {summary?.number_of_strongly_connected_components ?? "—"}
          </div>
          <div className="text-[11px] text-emerald-400">
            {summary?.is_dag ? "Strict Acyclic DAG" : "Cyclic"}
          </div>
        </div>

        <div className="rounded-lg border border-seam bg-basalt p-3">
          <div className="text-[11px] font-medium text-slate-400">
            Isolated Firms
          </div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
            {summary?.number_of_isolated_companies ?? "—"}
          </div>
          <div className="text-[11px] text-slate-400">Zero recorded edges</div>
        </div>
      </div>

      {topCountries.length > 0 ? (
        <div className="rounded-lg border border-seam bg-basalt px-3.5 py-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-200">
              Recorded Company Footprint ({countryDistribution.length} jurisdictions)
            </span>
            <span className="font-mono text-[11px] text-slate-400">{nodes.length} graph nodes</span>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {topCountries.map((row) => (
              <div key={row.country} className="flex flex-col gap-1 text-xs">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="truncate text-slate-200">{row.country}</span>
                  <span className="tabular-nums text-[#F5B841]">{row.count}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded bg-abyss">
                  <div
                    className="h-full rounded bg-[#D99B38]"
                    style={{ width: `${(row.count / maxCountryCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </CommandPanel>
  );
}
