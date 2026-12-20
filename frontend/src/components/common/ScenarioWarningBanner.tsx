import type { ReactNode } from "react";
import { FlaskConical, ShieldCheck } from "lucide-react";

export function ScenarioWarningBanner({
  title = "Scenario-only data boundary",
  message = "Scenario-only pathways and hypothetical physical buffers, capacities, and demands are strictly isolated from verified and disclosed operational evidence and never indicate real-world predictions.",
  compact = false,
}: {
  title?: string;
  message?: string;
  compact?: boolean;
}) {
  return (
    <aside
      aria-label={title}
      className={`nb-panel-alt flex items-start gap-3 border-l-[6px] border-l-[var(--risk-high)] ${
        compact ? "px-3.5 py-2.5" : "px-4 py-3"
      } text-xs leading-relaxed text-[var(--ink-soft)]`}
    >
      <FlaskConical
        size={16}
        strokeWidth={1.8}
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-[var(--ink)]"
      />
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <span className="font-bold text-[var(--ink)]">{title}: </span>
        <span>{message}</span>
      </div>
    </aside>
  );
}

export interface ProvenanceRow {
  label: string;
  detail: string;
  statusNode?: ReactNode;
}

export function ProvenancePanel({
  title = "Evidence provenance and measurement limits",
  subtitle,
  rows,
  warnings = [],
}: {
  title?: string;
  subtitle?: string;
  rows: ProvenanceRow[];
  warnings?: string[];
}) {
  return (
    <section
      aria-label={title}
      className="nb-panel flex flex-col gap-3 p-5"
    >
      <div className="flex items-start gap-2.5">
        <ShieldCheck
          size={16}
          strokeWidth={1.8}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-[var(--ink)]"
        />
        <div>
          <h3 className="font-display m-0 text-sm font-bold text-[var(--ink)]">{title}</h3>
          {subtitle ? <p className="mt-1 mb-0 text-xs text-[var(--ink-soft)]">{subtitle}</p> : null}
        </div>
      </div>

      <dl className="m-0 grid gap-2.5 sm:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className="nb-tile flex flex-col justify-between gap-1.5 px-3.5 py-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-xs font-bold text-[var(--ink)]">{row.label}</dt>
              {row.statusNode ?? null}
            </div>
            <dd className="m-0 text-xs leading-relaxed text-[var(--ink-soft)]">{row.detail}</dd>
          </div>
        ))}
      </dl>

      {warnings.length > 0 ? (
        <div className="nb-well border-l-[6px] border-l-[var(--risk-high)] px-3.5 py-2.5">
          <p className="m-0 text-xs font-bold text-[var(--ink)]">Active data quality notices</p>
          <ul className="mt-1.5 mb-0 list-disc space-y-1 pl-4 text-xs text-[var(--ink-soft)]">
            {warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
