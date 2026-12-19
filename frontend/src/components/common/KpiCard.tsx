import type { ReactNode } from "react";

interface MetricReadoutProps {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "teal" | "amber" | "crimson" | "emerald" | "iris";
  badge?: ReactNode;
  icon?: ReactNode;
  accentColor?: "gold" | "cyan" | "crimson" | "emerald";
}

const TONE_CLASS: Record<NonNullable<MetricReadoutProps["tone"]>, string> = {
  default: "text-[#F8F4EA]",
  teal: "text-[#38BDF8]",
  amber: "text-[#E5B84B]",
  crimson: "text-rose-400",
  emerald: "text-emerald-400",
  iris: "text-[#DDE6F3]",
};

const ICON_FRAME_CLASS: Record<NonNullable<MetricReadoutProps["accentColor"]>, string> = {
  gold: "border-[#E5B84B]/45 bg-[#E5B84B]/12 text-[#E5B84B]",
  cyan: "border-cyan-400/45 bg-cyan-400/12 text-cyan-300",
  crimson: "border-rose-500/45 bg-rose-500/12 text-rose-400",
  emerald: "border-emerald-400/45 bg-emerald-400/12 text-emerald-400",
};

export function MetricReadout({
  label,
  value,
  hint,
  tone = "default",
  badge,
  icon,
  accentColor = "gold",
}: MetricReadoutProps) {
  return (
    <article className="executive-kpi-card relative flex flex-col justify-between gap-2 overflow-hidden rounded-xl px-4 py-3.5 transition-all duration-150">
      {icon ? (
        <div className="flex items-start gap-3">
          <div
            className={`executive-kpi-icon grid h-10 w-10 shrink-0 place-items-center rounded-lg border ${ICON_FRAME_CLASS[accentColor]}`}
          >
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className={`font-mono text-2xl font-bold leading-none tracking-tight tabular-nums ${TONE_CLASS[tone]}`}>
                {value}
              </div>
              {badge ?? null}
            </div>
            <div className="mt-1 text-xs font-medium text-[#E5B84B]">{label}</div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-medium text-[#9EB0CC]">{label}</div>
            {badge ?? null}
          </div>
          <div className={`font-mono text-xl font-bold tracking-tight tabular-nums ${TONE_CLASS[tone]}`}>
            {value}
          </div>
        </>
      )}
      {hint ? <div className="text-xs leading-5 text-[#879AB8]">{hint}</div> : null}
    </article>
  );
}
