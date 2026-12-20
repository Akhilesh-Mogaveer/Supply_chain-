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
      className="nb-panel flex h-full min-w-0 flex-col justify-between gap-3 p-4 sm:p-5"
    >
      <header className="flex items-start justify-between gap-2 border-b-2 border-[var(--ink)] pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Award size={15} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
            <h2 className="font-display m-0 text-sm font-bold tracking-tight text-[var(--ink)]">
              Top Companies by Betweenness Centrality
            </h2>
          </div>
          <p className="mt-1 mb-0 text-xs text-[var(--ink-soft)]">
            Shortest-path intermediation bottlenecks across directed tiers
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          aria-pressed={showTable}
          className="nb-button inline-flex h-8 shrink-0 items-center gap-1.5 !bg-[var(--surface)] px-2.5 text-[11px] hover:!bg-[var(--accent)]"
        >
          <Table size={13} className="text-[var(--ink)]" aria-hidden="true" />
          <span>{showTable ? "Chart" : "Table"}</span>
        </button>
      </header>

      {rows.length === 0 ? (
        <div className="nb-well flex flex-1 items-center justify-center p-6 text-xs text-[var(--ink-muted)]">
          No non-zero betweenness centrality metrics available.
        </div>
      ) : showTable ? (
        <div className="nb-well flex-1 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold uppercase tracking-wide text-[var(--ink)]">
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Company</th>
                <th className="px-3 py-2 text-right">Betweenness</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ink)]/20 bg-[var(--surface)]">
              {rows.map((row, idx) => (
                <tr
                  key={row.company_id}
                  className={
                    selectedCompanyId === row.company_id
                      ? "bg-[var(--surface-alt)]"
                      : "hover:bg-[var(--surface-alt)]"
                  }
                >
                  <td className="px-3 py-2 font-mono text-[11px] text-[var(--ink-muted)]">{idx + 1}</td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => onSelectCompany(row.company_id)}
                      className="text-left font-semibold text-[var(--ink)] underline decoration-[var(--accent-2)] decoration-2 underline-offset-4 hover:bg-[var(--accent)]"
                    >
                      {row.company_name}
                    </button>
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-[var(--ink)]">
                    {row.betweenness_centrality.toFixed(6)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="nb-well relative flex flex-1 flex-col justify-between gap-2 p-3">
          {/* Subtle vertical reference gridlines */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-3 left-[128px] right-16 grid grid-cols-4"
          >
            {[0, 1, 2, 3].map((col) => (
              <div key={col} className="border-r border-dashed border-[var(--ink)]/20" />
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
                  className={`group grid grid-cols-[110px_minmax(0,1fr)_56px] items-center gap-2.5 border-2 px-1.5 py-1.5 text-left transition-colors ${
                    isSelected
                      ? "border-[var(--ink)] bg-[var(--accent)]"
                      : "border-transparent hover:border-[var(--ink)] hover:bg-[var(--surface-alt)]"
                  }`}
                >
                  <span className="truncate text-xs font-semibold text-[var(--ink)]">
                    {row.company_name}
                  </span>

                  <div className="h-[14px] w-full overflow-hidden border-2 border-[var(--ink)] bg-[var(--surface)]">
                    <div
                      className="h-full border-r-2 border-[var(--ink)] bg-[var(--accent)] transition-[width] duration-300"
                      style={{
                        width: `${widthPct}%`,
                      }}
                    />
                  </div>

                  <span className="text-right font-mono text-[11px] font-bold tabular-nums text-[var(--ink)]">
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
