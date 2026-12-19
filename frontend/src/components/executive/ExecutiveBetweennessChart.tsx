import { useMemo, useState } from "react";
import { Award, Table } from "lucide-react";
import type { GraphNodeItem, NetworkSummaryData } from "../../types/sccs";

interface BetweennessRow {
  company_id: string;
  company_name: string;
  betweenness_centrality: number;
  in_degree?: number;
  out_degree?: number;
}

interface ExecutiveBetweennessChartProps {
  summary: NetworkSummaryData | null;
  graphNodes: GraphNodeItem[];
  selectedCompanyId: string | null;
  onSelectCompany: (companyId: string) => void;
}

function asNumber(val: unknown): number {
  return typeof val === "number" && Number.isFinite(val) ? val : 0;
}

export function ExecutiveBetweennessChart({
  summary,
  graphNodes,
  selectedCompanyId,
  onSelectCompany,
}: ExecutiveBetweennessChartProps) {
  const [showTable, setShowTable] = useState(false);

  const rows: BetweennessRow[] = useMemo(() => {
    const summaryRows = summary?.top_10_betweenness_centrality ?? [];
    if (summaryRows.length > 0) {
      return summaryRows
        .map((r) => ({
          company_id: String(r.company_id ?? ""),
          company_name: String(r.company_name ?? r.company_id ?? ""),
          betweenness_centrality: asNumber(r.betweenness_centrality),
          in_degree: typeof r.in_degree === "number" ? r.in_degree : undefined,
          out_degree: typeof r.out_degree === "number" ? r.out_degree : undefined,
        }))
        .filter((r) => r.company_id)
        .slice(0, 10);
    }

    return [...graphNodes]
      .filter((n) => (n.betweenness_centrality ?? 0) > 0)
      .sort(
        (a, b) =>
          (b.betweenness_centrality ?? 0) - (a.betweenness_centrality ?? 0) ||
          b.total_degree - a.total_degree
      )
      .slice(0, 10)
      .map((n) => ({
        company_id: n.company_id,
        company_name: n.company_name,
        betweenness_centrality: n.betweenness_centrality ?? 0,
        in_degree: n.in_degree,
        out_degree: n.out_degree,
      }));
  }, [summary, graphNodes]);

  const maxBetw = useMemo(
    () => Math.max(0.0001, ...rows.map((r) => r.betweenness_centrality)),
    [rows]
  );

  return (
    <section
      aria-label="Top Companies by Betweenness Centrality"
      className="executive-panel executive-panel-gold flex h-full min-w-0 flex-col justify-between gap-3 rounded-xl p-4 sm:p-5"
    >
      <header className="flex items-start justify-between gap-2 border-b border-[#1A335C]/90 pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Award size={15} className="shrink-0 text-[#E5B84B]" aria-hidden="true" />
            <h2 className="m-0 text-sm font-semibold tracking-tight text-[#F8F4EA]">
              Top Companies by Betweenness Centrality
            </h2>
          </div>
          <p className="mt-1 mb-0 text-xs text-[#879AB8]">
            Shortest-path intermediation bottlenecks across directed tiers
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          aria-pressed={showTable}
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-[#284C85] bg-[#081326] px-2 text-[11px] font-medium text-[#C9D3E5] transition-colors hover:border-[#E5B84B]/70 hover:text-[#F8F4EA]"
        >
          <Table size={13} className="text-[#E5B84B]" aria-hidden="true" />
          <span>{showTable ? "Chart" : "Table"}</span>
        </button>
      </header>

      {rows.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-[#1A335C]/60 bg-[#050C18]/60 p-6 text-xs text-[#879AB8]">
          No non-zero betweenness centrality metrics available.
        </div>
      ) : showTable ? (
        <div className="flex-1 overflow-x-auto rounded-lg border border-[#1A335C] bg-[#060F1F]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#1A335C] text-[11px] text-[#879AB8]">
                <th className="px-3 py-2 font-medium">#</th>
                <th className="px-3 py-2 font-medium">Company</th>
                <th className="px-3 py-2 text-right font-medium">Betweenness</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A335C]/60">
              {rows.map((row, idx) => (
                <tr
                  key={row.company_id}
                  className={
                    selectedCompanyId === row.company_id
                      ? "bg-[#E5B84B]/12"
                      : "hover:bg-sky-400/[0.05]"
                  }
                >
                  <td className="px-3 py-2 font-mono text-[11px] text-[#879AB8]">{idx + 1}</td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => onSelectCompany(row.company_id)}
                      className="text-left font-medium text-[#F8F4EA] hover:text-[#E5B84B]"
                    >
                      {row.company_name}
                    </button>
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-[#E5B84B]">
                    {row.betweenness_centrality.toFixed(6)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative flex flex-1 flex-col justify-between gap-2 rounded-lg border border-[#1A335C]/70 bg-[#050C18]/65 p-3">
          {/* Subtle vertical reference gridlines */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-3 left-[128px] right-16 grid grid-cols-4"
          >
            {[0, 1, 2, 3].map((col) => (
              <div key={col} className="border-r border-dashed border-sky-400/12" />
            ))}
          </div>

          <div className="relative z-10 flex flex-col gap-1.5">
            {rows.map((row) => {
              const widthPct = Math.max(4, (row.betweenness_centrality / maxBetw) * 100);
              const isSelected = selectedCompanyId === row.company_id;
              return (
                <button
                  key={row.company_id}
                  type="button"
                  onClick={() => onSelectCompany(row.company_id)}
                  title={`${row.company_name} (${row.company_id}): ${row.betweenness_centrality.toFixed(6)}`}
                  className={`group grid grid-cols-[110px_minmax(0,1fr)_56px] items-center gap-2.5 rounded-md px-1.5 py-1.5 text-left transition-colors ${
                    isSelected
                      ? "bg-[#E5B84B]/12 ring-1 ring-[#E5B84B]/50"
                      : "hover:bg-sky-400/[0.06]"
                  }`}
                >
                  <span className="truncate text-xs font-medium text-[#DDE6F3] group-hover:text-[#F8F4EA]">
                    {row.company_name}
                  </span>

                  <div className="h-3 w-full overflow-hidden rounded-sm bg-[#0B1931]">
                    <div
                      className="h-full rounded-sm transition-[width] duration-300"
                      style={{
                        width: `${widthPct}%`,
                        background:
                          "linear-gradient(90deg, rgba(180, 128, 36, 0.92) 0%, rgba(229, 184, 75, 0.98) 65%, rgba(250, 217, 120, 1) 100%)",
                      }}
                    />
                  </div>

                  <span className="text-right font-mono text-[11px] font-medium tabular-nums text-[#E5B84B]">
                    {row.betweenness_centrality.toFixed(4)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
