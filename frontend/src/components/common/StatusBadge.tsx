type Variant = "teal" | "emerald" | "amber" | "crimson" | "iris" | "neutral";

const CATEGORY_MAP: Record<string, Variant> = {
  Critical: "crimson",
  High: "amber",
  Moderate: "teal",
  Low: "emerald",
  Minimal: "neutral",
  "Has Unaffected Recorded Supplier": "emerald",
  "No Unaffected Recorded Supplier": "crimson",
  healthy: "emerald",
  degraded: "amber",
  multi: "iris",
  single: "teal",
};

const VARIANT_CLASSES: Record<Variant, string> = {
  teal: "bg-teal-400/10 text-teal-200 border-teal-400/25",
  emerald: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
  amber: "bg-amber-500/10 text-amber-300 border-amber-500/25",
  crimson: "bg-rose-500/12 text-rose-300 border-rose-500/30",
  iris: "bg-indigo-400/10 text-indigo-300 border-indigo-400/25",
  neutral: "bg-white/[0.04] text-slate-300 border-seam-strong",
};

const DOT_MAP: Record<Variant, string> = {
  crimson: "bg-rose-400",
  amber: "bg-amber-400",
  emerald: "bg-emerald-400",
  teal: "bg-teal-400",
  iris: "bg-indigo-400",
  neutral: "bg-slate-400",
};

interface StatusBadgeProps {
  label: string;
  variant?: Variant;
  showIcon?: boolean;
}

export function StatusBadge({ label, variant, showIcon = true }: StatusBadgeProps) {
  const resolved = variant ?? CATEGORY_MAP[label] ?? "neutral";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${VARIANT_CLASSES[resolved]}`}
    >
      {showIcon ? (
        <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${DOT_MAP[resolved]}`} />
      ) : null}
      <span>{label}</span>
    </span>
  );
}
