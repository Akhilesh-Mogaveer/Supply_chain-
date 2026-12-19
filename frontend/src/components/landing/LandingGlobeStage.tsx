import { lazy, Suspense } from "react";

const LazyGlobeEarthCanvas = lazy(() => import("./GlobeEarthCanvas"));

interface LandingGlobeStageProps {
  pointerOffset: { x: number; y: number };
}

export function LandingGlobeStage({ pointerOffset }: LandingGlobeStageProps) {
  return (
    <div className="relative mx-auto flex w-full max-w-[660px] flex-col items-center select-none">
      <div className="relative h-[360px] w-full sm:h-[460px] lg:h-[580px] xl:h-[620px]">
        {/* Real Lazy-Loaded Three.js 3D Earth */}
        <Suspense
          fallback={
            <div className="grid h-full w-full place-items-center">
              <div className="h-72 w-72 animate-pulse rounded-lg border border-seam bg-basalt sm:h-96 sm:w-96" />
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
  );
}
