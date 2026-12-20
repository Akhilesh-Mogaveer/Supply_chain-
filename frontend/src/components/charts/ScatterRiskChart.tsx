import { useState } from "react";
import { NB_THEME } from "../../constants/theme";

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
  variant?: "default" | "cosmic" | "executive";
}

const INK_COLOR = NB_THEME.ink;
const GRID_COLOR = "rgba(17, 17, 17, 0.12)";
const PAPER_COLOR = NB_THEME.paper;
const ACCENT2_COLOR = NB_THEME.accent2;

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
  const isInline = variant === "cosmic" || variant === "executive";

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
      className={isInline ? "flex flex-col gap-2.5" : "nb-panel flex flex-col gap-3 p-5"}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="m-0 font-[family-name:var(--font-display)] text-sm font-bold tracking-[-0.02em] text-[var(--ink)]">
            {title}
          </h3>
          {subtitle ? (
            <p className="mt-1 mb-0 text-xs leading-relaxed text-[var(--ink-soft)]">{subtitle}</p>
          ) : null}
        </div>
        {hovered ? (
          <span className="shrink-0 rounded-[4px] border-2 border-[var(--ink)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-[var(--ink)] shadow-[var(--shadow-sm)]">
            {hovered.label} ({hovered.x.toFixed(1)}, {hovered.y.toFixed(1)})
          </span>
        ) : (
          <span className="shrink-0 font-mono text-[11px] font-bold tabular-nums text-[var(--ink-muted)]">
            {points.length} firms
          </span>
        )}
      </div>

      <div className="nb-well p-1">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="block h-auto w-full bg-[var(--paper)]"
          role="img"
          aria-label={`${title}: ${xLabel} vs ${yLabel}`}
        >
          <rect x={0} y={0} width={width} height={height} fill={PAPER_COLOR} />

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
                  stroke={GRID_COLOR}
                  strokeDasharray="3 3"
                />
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={height - padB}
                  stroke={GRID_COLOR}
                  strokeDasharray="3 3"
                />
                <line
                  x1={padL - 4}
                  y1={y}
                  x2={padL}
                  y2={y}
                  stroke={INK_COLOR}
                  strokeWidth={1.5}
                />
                <line
                  x1={x}
                  y1={height - padB}
                  x2={x}
                  y2={height - padB + 4}
                  stroke={INK_COLOR}
                  strokeWidth={1.5}
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill={INK_COLOR}
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {Math.round((tick / 100) * yMax)}
                </text>
                <text
                  x={x}
                  y={height - padB + 16}
                  textAnchor="middle"
                  fill={INK_COLOR}
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {Math.round((tick / 100) * xMax)}
                </text>
              </g>
            );
          })}

          {/* Primary Ink Axes */}
          <line
            x1={padL}
            y1={padT}
            x2={padL}
            y2={height - padB}
            stroke={INK_COLOR}
            strokeWidth={1.5}
          />
          <line
            x1={padL}
            y1={height - padB}
            x2={width - padR}
            y2={height - padB}
            stroke={INK_COLOR}
            strokeWidth={1.5}
          />

          <text
            x={padL + plotW / 2}
            y={height - 4}
            textAnchor="middle"
            fill={INK_COLOR}
            fontSize="11"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {xLabel}
          </text>
          <text
            x={14}
            y={padT + plotH / 2}
            textAnchor="middle"
            fill={INK_COLOR}
            fontSize="11"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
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
                stroke={ACCENT2_COLOR}
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
              <line
                x1={padL}
                y1={toY(hovered.y)}
                x2={width - padR}
                y2={toY(hovered.y)}
                stroke={ACCENT2_COLOR}
                strokeWidth={1.5}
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
                fillOpacity={1}
                stroke={INK_COLOR}
                strokeWidth={isHot ? 2.5 : 2}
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
      </div>

      <div className="flex flex-wrap gap-4 border-t-2 border-[var(--ink)] pt-2.5 font-mono text-[11px] font-medium text-[var(--ink)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 border-2 border-[var(--ink)] bg-[var(--risk-critical)]" />
          Critical (&ge;60)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 border-2 border-[var(--ink)] bg-[var(--risk-high)]" />
          High (40–60)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 border-2 border-[var(--ink)] bg-[var(--risk-moderate)]" />
          Moderate (20–40)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 border-2 border-[var(--ink)] bg-[var(--risk-low)]" />
          Low / Minimal (&lt;20)
        </span>
      </div>
    </section>
  );
}
