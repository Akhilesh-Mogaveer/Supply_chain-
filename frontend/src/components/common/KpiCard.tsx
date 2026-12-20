import type { ReactNode } from "react";

interface MetricReadoutProps {
  label: string;
  value: string | number;
  hint?: ReactNode;
  tone?: "default" | "teal" | "amber" | "crimson" | "emerald" | "iris" | "magenta";
  badge?: ReactNode;
  icon?: ReactNode;
  accentColor?: "gold" | "cyan" | "crimson" | "emerald" | "magenta";
  iconSize?: "md" | "lg";
  layout?: "value-top" | "label-top";
  className?: string;
}

const VALUE_UNDERLINE_CLASS: Record<NonNullable<MetricReadoutProps["tone"]>, string> = {
  default: "",
  teal: "inline-block border-b-[3px] border-[var(--risk-moderate)] pb-0.5",
  amber: "inline-block border-b-[3px] border-[var(--risk-high)] pb-0.5",
  crimson: "inline-block border-b-[3px] border-[var(--risk-critical)] pb-0.5",
  emerald: "inline-block border-b-[3px] border-[var(--risk-low)] pb-0.5",
  iris: "inline-block border-b-[3px] border-[var(--ink-muted)] pb-0.5",
  magenta: "inline-block border-b-[3px] border-[var(--accent-2)] pb-0.5",
};

const ICON_FRAME_CLASS: Record<NonNullable<MetricReadoutProps["accentColor"]>, string> = {
  gold: "bg-[var(--accent)] text-[var(--ink)]",
  cyan: "bg-[var(--risk-moderate)] text-[var(--ink)]",
  crimson: "bg-[var(--risk-critical)] text-[var(--ink)]",
  emerald: "bg-[var(--risk-low)] text-[var(--ink)]",
  magenta: "bg-[var(--accent-2)] text-[var(--paper)]",
};

export function MetricReadout({
  label,
  value,
  hint,
  tone = "default",
  badge,
  icon,
  accentColor = "gold",
  iconSize = "md",
  layout = "value-top",
  className = "",
}: MetricReadoutProps) {
  const iconDim = iconSize === "lg" ? "h-12 w-12" : "h-10 w-10";
  const underlineCls = VALUE_UNDERLINE_CLASS[tone];

  return (
    <article
      className={`nb-panel relative flex flex-col justify-between gap-2 px-4 py-3.5 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)] ${className}`}
    >
      {icon ? (
        <div className="flex items-center gap-3.5">
          <div
            className={`grid shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] ${iconDim} ${ICON_FRAME_CLASS[accentColor]}`}
          >
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            {layout === "label-top" ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[12px] font-semibold text-[var(--ink-soft)]">{label}</div>
                  {badge ?? null}
                </div>
                <div
                  className={`mt-1 font-mono text-2xl font-bold leading-none tracking-tight tabular-nums text-[var(--ink)] ${underlineCls}`}
                >
                  {value}
                </div>
                {hint ? (
                  <div className="mt-1.5 text-[11px] leading-4 text-[var(--ink-muted)]">{hint}</div>
                ) : null}
              </>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`font-mono text-2xl font-bold leading-none tracking-tight tabular-nums text-[var(--ink)] ${underlineCls}`}
                  >
                    {value}
                  </div>
                  {badge ?? null}
                </div>
                <div className="mt-1 text-[12px] font-semibold text-[var(--ink-soft)]">{label}</div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="text-[12px] font-semibold text-[var(--ink-soft)]">{label}</div>
            {badge ?? null}
          </div>
          <div
            className={`mt-1.5 font-mono text-xl font-bold tracking-tight tabular-nums text-[var(--ink)] ${underlineCls}`}
          >
            {value}
          </div>
        </div>
      )}
      {hint && layout !== "label-top" ? (
        <div className="text-[11px] leading-4 text-[var(--ink-muted)]">{hint}</div>
      ) : null}
    </article>
  );
}
