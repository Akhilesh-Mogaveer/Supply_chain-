import { useState } from "react";
import { Award, Table } from "lucide-react";
import { SUPPLYSIGHT_ASSETS } from "../../constants/assets";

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
      className="executive-panel executive-panel-gold relative flex h-full min-w-0 flex-col gap-3.5 overflow-hidden rounded-xl p-4 sm:p-5"
    >
      <img
        src={SUPPLYSIGHT_ASSETS.analytics.riskProtection}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-16 w-40 object-cover opacity-35"
        style={{
          maskImage: "linear-gradient(to left, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.22) 45%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(to left, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.22) 45%, transparent 100%)",
        }}
      />

      <header className="relative z-10 flex items-start justify-between gap-3 border-b border-[#1A335C]/90 pb-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Award size={15} className="shrink-0 text-[#E5B84B]" aria-hidden="true" />
            <h2 className="font-industrial m-0 text-sm font-semibold tracking-[0.02em] text-[#F8F4EA] sm:text-base">
              {title}
            </h2>
          </div>
          <p className="mt-1 mb-0 font-mono text-[11px] leading-relaxed text-[#E5B84B]/90">
            {formula}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          aria-pressed={showTable}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-[#284C85] bg-[#061020] px-2.5 text-xs font-medium text-[#DDE6F3] transition-colors hover:border-[#E5B84B] hover:text-white"
        >
          <Table size={14} className="text-[#E5B84B]" aria-hidden="true" />
          <span>{showTable ? "Bar view" : "Table view"}</span>
        </button>
      </header>

      {items.length === 0 ? (
        <div className="relative z-10 flex flex-1 items-center justify-center rounded-lg border border-[#1A335C]/70 bg-[#050C18]/60 p-6 text-xs text-[#879AB8]">
          No ranked companies match the active filter criteria.
        </div>
      ) : showTable ? (
        <div className="relative z-10 flex-1 overflow-x-auto rounded-lg border border-[#1A335C] bg-[#050C18]/75">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#1A335C] bg-[#071326] text-[11px] font-semibold text-[#E5B84B]">
                <th className="px-3 py-2">Rank</th>
                <th className="px-3 py-2">Company</th>
                <th className="px-3 py-2 text-right">Score</th>
                <th className="px-3 py-2">Category</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A335C]/70">
              {items.map((item) => (
                <tr
                  key={item.id}
                  className={
                    selectedId === item.id
                      ? "bg-[#E5B84B]/12"
                      : "transition-colors hover:bg-sky-400/[0.05]"
                  }
                >
                  <td className="px-3 py-2 font-mono text-[#879AB8]">#{item.rank}</td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => onSelect(item.id)}
                      className="text-left font-medium text-[#F8F4EA] hover:text-[#E5B84B]"
                    >
                      {item.name}
                    </button>
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-[#F8F4EA]">
                    {item.score.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-[#C9D3E5]">{item.category}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative z-10 flex flex-1 flex-col gap-1.5">
          {items.map((item) => {
            const pct = Math.max(2, Math.min(100, item.score));
            const isSelected = selectedId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`grid w-full grid-cols-[minmax(120px,180px)_minmax(0,1fr)_52px] items-center gap-3 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                  isSelected
                    ? "border-[#E5B84B]/60 bg-[#E5B84B]/10"
                    : "border-transparent bg-[#061020]/70 hover:border-[#284C85] hover:bg-[#0B1931]/90"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] font-semibold text-[#E5B84B]">
                      #{item.rank}
                    </span>
                    <span className="truncate text-xs font-medium text-[#F8F4EA]" title={item.name}>
                      {item.name}
                    </span>
                  </div>
                  <div className="truncate text-[10px] text-[#879AB8]">{item.subLabel}</div>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#050C18]">
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: item.barColor,
                    }}
                  />
                </div>

                <span className="text-right font-mono text-xs font-semibold tabular-nums text-[#F8F4EA]">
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
