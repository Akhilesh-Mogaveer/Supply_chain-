import { useEffect, useRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useMotionCapabilities } from "./useMotionCapabilities";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

/**
 * Subtle cyan pointer glow + lightweight trail rendered only on desktop non-touch screens
 * when `prefers-reduced-motion` is disabled. Automatically cleans up listeners and rAF loops.
 */
export function CursorEffectsOverlay() {
  const { reducedMotion, isTouchDevice } = useMotionCapabilities();
  const glowRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (reducedMotion || isTouchDevice || typeof window === "undefined") return;

    const glowEl = glowRef.current;
    const canvas = canvasRef.current;
    if (!glowEl || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx || typeof ctx.setTransform !== "function") return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let targetX = -400;
    let targetY = -400;
    let currentX = -400;
    let currentY = -400;
    let active = false;
    let lastSpawnAt = 0;
    const particles: Particle[] = [];
    let rafId = 0;

    const tick = () => {
      rafId = 0;
      currentX += (targetX - currentX) * 0.22;
      currentY += (targetY - currentY) * 0.22;

      glowEl.style.transform = `translate3d(${currentX - 160}px, ${currentY - 160}px, 0)`;
      glowEl.style.opacity = active ? "1" : "0";

      ctx.clearRect(0, 0, width, height);
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 1;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        const alpha = (p.life / p.maxLife) * 0.42;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      const movedDist = Math.abs(targetX - currentX) + Math.abs(targetY - currentY);
      if (particles.length > 0 || (active && movedDist > 0.35)) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const scheduleFrame = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      active = true;
      targetX = e.clientX;
      targetY = e.clientY;

      const now = performance.now();
      if (now - lastSpawnAt > 26 && particles.length < 18) {
        lastSpawnAt = now;
        particles.push({
          x: e.clientX,
          y: e.clientY,
          vx: (Math.random() - 0.5) * 0.45,
          vy: (Math.random() - 0.5) * 0.45 - 0.15,
          life: 24,
          maxLife: 24,
          size: 1.4 + Math.random() * 1.1,
        });
      }
      scheduleFrame();
    };

    const onPointerLeave = () => {
      active = false;
      scheduleFrame();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("resize", resize, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("resize", resize);
    };
  }, [reducedMotion, isTouchDevice]);

  if (reducedMotion || isTouchDevice) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      <div
        ref={glowRef}
        className="h-80 w-80 rounded-full opacity-0 transition-opacity duration-300 will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(56,189,248,0.12) 0%, rgba(14,165,233,0.04) 42%, transparent 72%)",
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}

interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  strength?: number;
}

export function MagneticButton({
  children,
  strength = 0.18,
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
    const dx = Math.max(-6, Math.min(6, (e.clientX - (rect.left + rect.width / 2)) * strength));
    const dy = Math.max(-5, Math.min(5, (e.clientY - (rect.top + rect.height / 2)) * strength));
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
      className={`transition-transform duration-200 ease-out will-change-transform ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
