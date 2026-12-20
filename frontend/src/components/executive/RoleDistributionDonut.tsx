import { useMemo, useState } from "react";
import { PieChart } from "lucide-react";
import { NB_RISK_COLORS, NB_THEME } from "../../constants/theme";
import type { CompanySummaryItem } from "../../types/sccs";

interface RoleDistributionDonutProps {
  companies: CompanySummaryItem[];
}

interface RoleSlice {
  role: string;
  count: number;
  pct: number;
  color: string;
}

const ROLE_COLORS: Record<string, string> = {
  "Dual Hub & Intermediary": NB_THEME.accent,
  "Critical Intermediary Chokepoint": NB_RISK_COLORS.critical,
  "Major Upstream Source Hub": NB_RISK_COLORS.moderate,
  "Major Downstream Sink Hub": NB_RISK_COLORS.high,
  "Major Supplier / Distributor": NB_RISK_COLORS.low,
  "Major Consumer / Integrator": NB_THEME.accent2,
  "Upstream Vendor": NB_RISK_COLORS.low,
  "Downstream Customer": NB_RISK_COLORS.moderate,
  "Balanced Node": NB_THEME.accent,
  "Isolated Firm": NB_RISK_COLORS.minimal,
};

const FALLBACK_COLORS = [
  NB_RISK_COLORS.moderate,
  NB_THEME.accent,
  NB_RISK_COLORS.low,
  NB_RISK_COLORS.critical,
  NB_THEME.accent2,
  NB_RISK_COLORS.high,
  NB_RISK_COLORS.minimal,
];

const INK_STROKE = NB_THEME.ink;

