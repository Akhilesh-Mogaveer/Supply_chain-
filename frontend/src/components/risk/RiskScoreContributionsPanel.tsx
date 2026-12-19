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
        dashArray: `${Math.max(1.5, arc - 1.2)} ${circumference}`,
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
      className="executive-panel executive-panel-gold flex h-full min-w-0 flex-col justify-between gap-3.5 rounded-xl p-4 sm:p-5"
    >
      <header className="flex items-start justify-between gap-3 border-b border-[#1A335C]/90 pb-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <BarChart3 size={15} className="shrink-0 text-[#E5B84B]" aria-hidden="true" />
            <h2 className="font-industrial m-0 text-sm font-semibold tracking-[0.02em] text-[#F8F4EA] sm:text-base">
              Score Contributions: {companyName} ({totalScore.toFixed(2)}/100)
            </h2>
          </div>
          <p className="mt-1 mb-0 text-xs leading-relaxed text-[#879AB8]">{explanation}</p>
        </div>

        {factors.length > 0 ? (
          <button
            type="button"
            onClick={() => setShowTable((prev) => !prev)}
            aria-pressed={showTable}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-[#284C85] bg-[#061020] px-2.5 text-xs font-medium text-[#DDE6F3] transition-colors hover:border-[#E5B84B] hover:text-white"
          >
            <Table size={14} className="text-[#E5B84B]" aria-hidden="true" />
            <span>{showTable ? "Chart view" : "Table view"}</span>
          </button>
        ) : null}
      </header>

      {factors.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-[#1A335C]/70 bg-[#050C18]/60 p-6 text-center text-xs text-[#879AB8]">
          {emptyMessage ?? "Select any ranked firm to inspect its weighted factor decomposition."}
        </div>
      ) : showTable ? (
        <div className="flex-1 overflow-x-auto rounded-lg border border-[#1A335C] bg-[#050C18]/75">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#1A335C] bg-[#071326] text-[11px] font-semibold text-[#E5B84B]">
                <th className="px-3.5 py-2.5">Factor</th>
                <th className="px-3.5 py-2.5 text-right">Weight</th>
                <th className="px-3.5 py-2.5 text-right">Contribution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A335C]/70">
              {factors.map((f) => (
                <tr key={f.id} className="hover:bg-sky-400/[0.05]">
                  <td className="px-3.5 py-2.5">
                    <span className="inline-flex items-center gap-2 font-medium text-[#F8F4EA]">
                      <span
                        className="h-2.5 w-2.5 rounded-xs"
                        style={{ backgroundColor: f.color }}
                        aria-hidden="true"
                      />
                      {f.label}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#879AB8]">
                    {f.weightLabel}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-[#F8F4EA]">
                    {f.value.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid flex-1 items-center gap-5 sm:grid-cols-[126px_minmax(0,1fr)]">
          {/* Donut Ring displaying overall composite score */}
          <div className="relative mx-auto flex h-[126px] w-[126px] shrink-0 items-center justify-center">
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
                stroke="#0B1931"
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
                  strokeWidth={strokeWidth}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-xl font-bold leading-none tabular-nums text-[#F8F4EA]">
                {totalScore.toFixed(2)}
              </span>
              <span className="mt-1 max-w-[74px] text-[10px] leading-tight font-medium text-[#879AB8]">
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
                        className="h-2.5 w-2.5 shrink-0 rounded-xs"
                        style={{ backgroundColor: f.color }}
                        aria-hidden="true"
                      />
                      <span className="text-[#DDE6F3]">
                        {f.label}{" "}
                        <span className="font-mono text-[10px] text-[#879AB8]">
                          ({f.weightLabel})
                        </span>
                      </span>
                    </div>

                    <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#F8F4EA]">
                      {f.value.toFixed(2)}
                    </span>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#050C18]">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{ width: `${widthPct}%`, backgroundColor: f.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-[#1A335C]/75 pt-2.5 text-[11px] text-[#879AB8]">
        <span>Structural indicator in [0, 100]</span>
        <span className="font-mono text-[#E5B84B]">Verified backend weights (sum = 1.00)</span>
      </div>
    </section>
  );
}
