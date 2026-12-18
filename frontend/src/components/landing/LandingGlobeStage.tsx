import { lazy, Suspense, useMemo, useState } from "react";
import {
  Factory,
  Package,
  Plane,
  Ship,
  Truck,
  Warehouse,
} from "lucide-react";
import {
  VERIFIED_GLOBE_ARCS,
  VERIFIED_GLOBE_NODES,
  type GlobeCategory,
} from "../../data/verifiedGlobeNodes";

const LazyGlobeEarthCanvas = lazy(() => import("./GlobeEarthCanvas"));

interface DomainBadgeSpec {
  id: GlobeCategory;
  side: "left" | "right";
  topClass: string;
  sideClass: string;
  stemPath: string;
  icon: typeof Factory;
}

const DOMAIN_BADGES: DomainBadgeSpec[] = [
  {
    id: "Manufacturing",
    side: "left",
    topClass: "top-[10%]",
    sideClass: "left-0 xl:-left-4",
    stemPath: "M 138 66 L 214 114",
    icon: Factory,
  },
  {
    id: "Shipping",
    side: "left",
    topClass: "top-[42%]",
    sideClass: "-left-2 xl:-left-8",
    stemPath: "M 122 224 L 194 224",
    icon: Ship,
  },
  {
    id: "Suppliers",
    side: "left",
    topClass: "top-[74%]",
    sideClass: "left-1 xl:-left-2",
    stemPath: "M 134 374 L 222 332",
    icon: Package,
  },
  {
    id: "Aviation",
    side: "right",
    topClass: "top-[8%]",
    sideClass: "right-1 xl:-right-2",
    stemPath: "M 420 56 L 342 108",
    icon: Plane,
  },
  {
    id: "Warehousing",
    side: "right",
    topClass: "top-[41%]",
    sideClass: "-right-2 xl:-right-6",
    stemPath: "M 442 216 L 368 224",
    icon: Warehouse,
  },
  {
    id: "Logistics",
    side: "right",
    topClass: "top-[72%]",
    sideClass: "right-0 xl:-right-3",
    stemPath: "M 426 362 L 346 322",
    icon: Truck,
  },
];

interface LandingGlobeStageProps {
  pointerOffset: { x: number; y: number };
}

export function LandingGlobeStage({ pointerOffset }: LandingGlobeStageProps) {
  const [selectedCategory, setSelectedCategory] = useState<GlobeCategory | null>(null);
  const [hoveredCategory, setHoveredCategory] = useState<GlobeCategory | null>(null);

  const activeCategory = hoveredCategory ?? selectedCategory;

  const activePinSummary = useMemo(() => {
    if (!activeCategory) {
      return `${VERIFIED_GLOBE_NODES.length} verified locations · ${VERIFIED_GLOBE_ARCS.length} recorded SCCS arcs`;
    }
    const matching = VERIFIED_GLOBE_NODES.filter((n) => n.category === activeCategory);
    const sample = matching.slice(0, 2).map((n) => n.city).join(" · ");
    return `${activeCategory}: ${matching.length} verified pin${matching.length === 1 ? "" : "s"}${sample ? ` (${sample})` : ""}`;
  }, [activeCategory]);

  return (
    <div className="relative mx-auto flex w-full max-w-[580px] flex-col items-center select-none">
      <div className="relative h-[360px] w-full sm:h-[450px] lg:h-[480px]">
        {/* Subtle atmospheric cyan stage halo behind 3D canvas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-6 rounded-full"
          style={{
            background:
              "radial-gradient(circle at 50% 48%, rgba(56, 189, 248, 0.22) 0%, rgba(14, 165, 233, 0.08) 46%, transparent 72%)",
          }}
        />

        {/* Hairline connector stems linking floating domain badges to the globe */}
        <svg
          aria-hidden="true"
          viewBox="0 0 560 440"
          className="pointer-events-none absolute inset-0 hidden h-full w-full sm:block"
        >
          {DOMAIN_BADGES.map((badge) => {
            const highlighted = activeCategory === badge.id;
            return (
              <path
                key={badge.id}
                d={badge.stemPath}
                fill="none"
                stroke={highlighted ? "#38BDF8" : "rgba(125, 211, 252, 0.42)"}
                strokeWidth={highlighted ? 1.5 : 1}
              />
            );
          })}
        </svg>

        {/* Real Lazy-Loaded Three.js 3D Earth */}
        <Suspense
          fallback={
            <div className="grid h-full w-full place-items-center">
              <div className="h-64 w-64 animate-pulse rounded-full border border-sky-400/25 bg-[#07182E]/80 shadow-[0_0_60px_rgba(56,189,248,0.18)] sm:h-80 sm:w-80" />
            </div>
          }
        >
          <LazyGlobeEarthCanvas
            activeCategory={activeCategory}
            pointerOffset={pointerOffset}
          />
        </Suspense>

        {/* Floating Subtle Domain Labels (Desktop & Tablet overlay) */}
        <div className="hidden sm:block">
          {DOMAIN_BADGES.map((badge) => {
            const Icon = badge.icon;
            const isActive = activeCategory === badge.id;
            return (
              <button
                key={badge.id}
                type="button"
                onMouseEnter={() => setHoveredCategory(badge.id)}
                onMouseLeave={() => setHoveredCategory(null)}
                onClick={() =>
                  setSelectedCategory((prev) => (prev === badge.id ? null : badge.id))
                }
                aria-pressed={selectedCategory === badge.id}
                className={`absolute ${badge.topClass} ${badge.sideClass} z-10 inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium backdrop-blur-sm transition-all duration-150 ${
                  isActive
                    ? "border-sky-400/75 bg-[#0B2240]/90 text-sky-100 shadow-[0_0_20px_rgba(56,189,248,0.28)]"
                    : "border-sky-400/28 bg-[#071529]/78 text-slate-200 hover:border-sky-400/55 hover:text-white"
                }`}
              >
                <Icon
                  size={14}
                  strokeWidth={1.6}
                  aria-hidden="true"
                  className={isActive ? "text-sky-300" : "text-sky-400"}
                />
                <span>{badge.id}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Mobile Pills below globe (<640px) */}
      <div className="mt-2 flex flex-wrap justify-center gap-2 sm:hidden">
        {DOMAIN_BADGES.map((badge) => {
          const Icon = badge.icon;
          const isActive = activeCategory === badge.id;
          return (
            <button
              key={badge.id}
              type="button"
              onClick={() =>
                setSelectedCategory((prev) => (prev === badge.id ? null : badge.id))
              }
              aria-pressed={selectedCategory === badge.id}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium ${
                isActive
                  ? "border-sky-400/70 bg-[#0B2240]/90 text-sky-100"
                  : "border-sky-400/25 bg-[#071529]/80 text-slate-300"
              }`}
            >
              <Icon size={12} aria-hidden="true" className="text-sky-400" />
              <span>{badge.id}</span>
            </button>
          );
        })}
      </div>

      {/* Transparent Geographic Provenance Readout */}
      <p className="mt-2 text-center font-mono text-[11px] text-sky-200/75">
        {activePinSummary} ·{" "}
        <span className="text-slate-400">Orbital rings illustrative</span>
      </p>
    </div>
  );
}
