import { lazy, Suspense } from "react";

const LazyGlobeEarthCanvas = lazy(() => import("./GlobeEarthCanvas"));

interface LandingGlobeStageProps {
  pointerOffset: { x: number; y: number };
}

export function LandingGlobeStage({ pointerOffset }: LandingGlobeStageProps) {
  return (
    <div className="relative mx-auto w-full max-w-[620px] select-none">
      <div className="nb-panel shadow-[var(--shadow-lg)] bg-[var(--paper)] p-3">
        <div className="mb-2.5 flex items-center justify-between gap-2 border-b-2 border-[var(--ink)] pb-2">
          <span className="inline-block border-2 border-[var(--ink)] bg-[var(--accent)] px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[var(--ink)] uppercase">
            3D Global Supply Atlas
          </span>
          <span className="font-mono text-[11px] font-semibold text-[var(--ink-soft)]">
            Drag to rotate
          </span>
        </div>

        <div className="relative h-[340px] w-full overflow-hidden border-2 border-[var(--ink)] bg-[var(--ink)] sm:h-[430px] lg:h-[500px]">
          {/* Real Lazy-Loaded Three.js 3D Earth on intentional flat ink canvas */}
          <Suspense
            fallback={
              <div className="grid h-full w-full place-items-center bg-[var(--ink)]">
                <div className="h-56 w-56 border-2 border-[var(--surface)] bg-[var(--ink)] sm:h-72 sm:w-72" />
              </div>
            }
          >
            <LazyGlobeEarthCanvas
              activeCategory={null}
              pointerOffset={pointerOffset}
            />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
