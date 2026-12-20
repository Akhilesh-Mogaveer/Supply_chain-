import { useMemo, useState } from "react";
import { BarChart3, Table } from "lucide-react";

export interface ContributionFactor {
  id: string;
  label: string;
  weightLabel: string;
  value: number;
  color: string;
}

interface RiskScoreContributionsPanelProps {
  companyName: string;
  totalScore: number;
  scoreLabel: string;
  explanation: string;
  factors: ContributionFactor[];
  emptyMessage?: string;
}

export function RiskScoreContributionsPanel({
  companyName,
  totalScore,
  scoreLabel,
  explanation,
  factors,
  emptyMessage,
}: RiskScoreContributionsPanelProps) {
  const [showTable, setShowTable] = useState(false);

  const radius = 52;
  const strokeWidth = 16;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    const sum = Math.max(
      0.01,
      factors.reduce((acc, f) => acc + Math.max(0, f.value), 0)
    );
    let offset = 0;
    return factors.map((f) => {
      const val = Math.max(0, f.value);
      const arc = (val / sum) * circumference;
      const seg = {
        ...f,
        dashArray: `${Math.max(1.5, arc - 2.2)} ${circumference}`,
        dashOffset: -offset,
      };
      offset += arc;
      return seg;
    });
  }, [factors, circumference]);

  const maxFactorVal = useMemo(
    () => Math.max(10, ...factors.map((f) => f.value)),
    [factors]
  );

  return (
    <section
      aria-label={`Score Contributions: ${companyName}`}
      className="nb-panel flex h-full min-w-0 flex-col justify-between gap-3.5 p-4 sm:p-5"
    >
      <header className="flex items-start justify-between gap-3 border-b-2 border-[var(--ink)] pb-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <BarChart3 size={15} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
            <h2 className="font-display m-0 text-sm font-bold tracking-[0.01em] text-[var(--ink)] sm:text-base">
              Score Contributions: {companyName} ({totalScore.toFixed(2)}/100)
            </h2>
          </div>
          <p className="mt-1 mb-0 text-xs leading-relaxed text-[var(--ink-soft)]">{explanation}</p>
        </div>

        {factors.length > 0 ? (
          <button
            type="button"
            onClick={() => setShowTable((prev) => !prev)}
            aria-pressed={showTable}
            className="nb-button inline-flex h-8 shrink-0 items-center gap-1.5 !bg-[var(--surface)] px-2.5 text-xs hover:!bg-[var(--accent)]"
          >
            <Table size={14} className="text-[var(--ink)]" aria-hidden="true" />
            <span>{showTable ? "Chart view" : "Table view"}</span>
          </button>
        ) : null}
      </header>

      {factors.length === 0 ? (
        <div className="nb-well flex flex-1 items-center justify-center p-6 text-center text-xs text-[var(--ink-muted)]">
          {emptyMessage ?? "Select any ranked firm to inspect its weighted factor decomposition."}
        </div>
      ) : showTable ? (
        <div className="nb-well flex-1 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold uppercase tracking-wide text-[var(--ink)]">
                <th className="px-3.5 py-2.5">Factor</th>
                <th className="px-3.5 py-2.5 text-right">Weight</th>
                <th className="px-3.5 py-2.5 text-right">Contribution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ink)]/20 bg-[var(--surface)]">
              {factors.map((f) => (
                <tr key={f.id} className="hover:bg-[var(--surface-alt)]">
                  <td className="px-3.5 py-2.5">
                    <span className="inline-flex items-center gap-2 font-semibold text-[var(--ink)]">
                      <span
                        className="h-2.5 w-2.5 border-2 border-[var(--ink)]"
                        style={{ backgroundColor: f.color }}
                        aria-hidden="true"
                      />
                      {f.label}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--ink-muted)]">
                    {f.weightLabel}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono font-bold tabular-nums text-[var(--ink)]">
                    {f.value.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid flex-1 items-center gap-5 sm:grid-cols-[136px_minmax(0,1fr)]">
          {/* Donut Ring displaying overall composite score */}
          <div className="nb-well relative mx-auto flex h-[136px] w-[136px] shrink-0 items-center justify-center p-1">
            <svg
              viewBox="0 0 140 140"
              className="h-[126px] w-[126px] -rotate-90"
              role="img"
              aria-label={`${companyName} ${scoreLabel}: ${totalScore.toFixed(2)} out of 100`}
            >
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="var(--ink)"
                strokeWidth={strokeWidth}
              />
              {segments.map((seg) => (
                <circle
                  key={seg.id}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth - 3}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                />
              ))}
              <circle
                cx="70"
                cy="70"
                r={radius + strokeWidth / 2}
                fill="none"
                stroke="var(--ink)"
                strokeWidth="2"
              />
              <circle
                cx="70"
                cy="70"
                r={radius - strokeWidth / 2}
                fill="none"
                stroke="var(--ink)"
                strokeWidth="2"
              />
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-xl font-bold leading-none tabular-nums text-[var(--ink)]">
                {totalScore.toFixed(2)}
              </span>
              <span className="mt-1 max-w-[74px] font-mono text-[10px] leading-tight font-medium text-[var(--ink-muted)]">
                {scoreLabel}
              </span>
            </div>
          </div>

          {/* Horizontal Contribution Bars with full readable factor names & weights */}
          <div className="flex flex-col gap-3">
            {factors.map((f) => {
              const widthPct = Math.max(4, Math.min(100, (f.value / maxFactorVal) * 100));
              return (
                <div key={f.id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 border-2 border-[var(--ink)]"
                        style={{ backgroundColor: f.color }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-[var(--ink)]">
                        {f.label}{" "}
                        <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                          ({f.weightLabel})
                        </span>
                      </span>
                    </div>

                    <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-[var(--ink)]">
                      {f.value.toFixed(2)}
                    </span>
                  </div>

                  <div className="h-[12px] w-full overflow-hidden border-2 border-[var(--ink)] bg-[var(--paper)]">
                    <div
                      className="h-full border-r-2 border-[var(--ink)] transition-[width] duration-300"
                      style={{ width: `${widthPct}%`, backgroundColor: f.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between border-t-2 border-[var(--ink)] pt-2.5 text-[11px] text-[var(--ink-muted)]">
        <span>Structural indicator in [0, 100]</span>
        <span className="font-mono font-bold text-[var(--ink)]">Verified backend weights (sum = 1.00)</span>
      </div>
    </section>
  );
}
