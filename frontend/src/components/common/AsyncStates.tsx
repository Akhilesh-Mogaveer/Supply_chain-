import type { ReactNode } from "react";
import { AlertTriangle, HelpCircle, Inbox } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

export function LoadingSkeleton({
  rows = 4,
  label = "Loading Supply Chain Atlas dataset...",
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="flex flex-col gap-3 rounded-lg border border-seam bg-carbon p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <BrandLogo variant="icon" size="sm" />
          <div className="h-4 w-48 animate-pulse rounded bg-graphite" />
        </div>
        <span className="text-xs text-slate-400">{label}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: Math.min(rows, 4) }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-lg border border-seam bg-basalt" />
        ))}
      </div>
      {rows > 4 ? <div className="h-32 animate-pulse rounded-lg border border-seam bg-basalt" /> : null}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load intelligence data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-5 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          size={18}
          strokeWidth={1.5}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-rose-400"
        />
        <div>
          <h3 className="m-0 font-display text-sm font-medium text-rose-200">{title}</h3>
          <p className="mt-1 mb-0 text-xs text-rose-200/80">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-8 shrink-0 items-center rounded-lg border border-rose-400/30 bg-abyss px-3 text-xs font-medium text-rose-200 transition-colors hover:border-rose-300"
        >
          Retry request
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title = "No matching records",
  message,
  action,
}: {
  title?: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start justify-center gap-2 rounded-lg border border-seam bg-basalt px-6 py-6 text-left">
      <Inbox size={20} strokeWidth={1.5} aria-hidden="true" className="text-slate-400" />
      <p className="m-0 font-display text-sm font-medium text-slate-200">{title}</p>
      <p className="m-0 max-w-md text-xs text-slate-400">{message}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function UnavailableState({
  label = "Unknown / Unavailable",
  reason,
}: {
  label?: string;
  reason?: string;
}) {
  return (
    <span
      title={reason}
      className="inline-flex items-center gap-1.5 rounded-md border border-seam-strong bg-basalt px-2 py-0.5 text-xs text-[#A8B5C8]"
    >
      <HelpCircle size={12} strokeWidth={1.5} aria-hidden="true" className="text-amber-300" />
      <span>{label}</span>
    </span>
  );
}