export function RoleDistributionDonut({ companies }: RoleDistributionDonutProps) {
  const [hoveredRole, setHoveredRole] = useState<RoleSlice | null>(null);

  const slices = useMemo<RoleSlice[]>(() => {
    if (companies.length === 0) return [];
    const counts = new Map<string, number>();
    for (const c of companies) {
      const role = c.structural_role?.trim() || "Unclassified";
      counts.set(role, (counts.get(role) ?? 0) + 1);
    }

    const total = companies.length;
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([role, count], idx) => ({
        role,
        count,
        pct: (count / total) * 100,
        color: ROLE_COLORS[role] ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
      }));
  }, [companies]);

  const totalCount = companies.length;
  const radius = 54;
  const strokeWidth = 20;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    let offset = 0;
    return slices.map((slice) => {
      const arcLen = totalCount > 0 ? (slice.count / totalCount) * circumference : 0;
      const seg = {
        ...slice,
        dashArray: `${Math.max(1.5, arcLen - 2.2)} ${circumference}`,
        dashOffset: -offset,
      };
      offset += arcLen;
      return seg;
    });
  }, [slices, totalCount, circumference]);

  return (
    <section
      aria-label="Company Role Distribution"
      className="nb-panel flex h-full min-w-0 flex-col justify-between gap-3 p-4 sm:p-5"
    >
      <header className="flex items-start justify-between gap-2 border-b-2 border-[var(--ink)] pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <PieChart size={15} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
            <h2 className="m-0 font-[family-name:var(--font-display)] text-sm font-bold tracking-[-0.02em] text-[var(--ink)]">
              Company Role Distribution
            </h2>
          </div>
          <p className="mt-1 mb-0 text-xs text-[var(--ink-soft)]">
            {slices.length > 0
              ? `${slices.length} structural role classes across ${totalCount} firms`
              : "Topological structural role breakdown"}
          </p>
        </div>

        {hoveredRole ? (
          <span className="shrink-0 rounded-[4px] border-2 border-[var(--ink)] bg-[var(--accent)] px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-[var(--ink)]">
            {hoveredRole.count} ({hoveredRole.pct.toFixed(1)}%)
          </span>
        ) : null}
      </header>

      {slices.length === 0 ? (
        <div className="nb-well flex flex-1 items-center justify-center p-6 text-xs text-[var(--ink-muted)]">
          Structural role breakdown unavailable until company records load.
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-between gap-3">
          {/* Donut Ring in Paper Well */}
          <div className="nb-well relative flex h-[142px] w-[142px] shrink-0 items-center justify-center">
            <svg
              viewBox="0 0 152 152"
              className="h-[132px] w-[132px] -rotate-90"
              role="img"
              aria-label={`Company role distribution across ${slices.length} structural classes (${totalCount} companies)`}
            >
              {/* Ink base ring produces 2px ink separators between dasharray segments */}
              <circle
                cx="76"
                cy="76"
                r={radius}
                fill="none"
                stroke={INK_STROKE}
                strokeWidth={strokeWidth}
              />
              {segments.map((seg) => {
                const isActive = hoveredRole?.role === seg.role;
                return (
                  <circle
                    key={seg.role}
                    cx="76"
                    cy="76"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isActive ? strokeWidth - 2 : strokeWidth - 4}
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                    opacity={hoveredRole && !isActive ? 0.45 : 1}
                    className="cursor-pointer transition-all duration-150"
                    tabIndex={0}
                    aria-label={`${seg.role}: ${seg.count} companies (${seg.pct.toFixed(1)}%)`}
                    onMouseEnter={() => setHoveredRole(seg)}
                    onMouseLeave={() => setHoveredRole(null)}
                    onFocus={() => setHoveredRole(seg)}
                    onBlur={() => setHoveredRole(null)}
                  />
                );
              })}
              <circle
                cx="76"
                cy="76"
                r={radius + strokeWidth / 2}
                fill="none"
                stroke={INK_STROKE}
                strokeWidth={2}
              />
              <circle
                cx="76"
                cy="76"
                r={radius - strokeWidth / 2}
                fill="none"
                stroke={INK_STROKE}
                strokeWidth={2}
              />
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-xl font-bold tabular-nums text-[var(--ink)]">
                {hoveredRole ? hoveredRole.count : totalCount}
              </span>
              <span className="max-w-[76px] truncate font-mono text-[11px] font-bold text-[var(--ink)]">
                {hoveredRole ? `${hoveredRole.pct.toFixed(1)}%` : "Companies"}
              </span>
            </div>
          </div>

          {/* All Role Classes Legend */}
          <ul className="m-0 grid w-full list-none grid-cols-1 gap-x-2.5 gap-y-1 p-0 sm:grid-cols-2">
            {slices.map((slice) => {
              const isActive = hoveredRole?.role === slice.role;
              return (
                <li key={slice.role} className="min-w-0">
                  <button
                    type="button"
                    onMouseEnter={() => setHoveredRole(slice)}
                    onMouseLeave={() => setHoveredRole(null)}
                    onFocus={() => setHoveredRole(slice)}
                    onBlur={() => setHoveredRole(null)}
                    className={`flex w-full items-center justify-between gap-1.5 border-2 px-2 py-1 text-left font-mono text-[11px] text-[var(--ink)] transition-colors ${
                      isActive
                        ? "border-[var(--ink)] bg-[var(--accent)] font-bold"
                        : "border-transparent hover:border-[var(--ink)] hover:bg-[var(--surface-alt)]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 border-2 border-[var(--ink)]"
                        style={{ backgroundColor: slice.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-sans text-[11px] font-medium" title={slice.role}>
                        {slice.role}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-bold tabular-nums text-[var(--ink)]">
                      {slice.count}{" "}
                      <span className="font-normal text-[var(--ink-soft)]">
                        ({slice.pct.toFixed(1)}%)
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {hoveredRole ? (
        <div className="border-2 border-[var(--ink)] bg-[var(--surface)] px-3 py-1.5 font-mono text-[11px] text-[var(--ink)] shadow-[var(--shadow-sm)]">
          <span className="font-bold">{hoveredRole.role}</span>: {hoveredRole.count} firms (
          {hoveredRole.pct.toFixed(1)}% of recorded companies)
        </div>
      ) : null}
    </section>
  );
}
