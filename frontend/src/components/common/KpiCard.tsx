import type { ReactNode } from "react";

interface MetricReadoutProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: "default" | "teal" | "amber" | "crimson" | "emerald" | "iris";
}

const TONE_CLASS: Record<NonNullable<MetricReadoutProps["tone"]>, string> = {
  default: "text-slate-100",
  teal: "text-teal-300",
  amber: "text-amber-300",
  crimson: "text-rose-400",
  emerald: "text-emerald-400",
  iris: "text-indigo-300",
};

export function MetricReadout({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: MetricReadoutProps) {
  return (
    <article className="flex flex-col justify-between gap-2 rounded-xl border border-seam bg-carbon/90 px-4 py-3.5 transition-colors duration-150 hover:border-seam-strong">
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#8B9BB4]">
        <span>{label}</span>
        {icon ? (
          <span aria-hidden="true" className={TONE_CLASS[tone]}>
            {icon}
          </span>
        ) : null}
      </div>
      <div className={`font-mono text-2xl font-bold tracking-tight tabular-nums ${TONE_CLASS[tone]}`}>
        {value}
      </div>
      {hint ? <div className="text-xs leading-snug text-[#8B9BB4]">{hint}</div> : null}
    </article>
  );
}
