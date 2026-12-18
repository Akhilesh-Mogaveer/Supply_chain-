import { useState } from "react";

export interface ScatterPoint {
  id: string;
  label: string;
  x: number;
  y: number;
  category: string;
  color: string;
  radius?: number;
}

interface ScatterRiskChartProps {
  title: string;
  subtitle?: string;
  xLabel: string;
  yLabel: string;
  points: ScatterPoint[];
  xMax?: number;
  yMax?: number;
  onSelect?: (point: ScatterPoint) => void;
  variant?: "default" | "cosmic";
}

export function ScatterRiskChart({
  title,
  subtitle,
  xLabel,
  yLabel,
  points,
  xMax = 100,
  yMax = 100,
  onSelect,
  variant = "default",
}: ScatterRiskChartProps) {
  const [hovered, setHovered] = useState<ScatterPoint | null>(null);

  const width = 560;
  const height = 280;
  const padL = 48;
  const padR = 20;
  const padT = 16;
  const padB = 38;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toX = (val: number) => padL + (Math.min(Math.max(val, 0), xMax) / xMax) * plotW;
  const toY = (val: number) => padT + plotH - (Math.min(Math.max(val, 0), yMax) / yMax) * plotH;

  return (
    <section
      aria-label={title}
      className={
        variant === "cosmic"
          ? "flex flex-col gap-2.5"
          : "flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-5"
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="m-0 font-display text-sm font-medium tracking-tight text-slate-100">
            {title}
          </h3>
          {subtitle ? (
            <p className="mt-1 mb-0 text-xs leading-relaxed text-[#8B9BB4]">{subtitle}</p>
          ) : null}
        </div>
        {hovered ? (
          <span className="shrink-0 font-mono text-xs tabular-nums text-teal-300">
            {hovered.label} ({hovered.x.toFixed(1)}, {hovered.y.toFixed(1)})
          </span>
        ) : (
          <span className="shrink-0 font-mono text-xs tabular-nums text-[#8B9BB4]">
            {points.length} firms
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-auto w-full"
        role="img"
        aria-label={`${title}: ${xLabel} vs ${yLabel}`}
      >
        {[0, 25, 50, 75, 100].map((tick) => {
          const x = toX((tick / 100) * xMax);
          const y = toY((tick / 100) * yMax);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke={variant === "cosmic" ? "rgba(56, 189, 248, 0.16)" : "#1E293B"}
                strokeDasharray="3 3"
              />
              <line
                x1={x}
                y1={padT}
                x2={x}
                y2={height - padB}
                stroke={variant === "cosmic" ? "rgba(56, 189, 248, 0.16)" : "#1E293B"}
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fill="#8B9BB4"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round((tick / 100) * yMax)}
              </text>
              <text
                x={x}
                y={height - padB + 15}
                textAnchor="middle"
                fill="#8B9BB4"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round((tick / 100) * xMax)}
              </text>
            </g>
          );
        })}

        <text
          x={padL + plotW / 2}
          y={height - 4}
          textAnchor="middle"
          fill="#CBD5E1"
          fontSize="11"
          fontFamily="Public Sans, sans-serif"
        >
          {xLabel}
        </text>
        <text
          x={14}
          y={padT + plotH / 2}
          textAnchor="middle"
          fill="#CBD5E1"
          fontSize="11"
          fontFamily="Public Sans, sans-serif"
          transform={`rotate(-90 14 ${padT + plotH / 2})`}
        >
          {yLabel}
        </text>

        {hovered ? (
          <g pointerEvents="none">
            <line
              x1={toX(hovered.x)}
              y1={padT}
              x2={toX(hovered.x)}
              y2={height - padB}
              stroke="#2DD4BF"
              strokeOpacity={0.35}
              strokeDasharray="3 3"
            />
            <line
              x1={padL}
              y1={toY(hovered.y)}
              x2={width - padR}
              y2={toY(hovered.y)}
              stroke="#2DD4BF"
              strokeOpacity={0.35}
              strokeDasharray="3 3"
            />
          </g>
        ) : null}

        {points.map((pt) => {
          const cx = toX(pt.x);
          const cy = toY(pt.y);
          const isHot = hovered?.id === pt.id;
          return (
            <circle
              key={pt.id}
              cx={cx}
              cy={cy}
              r={isHot ? (pt.radius ?? 5) + 2.5 : pt.radius ?? 4.5}
              fill={pt.color}
              fillOpacity={0.85}
              stroke={isHot ? "#F1F5F9" : "#070B12"}
              strokeWidth={isHot ? 1.8 : 1}
              className={onSelect ? "cursor-pointer" : "cursor-default"}
              tabIndex={onSelect ? 0 : undefined}
              aria-label={`${pt.label}: ${xLabel} ${pt.x}, ${yLabel} ${pt.y}, ${pt.category}`}
              onMouseEnter={() => setHovered(pt)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(pt)}
              onBlur={() => setHovered(null)}
              onClick={() => onSelect?.(pt)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect?.(pt);
                }
              }}
            />
          );
        })}
      </svg>

      <div
        className={`flex flex-wrap gap-4 border-t pt-2.5 text-xs ${
          variant === "cosmic"
            ? "border-sky-300/14 text-slate-300"
            : "border-seam text-[#8B9BB4]"
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
          Critical (&ge;60)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
          High (40–60)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-teal-400" />
          Moderate (20–40)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          Low / Minimal (&lt;20)
        </span>
      </div>
    </section>
  );
}
