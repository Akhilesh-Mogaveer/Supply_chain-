import { useMemo, useState } from "react";
import { PieChart } from "lucide-react";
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
  "Dual Hub & Intermediary": "#E5B84B",
  "Critical Intermediary Chokepoint": "#F43F5E",
  "Major Upstream Source Hub": "#38BDF8",
  "Major Downstream Sink Hub": "#FB923C",
  "Major Supplier / Distributor": "#22D3EE",
  "Major Consumer / Integrator": "#A78BFA",
  "Upstream Vendor": "#10B981",
  "Downstream Customer": "#60A5FA",
  "Balanced Node": "#FBBF24",
  "Isolated Firm": "#64748B",
};

const FALLBACK_COLORS = [
  "#38BDF8",
  "#E5B84B",
  "#10B981",
  "#F43F5E",
  "#A78BFA",
  "#FB923C",
  "#22D3EE",
  "#60A5FA",
  "#FBBF24",
  "#64748B",
];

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
  const radius = 56;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    let offset = 0;
    return slices.map((slice) => {
      const arcLen = totalCount > 0 ? (slice.count / totalCount) * circumference : 0;
      const seg = {
        ...slice,
        dashArray: `${Math.max(1.5, arcLen - 1.2)} ${circumference}`,
        dashOffset: -offset,
      };
      offset += arcLen;
      return seg;
    });
  }, [slices, totalCount, circumference]);

  return (
    <section
      aria-label="Company Role Distribution"
      className="executive-panel flex h-full min-w-0 flex-col justify-between gap-3 rounded-xl p-4 sm:p-5"
    >
      <header className="flex items-start justify-between gap-2 border-b border-[#1A335C]/90 pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <PieChart size={15} className="shrink-0 text-[#E5B84B]" aria-hidden="true" />
            <h2 className="m-0 text-sm font-semibold tracking-tight text-[#F8F4EA]">
              Company Role Distribution
            </h2>
          </div>
          <p className="mt-1 mb-0 text-xs text-[#879AB8]">
            {slices.length > 0
              ? `${slices.length} structural role classes across ${totalCount} firms`
              : "Topological structural role breakdown"}
          </p>
        </div>

        {hoveredRole ? (
          <span className="shrink-0 rounded border border-[#E5B84B]/40 bg-[#E5B84B]/10 px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#E5B84B]">
            {hoveredRole.count} ({hoveredRole.pct.toFixed(1)}%)
          </span>
        ) : null}
      </header>

      {slices.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-[#1A335C]/60 bg-[#050C18]/60 p-6 text-xs text-[#879AB8]">
          Structural role breakdown unavailable until company records load.
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-between gap-3">
          {/* Donut Ring */}
          <div className="relative flex h-[132px] w-[132px] shrink-0 items-center justify-center">
            <svg
              viewBox="0 0 152 152"
              className="h-[132px] w-[132px] -rotate-90"
              role="img"
              aria-label={`Company role distribution across ${slices.length} structural classes (${totalCount} companies)`}
            >
              <circle
                cx="76"
                cy="76"
                r={radius}
                fill="none"
                stroke="#0B1931"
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
                    strokeWidth={isActive ? strokeWidth + 3 : strokeWidth}
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                    opacity={hoveredRole && !isActive ? 0.38 : 0.95}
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
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-xl font-bold tabular-nums text-[#F8F4EA]">
                {hoveredRole ? hoveredRole.count : totalCount}
              </span>
              <span className="max-w-[76px] truncate text-[10px] font-medium text-[#879AB8]">
                {hoveredRole ? `${hoveredRole.pct.toFixed(1)}%` : "Companies"}
              </span>
            </div>
          </div>

          {/* All Role Classes Legend (Full readable names, no truncation hiding classes) */}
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
                    className={`flex w-full items-center justify-between gap-1.5 rounded-md px-2 py-1 text-left text-[11px] transition-colors ${
                      isActive ? "bg-sky-400/12 text-[#F8F4EA]" : "hover:bg-sky-400/[0.06]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-xs"
                        style={{ backgroundColor: slice.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate text-[#C9D3E5]" title={slice.role}>
                        {slice.role}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#F8F4EA]">
                      {slice.count}{" "}
                      <span className="text-[#879AB8]">({slice.pct.toFixed(1)}%)</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {hoveredRole ? (
        <div className="rounded-md border border-[#1A335C] bg-[#050C18]/75 px-3 py-1.5 text-[11px] text-[#C9D3E5]">
          <span className="font-semibold text-[#E5B84B]">{hoveredRole.role}</span>:{" "}
          {hoveredRole.count} firms ({hoveredRole.pct.toFixed(1)}% of recorded companies)
        </div>
      ) : null}
    </section>
  );
}
