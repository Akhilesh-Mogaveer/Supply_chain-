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
      className={`flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 ${
        compact ? "px-3.5 py-2.5" : "px-4 py-3"
      } text-xs leading-relaxed text-amber-200`}
    >
      <FlaskConical
        size={16}
        strokeWidth={1.5}
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-amber-300"
      />
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <span className="font-semibold text-amber-100">{title}: </span>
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
      className="steampunk-panel flex flex-col gap-3 rounded-lg border border-seam bg-carbon p-5"
    >
      <div className="flex items-start gap-2.5">
        <ShieldCheck
          size={16}
          strokeWidth={1.5}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-[#D99B38]"
        />
        <div>
          <h3 className="font-industrial m-0 text-sm font-medium text-[#F6ECD4]">{title}</h3>
          {subtitle ? <p className="mt-1 mb-0 text-xs text-slate-400">{subtitle}</p> : null}
        </div>
      </div>

      <dl className="m-0 grid gap-2.5 sm:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex flex-col justify-between gap-1.5 rounded-lg border border-seam bg-basalt px-3.5 py-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-xs font-medium text-slate-200">{row.label}</dt>
              {row.statusNode ?? null}
            </div>
            <dd className="m-0 text-xs leading-relaxed text-[#8B9BB4]">{row.detail}</dd>
          </div>
        ))}
      </dl>

      {warnings.length > 0 ? (
        <div className="rounded-lg border border-amber-500/20 bg-amber-500/[0.05] px-3.5 py-2.5">
          <p className="m-0 text-xs font-medium text-amber-200">Active data quality notices</p>
          <ul className="mt-1.5 mb-0 list-disc space-y-1 pl-4 text-xs text-amber-200/85">
            {warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
