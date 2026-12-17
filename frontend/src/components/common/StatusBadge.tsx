import type { ReactNode } from "react";
import { AlertOctagon, AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";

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
  teal: "bg-teal-400/12 text-teal-300 border-teal-400/35",
  emerald: "bg-emerald-500/12 text-emerald-300 border-emerald-500/35",
  amber: "bg-amber-500/14 text-amber-300 border-amber-500/40",
  crimson: "bg-rose-500/15 text-rose-300 border-rose-500/40",
  iris: "bg-indigo-400/15 text-indigo-300 border-indigo-400/35",
  neutral: "bg-slate-400/10 text-slate-300 border-slate-600/60",
};

const ICON_MAP: Partial<Record<Variant, ReactNode>> = {
  crimson: <AlertOctagon size={12} aria-hidden="true" />,
  amber: <AlertTriangle size={12} aria-hidden="true" />,
  emerald: <CheckCircle2 size={12} aria-hidden="true" />,
  teal: <Info size={12} aria-hidden="true" />,
  iris: <ShieldAlert size={12} aria-hidden="true" />,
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${VARIANT_CLASSES[resolved]}`}
    >
      {showIcon ? ICON_MAP[resolved] : null}
      <span>{label}</span>
    </span>
  );
}
