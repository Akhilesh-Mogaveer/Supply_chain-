import { useRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useMotionCapabilities } from "./useMotionCapabilities";

/**
 * Preserved export for landing page composition; Neo-Brutalism omits glow/particle overlays.
 */
export function CursorEffectsOverlay() {
  return null;
}

interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  strength?: number;
}

export function MagneticButton({
  children,
  strength = 0.14,
  className = "",
  onPointerMove,
  onPointerLeave,
  ...rest
}: MagneticButtonProps) {
  const { reducedMotion, isTouchDevice } = useMotionCapabilities();
  const btnRef = useRef<HTMLButtonElement | null>(null);

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerMove?.(e);
    if (reducedMotion || isTouchDevice || e.pointerType === "touch") return;
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = Math.max(-4, Math.min(4, (e.clientX - (rect.left + rect.width / 2)) * strength));
    const dy = Math.max(-4, Math.min(4, (e.clientY - (rect.top + rect.height / 2)) * strength));
    el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };

  const handleLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerLeave?.(e);
    if (btnRef.current) {
      btnRef.current.style.transform = "translate3d(0px, 0px, 0)";
    }
  };

  return (
    <button
      ref={btnRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={className}
      {...rest}
    >
      {children}
    </button>
  );
}
