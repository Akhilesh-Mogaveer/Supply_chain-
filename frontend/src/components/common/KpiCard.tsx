interface MetricReadoutProps {
  label: string;
  value: string | number;
  hint?: string;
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
  tone = "default",
}: MetricReadoutProps) {
  return (
    <article className="flex flex-col justify-between gap-2 rounded-xl border border-seam bg-carbon px-5 py-4 transition-colors duration-150 hover:border-seam-strong">
      <div className="text-xs font-normal text-[#8B9BB4]">{label}</div>
      <div className={`font-mono text-2xl font-medium tracking-tight tabular-nums ${TONE_CLASS[tone]}`}>
        {value}
      </div>
      {hint ? <div className="text-xs leading-5 text-[#7C8CA4]">{hint}</div> : null}
    </article>
  );
}
