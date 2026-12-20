import type { ReactNode } from "react";
import { StatusBadge } from "../common/StatusBadge";

interface CommandPanelProps {
  title: string;
  subtitle?: string;
  provenance?: "structural" | "operational" | "combined" | "scenario" | "system";
  icon?: ReactNode;
  headerAction?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Standardized Neo-Brutalist analytics container.
 */
export function CommandPanel({
  title,
  subtitle,
  provenance,
  icon,
  headerAction,
  children,
  className = "",
}: CommandPanelProps) {
  return (
    <section
      aria-label={title}
      className={`nb-panel flex min-w-0 flex-col gap-3.5 p-4 sm:p-5 ${className}`}
    >
      <header className="relative z-10 flex flex-col gap-1 border-b-2 border-[var(--ink)] pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {icon ? <span className="shrink-0 text-[var(--ink)]">{icon}</span> : null}
            <h2 className="m-0 font-[family-name:var(--font-display)] text-base font-bold tracking-[-0.02em] text-[var(--ink)]">
              {title}
            </h2>
            {provenance === "scenario" ? (
              <StatusBadge label="Hypothetical Scenario" variant="amber" />
            ) : null}
          </div>
          {headerAction ? <div className="shrink-0">{headerAction}</div> : null}
        </div>
        {subtitle ? (
          <p className="m-0 text-xs leading-relaxed text-[var(--ink-soft)]">{subtitle}</p>
        ) : null}
      </header>

      {children}
    </section>
  );
}
