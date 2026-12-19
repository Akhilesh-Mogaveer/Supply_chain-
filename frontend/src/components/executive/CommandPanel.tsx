import type { ReactNode } from "react";

export type PanelAccent = "cyan" | "purple" | "subtle";

interface CommandPanelProps {
  title: string;
  subtitle?: string;
  provenance?: "structural" | "operational" | "combined" | "scenario" | "system";
  accent?: PanelAccent;
  icon?: ReactNode;
  headerAction?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Standardized solid analytics panel with crisp 1px seam borders, clear left-aligned
 * typography hierarchy, and explicit hypothetical scenario boundary indicator when active.
 */
export function CommandPanel({
  title,
  subtitle,
  provenance,
  accent = "subtle",
  icon,
  headerAction,
  children,
  className = "",
}: CommandPanelProps) {
  const isHighlighted = accent === "cyan";

  return (
    <section
      aria-label={title}
      className={`steampunk-panel flex min-w-0 flex-col gap-4 rounded-lg border bg-carbon p-4 sm:p-5 ${
        isHighlighted ? "border-[#D99B38]/55" : "border-seam"
      } ${className}`}
    >
      <header className="flex flex-col gap-1 border-b border-seam pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {icon ? <span className="shrink-0 text-[#D99B38]">{icon}</span> : null}
            <h2 className="font-industrial m-0 text-sm font-semibold tracking-[0.03em] text-[#F6ECD4]">
              {title}
            </h2>
            {provenance === "scenario" ? (
              <span className="inline-flex items-center rounded border border-amber-500/35 bg-amber-500/12 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
                Hypothetical Scenario
              </span>
            ) : null}
          </div>
          {headerAction ? <div className="shrink-0">{headerAction}</div> : null}
        </div>
        {subtitle ? (
          <p className="m-0 text-xs leading-relaxed text-slate-400">{subtitle}</p>
        ) : null}
      </header>

      {children}
    </section>
  );
}
