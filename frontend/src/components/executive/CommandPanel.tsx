import type { ReactNode } from "react";

export type ProvenanceLayer = "structural" | "operational" | "combined" | "scenario" | "system";
export type PanelAccent = "cyan" | "purple" | "subtle";

const PROVENANCE_BADGE: Record<
  ProvenanceLayer,
  { label: string; className: string }
> = {
  structural: {
    label: "Structural Evidence",
    className: "border-cyan-400/40 bg-cyan-400/10 text-cyan-200",
  },
  operational: {
    label: "Operational Evidence",
    className: "border-emerald-400/40 bg-emerald-400/10 text-emerald-200",
  },
  combined: {
    label: "Combined Audit",
    className: "border-purple-400/45 bg-purple-400/12 text-purple-200",
  },
  scenario: {
    label: "Hypothetical Scenario",
    className: "border-amber-400/40 bg-amber-400/10 text-amber-200",
  },
  system: {
    label: "System Telemetry",
    className: "border-sky-400/35 bg-sky-400/10 text-sky-200",
  },
};

const ACCENT_FRAME: Record<
  PanelAccent,
  {
    border: string;
    specular: string;
    bracketTop: string;
    bracketBottom: string;
    titleColor: string;
  }
> = {
  cyan: {
    border:
      "border-cyan-300/28 shadow-[inset_0_1px_0_rgba(165,243,252,0.18),0_14px_34px_rgba(2,6,18,0.48),0_0_18px_rgba(34,211,238,0.06)]",
    specular: "via-cyan-300/42",
    bracketTop: "border-cyan-300/65",
    bracketBottom: "border-cyan-400/40",
    titleColor: "text-cyan-200",
  },
  purple: {
    border:
      "border-violet-400/30 shadow-[inset_0_1px_0_rgba(216,180,254,0.18),0_14px_34px_rgba(2,6,18,0.48),0_0_18px_rgba(139,92,246,0.07)]",
    specular: "via-violet-300/40",
    bracketTop: "border-violet-300/65",
    bracketBottom: "border-violet-400/40",
    titleColor: "text-violet-200",
  },
  subtle: {
    border:
      "border-sky-300/15 shadow-[inset_0_1px_0_rgba(186,230,253,0.10),0_12px_28px_rgba(2,6,18,0.42)]",
    specular: "via-sky-300/22",
    bracketTop: "border-sky-300/35",
    bracketBottom: "border-sky-300/20",
    titleColor: "text-slate-100",
  },
};

interface CommandPanelProps {
  title: string;
  subtitle?: string;
  provenance?: ProvenanceLayer;
  accent?: PanelAccent;
  icon?: ReactNode;
  headerAction?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Cosmic glassmorphism HUD panel with translucent navy surfaces, backdrop blur,
 * selective cyan/violet holographic highlights, and explicit data provenance badges.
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
  const badge = provenance ? PROVENANCE_BADGE[provenance] : null;
  const frame = ACCENT_FRAME[accent];

  return (
    <section
      aria-label={title}
      className={`cosmic-glass-panel relative flex min-w-0 flex-col gap-3.5 rounded-xl border p-4 sm:p-[18px] transition-colors duration-150 ${frame.border} ${className}`}
    >
      {/* Top specular glass catchlight */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent ${frame.specular} to-transparent`}
      />

      {/* Restrained HUD corner brackets */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-0 top-0 h-2 w-2 rounded-tl-xl border-l-[1.5px] border-t-[1.5px] ${frame.bracketTop}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-0 top-0 h-2 w-2 rounded-tr-xl border-r-[1.5px] border-t-[1.5px] ${frame.bracketTop}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-0 left-0 h-2 w-2 rounded-bl-xl border-b-[1.5px] border-l-[1.5px] ${frame.bracketBottom}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-0 right-0 h-2 w-2 rounded-br-xl border-b-[1.5px] border-r-[1.5px] ${frame.bracketBottom}`}
      />

      <header className="flex flex-col gap-1.5 border-b border-sky-300/14 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {icon ? <span className="shrink-0">{icon}</span> : null}
            <h2
              className={`m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] ${frame.titleColor}`}
            >
              {title}
            </h2>
            {badge ? (
              <span
                className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${badge.className}`}
              >
                {badge.label}
              </span>
            ) : null}
          </div>
          {headerAction ? <div className="shrink-0">{headerAction}</div> : null}
        </div>
        {subtitle ? (
          <p className="m-0 text-xs leading-relaxed text-slate-300/90">{subtitle}</p>
        ) : null}
      </header>

      {children}
    </section>
  );
}
