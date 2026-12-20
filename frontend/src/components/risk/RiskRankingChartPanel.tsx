import { useState } from "react";
import { Award, Table } from "lucide-react";

export interface RiskRankingBarItem {
  id: string;
  rank: number;
  name: string;
  subLabel: string;
  score: number;
  category: string;
  barColor: string;
}

interface RiskRankingChartPanelProps {
  title: string;
  formula: string;
  items: RiskRankingBarItem[];
  selectedId?: string | null;
  onSelect: (companyId: string) => void;
}

export function RiskRankingChartPanel({
  title,
  formula,
  items,
  selectedId,
  onSelect,
}: RiskRankingChartPanelProps) {
  const [showTable, setShowTable] = useState(false);

  return (
    <section
      aria-label={title}
      className="nb-panel flex h-full min-w-0 flex-col gap-3.5 p-4 sm:p-5"
    >
      <header className="flex items-start justify-between gap-3 border-b-2 border-[var(--ink)] pb-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Award size={15} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
            <h2 className="font-display m-0 text-sm font-bold tracking-[0.01em] text-[var(--ink)] sm:text-base">
              {title}
            </h2>
          </div>
          <p className="mt-1 mb-0 font-mono text-[11px] leading-relaxed text-[var(--ink-soft)]">
            {formula}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          aria-pressed={showTable}
          className="nb-button inline-flex h-8 shrink-0 items-center gap-1.5 !bg-[var(--surface)] px-2.5 text-xs hover:!bg-[var(--accent)]"
        >
          <Table size={14} className="text-[var(--ink)]" aria-hidden="true" />
          <span>{showTable ? "Bar view" : "Table view"}</span>
        </button>
      </header>

      {items.length === 0 ? (
        <div className="nb-well flex flex-1 items-center justify-center p-6 text-xs text-[var(--ink-muted)]">
          No ranked companies match the active filter criteria.
        </div>
      ) : showTable ? (
        <div className="nb-well flex-1 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold uppercase tracking-wide text-[var(--ink)]">
                <th className="px-3 py-2">Rank</th>
                <th className="px-3 py-2">Company</th>
                <th className="px-3 py-2 text-right">Score</th>
                <th className="px-3 py-2">Category</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ink)]/20 bg-[var(--surface)]">
              {items.map((item) => (
                <tr
                  key={item.id}
                  className={
                    selectedId === item.id
                      ? "bg-[var(--surface-alt)]"
                      : "transition-colors hover:bg-[var(--surface-alt)]"
                  }
                >
                  <td className="px-3 py-2 font-mono text-[var(--ink-muted)]">#{item.rank}</td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => onSelect(item.id)}
                      className="text-left font-semibold text-[var(--ink)] underline decoration-[var(--accent-2)] decoration-2 underline-offset-4 hover:bg-[var(--accent)]"
                    >
                      {item.name}
                    </button>
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-[var(--ink)]">
                    {item.score.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-[var(--ink-soft)]">{item.category}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-1.5">
          {items.map((item) => {
            const pct = Math.max(2, Math.min(100, item.score));
            const isSelected = selectedId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`grid w-full grid-cols-[minmax(120px,180px)_minmax(0,1fr)_52px] items-center gap-3 border-2 px-2.5 py-2 text-left transition-colors ${
                  isSelected
                    ? "border-[var(--ink)] bg-[var(--accent)]"
                    : "border-transparent bg-[var(--surface-alt)] hover:border-[var(--ink)]"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold text-[var(--ink)]">
                      #{item.rank}
                    </span>
                    <span className="truncate text-xs font-semibold text-[var(--ink)]" title={item.name}>
                      {item.name}
                    </span>
                  </div>
                  <div className="truncate font-mono text-[10px] text-[var(--ink-soft)]">{item.subLabel}</div>
                </div>

                <div className="h-[14px] w-full overflow-hidden border-2 border-[var(--ink)] bg-[var(--paper)]">
                  <div
                    className="h-full border-r-2 border-[var(--ink)] transition-[width] duration-300"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: item.barColor,
                    }}
                  />
                </div>

                <span className="text-right font-mono text-xs font-bold tabular-nums text-[var(--ink)]">
                  {item.score.toFixed(2)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
