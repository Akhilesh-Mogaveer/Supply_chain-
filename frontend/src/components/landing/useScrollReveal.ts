import { useEffect, useRef, useState } from "react";

/**
 * Triggers a smooth one-shot reveal when an element enters (or sits above)
 * the viewport via IntersectionObserver + passive scroll fallback.
 * Falls back to immediately visible only in non-DOM/jsdom test environments
 * where IntersectionObserver is unavailable.
 */
export function useScrollReveal<T extends HTMLElement = HTMLDivElement>(
  threshold = 0.06
) {
  const ref = useRef<T | null>(null);
  const [revealed, setRevealed] = useState(
    () =>
      typeof window === "undefined" ||
      typeof IntersectionObserver === "undefined"
  );

  useEffect(() => {
    if (revealed) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    let observer: IntersectionObserver | null = null;

    const complete = () => {
      setRevealed(true);
      observer?.disconnect();
      window.removeEventListener("scroll", checkPosition);
    };

    const checkPosition = () => {
      const rect = node.getBoundingClientRect();
      if (rect.top <= window.innerHeight - 20) {
        complete();
      }
    };

    observer = new IntersectionObserver(
      (entries) => {
        if (
          entries.some(
            (entry) =>
              entry.isIntersecting ||
              entry.boundingClientRect.top <= window.innerHeight - 20
          )
        ) {
          complete();
        }
      },
      { threshold, rootMargin: "0px 0px -20px 0px" }
    );

    observer.observe(node);
    window.addEventListener("scroll", checkPosition, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", checkPosition);
    };
  }, [revealed, threshold]);

  return {
    ref,
    isVisible: revealed,
  };
}
