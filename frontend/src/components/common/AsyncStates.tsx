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
      className="nb-panel flex flex-col gap-3 p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <BrandLogo variant="icon" size="sm" />
          <div className="h-4 w-48 border-2 border-[var(--ink)] bg-[var(--surface-alt)]" />
        </div>
        <span className="font-mono text-xs font-medium text-[var(--ink-muted)]">{label}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: Math.min(rows, 4) }).map((_, i) => (
          <div key={i} className="h-20 border-2 border-[var(--ink)] bg-[var(--surface-alt)]" />
        ))}
      </div>
      {rows > 4 ? (
        <div className="h-32 border-2 border-[var(--ink)] bg-[var(--surface-alt)]" />
      ) : null}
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
      className="nb-panel-alt flex flex-col items-start justify-between gap-3 border-l-[6px] border-l-[var(--risk-critical)] p-5 shadow-[var(--shadow-md)] sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          size={18}
          strokeWidth={2}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-[var(--ink)]"
        />
        <div>
          <h3 className="m-0 font-[family-name:var(--font-display)] text-sm font-bold text-[var(--ink)]">
            {title}
          </h3>
          <p className="mt-1 mb-0 text-xs text-[var(--ink-soft)]">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="nb-button inline-flex h-8 shrink-0 items-center !bg-[var(--surface)] px-3 text-xs hover:!bg-[var(--risk-critical)]"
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
    <div className="nb-panel-alt flex flex-col items-start justify-center gap-2 px-6 py-6 text-left">
      <Inbox size={20} strokeWidth={1.75} aria-hidden="true" className="text-[var(--ink-soft)]" />
      <p className="m-0 font-[family-name:var(--font-display)] text-sm font-bold text-[var(--ink)]">
        {title}
      </p>
      <p className="m-0 max-w-md text-xs text-[var(--ink-soft)]">{message}</p>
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
      className="inline-flex items-center gap-1.5 rounded-[4px] border-2 border-[var(--ink)] bg-[var(--surface-alt)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--ink)]"
    >
      <HelpCircle size={12} strokeWidth={2} aria-hidden="true" className="text-[var(--ink)]" />
      <span>{label}</span>
    </span>
  );
}
