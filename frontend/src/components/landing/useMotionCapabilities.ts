import { useEffect, useState } from "react";

function readMotionState(): { reducedMotion: boolean; isTouchDevice: boolean } {
  if (typeof window === "undefined") {
    return { reducedMotion: false, isTouchDevice: false };
  }
  const motionMq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const coarseMq = window.matchMedia?.("(pointer: coarse)");
  const hasTouch =
    Boolean(coarseMq?.matches) ||
    (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0);
  return {
    reducedMotion: Boolean(motionMq?.matches),
    isTouchDevice: hasTouch,
  };
}

export function useMotionCapabilities() {
  const [state, setState] = useState(readMotionState);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const motionMq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const coarseMq = window.matchMedia?.("(pointer: coarse)");

    const update = () => setState(readMotionState());

    motionMq?.addEventListener?.("change", update);
    coarseMq?.addEventListener?.("change", update);
    return () => {
      motionMq?.removeEventListener?.("change", update);
      coarseMq?.removeEventListener?.("change", update);
    };
  }, []);

  return state;
}
