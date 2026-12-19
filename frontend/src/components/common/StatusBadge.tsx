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
  teal: "bg-sky-400/10 text-sky-300 border-sky-400/25",
  emerald: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
  amber: "bg-amber-500/10 text-amber-300 border-amber-500/25",
  crimson: "bg-rose-500/10 text-rose-300 border-rose-500/30",
  iris: "bg-slate-800 text-slate-200 border-slate-700",
  neutral: "bg-basalt text-slate-300 border-seam-strong",
};

interface StatusBadgeProps {
  label: string;
  variant?: Variant;
  showIcon?: boolean;
}

export function StatusBadge({ label, variant }: StatusBadgeProps) {
  const resolved = variant ?? CATEGORY_MAP[label] ?? "neutral";
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${VARIANT_CLASSES[resolved]}`}
    >
      <span>{label}</span>
    </span>
  );
}
