import type { ReactNode } from "react";

interface MetricReadoutProps {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "teal" | "amber" | "crimson" | "emerald" | "iris";
  badge?: ReactNode;
}

const TONE_CLASS: Record<NonNullable<MetricReadoutProps["tone"]>, string> = {
  default: "text-[#F6ECD4]",
  teal: "text-[#F5B841]",
  amber: "text-amber-300",
  crimson: "text-rose-400",
  emerald: "text-emerald-400",
  iris: "text-[#E6D5B8]",
};

export function MetricReadout({
  label,
  value,
  hint,
  tone = "default",
  badge,
}: MetricReadoutProps) {
  return (
    <article className="steampunk-panel flex flex-col justify-between gap-2 rounded-lg border border-seam bg-carbon p-4 transition-colors duration-150 hover:border-seam-strong">
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs font-medium text-slate-400">{label}</div>
        {badge ?? null}
      </div>
      <div className={`font-mono text-xl font-semibold tracking-tight tabular-nums ${TONE_CLASS[tone]}`}>
        {value}
      </div>
      {hint ? <div className="text-xs leading-5 text-slate-400">{hint}</div> : null}
    </article>
  );
}
