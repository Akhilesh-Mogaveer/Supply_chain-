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
  teal: "bg-[var(--risk-moderate)] text-[var(--ink)] border-[var(--ink)]",
  emerald: "bg-[var(--risk-low)] text-[var(--ink)] border-[var(--ink)]",
  amber: "bg-[var(--risk-high)] text-[var(--ink)] border-[var(--ink)]",
  crimson: "bg-[var(--risk-critical)] text-[var(--ink)] border-[var(--ink)]",
  iris: "bg-[var(--accent-2)] text-[var(--paper)] border-[var(--ink)]",
  neutral: "bg-[var(--risk-minimal)] text-[var(--ink)] border-[var(--ink)]",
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
      className={`inline-flex items-center rounded-[4px] border-2 px-2 py-0.5 font-mono text-[11px] font-bold uppercase whitespace-nowrap ${VARIANT_CLASSES[resolved]}`}
    >
      <span>{label}</span>
    </span>
  );
}
