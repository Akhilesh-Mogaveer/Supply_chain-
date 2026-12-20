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
      icon={<Globe2 size={14} className="text-[var(--ink)]" aria-hidden="true" />}
      headerAction={
        <button
          type="button"
          onClick={() => setShowPins((v) => !v)}
          className="nb-button inline-flex h-7 items-center gap-1 !bg-[var(--surface)] px-2 font-mono text-[10px] hover:!bg-[var(--accent)]"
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
                className={`rounded-[4px] border-2 border-[var(--ink)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--ink)] transition-colors ${
                  activeCategory === null
                    ? "bg-[var(--accent)]"
                    : "bg-[var(--surface)] hover:bg-[var(--surface-alt)]"
                }`}
              >
                All ({VERIFIED_GLOBE_NODES.length})
              </button>
              {GLOBE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory((prev) => (prev === cat ? null : cat))}
                  className={`rounded-[4px] border-2 border-[var(--ink)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--ink)] transition-colors ${
                    activeCategory === cat
                      ? "bg-[var(--accent)]"
                      : "bg-[var(--surface)] hover:bg-[var(--surface-alt)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="nb-well max-h-[156px] overflow-y-auto divide-y divide-[var(--ink)]/20 bg-[var(--surface)]">
              {filteredPins.map((pin) => (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => onInspectCompany(pin.companyId)}
                  className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-[var(--surface-alt)]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 font-semibold text-[var(--ink)]">
                      <MapPin size={11} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
                      <span className="truncate">{pin.label}</span>
                    </div>
                    <div className="pl-3.5 font-mono text-[10px] text-[var(--ink-muted)]">
                      {pin.city}, {pin.country}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="nb-well relative h-[196px] w-full overflow-hidden bg-[var(--ink)]">
            <Suspense
              fallback={
                <div className="grid h-full w-full place-items-center font-mono text-[11px] text-[var(--accent)]">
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
        <div className="nb-tile grid grid-cols-3 gap-2 p-3 text-left">
          <div>
            <div className="text-[11px] text-[var(--ink-soft)]">Jurisdictions</div>
            <div className="font-mono text-lg font-bold tabular-nums text-[var(--ink)]">
              {jurisdictionCount || "—"}
            </div>
          </div>

          <div className="border-x-2 border-[var(--ink)] px-2">
            <div className="text-[11px] text-[var(--ink-soft)]">Mapped (verified)</div>
            <div className="font-mono text-lg font-bold tabular-nums text-[var(--ink)]">
              {combinedOverview?.mapping_status_counts.matched ?? "—"}
            </div>
          </div>

          <div>
            <div className="text-[11px] text-[var(--ink-soft)]">Total entities</div>
            {onNavigateCombined ? (
              <button
                type="button"
                onClick={onNavigateCombined}
                className="font-mono text-lg font-bold tabular-nums text-[var(--ink)] underline decoration-[var(--accent-2)] decoration-2 underline-offset-4 hover:bg-[var(--accent)]"
              >
                {combinedOverview?.total_reconciled_entities ?? "—"}
              </button>
            ) : (
              <div className="font-mono text-lg font-bold tabular-nums text-[var(--ink)]">
                {combinedOverview?.total_reconciled_entities ?? "—"}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="nb-well flex flex-wrap items-center justify-between gap-2 px-3 py-2 font-mono text-[10px] text-[var(--ink-soft)]">
        <span>
          {VERIFIED_GLOBE_ARCS.length} verified arcs ({disclosedArcCount} disclosed ·{" "}
          {candidateArcCount} candidate · {structuralArcCount} structural)
        </span>
        <span className="text-[var(--ink-muted)]">No synthetic coordinates</span>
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
      icon={<Network size={14} className="text-[var(--ink)]" aria-hidden="true" />}
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="nb-tile p-3">
          <div className="text-[11px] font-semibold text-[var(--ink-soft)]">
            Recorded Nodes
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[var(--ink)]">
            {summary?.total_nodes ?? "—"}
          </div>
          <div className="text-[11px] text-[var(--ink-muted)]">
            {summary?.number_of_source_nodes ?? 0} src · {summary?.number_of_sink_nodes ?? 0} sink
          </div>
        </div>

        <div className="nb-tile p-3">
          <div className="text-[11px] font-semibold text-[var(--ink-soft)]">
            Directed Links
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[var(--ink)]">
            {summary?.total_edges ?? "—"}
          </div>
          <div className="text-[11px] text-[var(--ink-muted)]">supplier &rarr; customer</div>
        </div>

        <div className="nb-tile p-3">
          <div className="text-[11px] font-semibold text-[var(--ink-soft)]">
            Network Density
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[var(--ink)]">
            {summary ? summary.network_density.toFixed(5) : "—"}
          </div>
          <div className="text-[11px] text-[var(--ink-muted)]">
            Avg deg {summary ? summary.average_out_degree.toFixed(2) : "—"}
          </div>
        </div>

        <div className="nb-tile p-3">
          <div className="text-[11px] font-semibold text-[var(--ink-soft)]">
            Weak Components
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[var(--ink)]">
            {summary?.number_of_weakly_connected_components ?? "—"}
          </div>
          <div className="text-[11px] text-[var(--ink-muted)]">
            Max WCC: {summary?.size_of_largest_weakly_connected_component ?? 0}
          </div>
        </div>

        <div className="nb-tile p-3">
          <div className="text-[11px] font-semibold text-[var(--ink-soft)]">
            Strong Components
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[var(--ink)]">
            {summary?.number_of_strongly_connected_components ?? "—"}
          </div>
          <div className="font-mono text-[11px] font-bold text-[var(--ink)]">
            {summary?.is_dag ? "Strict Acyclic DAG" : "Cyclic"}
          </div>
        </div>

        <div className="nb-tile p-3">
          <div className="text-[11px] font-semibold text-[var(--ink-soft)]">
            Isolated Firms
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[var(--ink)]">
            {summary?.number_of_isolated_companies ?? "—"}
          </div>
          <div className="text-[11px] text-[var(--ink-muted)]">Zero recorded edges</div>
        </div>
      </div>

      {topCountries.length > 0 ? (
        <div className="nb-well px-3.5 py-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[var(--ink)]">
              Recorded Company Footprint ({countryDistribution.length} jurisdictions)
            </span>
            <span className="font-mono text-[11px] text-[var(--ink-muted)]">{nodes.length} graph nodes</span>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {topCountries.map((row) => (
              <div key={row.country} className="flex flex-col gap-1 text-xs">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="truncate font-semibold text-[var(--ink)]">{row.country}</span>
                  <span className="font-bold tabular-nums text-[var(--ink)]">{row.count}</span>
                </div>
                <div className="h-[10px] overflow-hidden border-2 border-[var(--ink)] bg-[var(--surface)]">
                  <div
                    className="h-full border-r-2 border-[var(--ink)] bg-[var(--accent)]"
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
