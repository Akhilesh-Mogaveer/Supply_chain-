import { useEffect, useMemo, useState } from "react";
import { Info } from "lucide-react";
import { sccsApi } from "../../api/client";
import {
  NB_RISK_COLORS,
  NB_THEME,
  getRiskCategoryColor,
} from "../../constants/theme";
import type {
  CriticalityDetailData,
  CriticalityItem,
  VulnerabilityDetailData,
  VulnerabilityItem,
} from "../../types/sccs";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { StatusBadge } from "../common/StatusBadge";
import { TablePagination } from "../common/TablePagination";
import { RiskFilterToolbar } from "../risk/RiskFilterToolbar";
import { RiskRankingChartPanel } from "../risk/RiskRankingChartPanel";
import { RiskScoreContributionsPanel } from "../risk/RiskScoreContributionsPanel";

interface RiskIntelligenceViewProps {
  onInspectCompany: (companyId: string) => void;
  refreshTick?: number;
  onDataRefreshed?: (ts: Date) => void;
}

function categoryBarColor(category: string): string {
  return getRiskCategoryColor(category);
}

export function RiskIntelligenceView({
  onInspectCompany,
  refreshTick = 0,
  onDataRefreshed,
}: RiskIntelligenceViewProps) {
  const [subTab, setSubTab] = useState<"criticality" | "vulnerability">("criticality");
  const [search, setSearch] = useState("");
  const [riskCategory, setRiskCategory] = useState("");
  const [activeOnly, setActiveOnly] = useState(true);
  const [singleSupplierOnly, setSingleSupplierOnly] = useState(false);

  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [critPage, setCritPage] = useState(1);
  const [vulnPage, setVulnPage] = useState(1);

  const [critItems, setCritItems] = useState<CriticalityItem[]>([]);
  const [selectedCritDetail, setSelectedCritDetail] = useState<CriticalityDetailData | null>(null);
  const [vulnItems, setVulnItems] = useState<VulnerabilityItem[]>([]);
  const [selectedVulnDetail, setSelectedVulnDetail] = useState<VulnerabilityDetailData | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    Promise.all([
      sccsApi.getCriticalityRankings(
        {
          search: search.trim() || undefined,
          risk_category: riskCategory || undefined,
          active_suppliers_only: activeOnly,
          page: 1,
          page_size: 250,
        },
        controller.signal
      ),
      sccsApi.getVulnerabilityRankings(
        {
          search: search.trim() || undefined,
          risk_category: riskCategory || undefined,
          single_supplier_only: singleSupplierOnly ? true : undefined,
          page: 1,
          page_size: 250,
        },
        controller.signal
      ),
    ])
      .then(([critRes, vulnRes]) => {
        if (!active) return;
        const clist = critRes.data ?? [];
        const vlist = vulnRes.data ?? [];
        setCritItems(clist);
        setVulnItems(vlist);
        setError(null);
        setLoading(false);
        onDataRefreshed?.(new Date());

        if (clist.length > 0 && !selectedCritDetail) {
          void sccsApi
            .getCriticalityDetail(clist[0].company_id, controller.signal)
            .then((d) => {
              if (active) setSelectedCritDetail(d.data);
            })
            .catch(() => {});
        }
        if (vlist.length > 0 && !selectedVulnDetail) {
          void sccsApi
            .getVulnerabilityDetail(vlist[0].company_id, controller.signal)
            .then((d) => {
              if (active) setSelectedVulnDetail(d.data);
            })
            .catch(() => {});
        }
      })
      .catch((err: unknown) => {
        if (!active || (err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load risk intelligence.");
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, riskCategory, activeOnly, singleSupplierOnly, refreshTick]);

  const loadCriticalityBreakdown = (cid: string) => {
    void sccsApi
      .getCriticalityDetail(cid)
      .then((res) => setSelectedCritDetail(res.data))
      .catch(() => {});
  };

  const loadVulnerabilityBreakdown = (cid: string) => {
    void sccsApi
      .getVulnerabilityDetail(cid)
      .then((res) => setSelectedVulnDetail(res.data))
      .catch(() => {});
  };

  const sortedCritItems = useMemo(
    () => (sortOrder === "asc" ? [...critItems].reverse() : critItems),
    [critItems, sortOrder]
  );
  const sortedVulnItems = useMemo(
    () => (sortOrder === "asc" ? [...vulnItems].reverse() : vulnItems),
    [vulnItems, sortOrder]
  );

  const critTotalPages = Math.max(1, Math.ceil(sortedCritItems.length / 10));
  const safeCritPage = Math.min(Math.max(1, critPage), critTotalPages);
  const pagedCritItems = sortedCritItems.slice((safeCritPage - 1) * 10, safeCritPage * 10);

  const vulnTotalPages = Math.max(1, Math.ceil(sortedVulnItems.length / 10));
  const safeVulnPage = Math.min(Math.max(1, vulnPage), vulnTotalPages);
  const pagedVulnItems = sortedVulnItems.slice((safeVulnPage - 1) * 10, safeVulnPage * 10);

  const activeFallbackVuln = selectedVulnDetail ?? sortedVulnItems[0] ?? null;

  return (
    <div className="flex flex-col gap-4 text-[var(--ink)]">
      {/* SECTION 5 — STRUCTURAL SCOPE BOUNDARY */}
      <aside
        aria-label="Structural Scope Boundary"
        className="nb-panel-alt flex flex-col items-start justify-between gap-2.5 px-4 py-3 text-xs sm:flex-row sm:items-center sm:px-5"
      >
        <div className="flex min-w-0 items-start gap-2.5">
          <Info size={16} className="mt-0.5 shrink-0 text-[var(--ink)]" aria-hidden="true" />
          <p className="m-0 leading-relaxed text-[var(--ink-soft)]">
            <span className="font-bold text-[var(--ink)]">Structural Scope Boundary:</span>{" "}
            Phase 5 Criticality and Structural Vulnerability scores in [0, 100] reflect graph reach,
            centrality, and equal-weight supplier concentration proxies (1 / in_degree)—never
            failure probabilities or empirical spend shares.
          </p>
        </div>
      </aside>

      {/* SECTION 6 — RISK FILTER & CONTROL TOOLBAR */}
      <RiskFilterToolbar
        subTab={subTab}
        onSubTabChange={setSubTab}
        critCount={critItems.length}
        vulnCount={vulnItems.length}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setCritPage(1);
          setVulnPage(1);
        }}
        riskCategory={riskCategory}
        onRiskCategoryChange={(val) => {
          setRiskCategory(val);
          setCritPage(1);
          setVulnPage(1);
        }}
        sortOrder={sortOrder}
        onSortOrderChange={(val) => {
          setSortOrder(val);
          setCritPage(1);
          setVulnPage(1);
        }}
        activeOnly={activeOnly}
        onActiveOnlyChange={(checked) => {
          setActiveOnly(checked);
          setCritPage(1);
        }}
        singleSupplierOnly={singleSupplierOnly}
        onSingleSupplierOnlyChange={(checked) => {
          setSingleSupplierOnly(checked);
          setVulnPage(1);
        }}
      />

      {error ? (
        <ErrorState title="Risk intelligence unavailable" message={error} />
      ) : loading ? (
        <LoadingSkeleton rows={5} label="Loading Phase 5 criticality and vulnerability indices..." />
      ) : subTab === "criticality" ? (
        <>
          {/* SECTION 7 — TWO-COLUMN CRITICALITY ANALYTICS */}
          <div className="grid items-stretch gap-4 lg:grid-cols-[1.15fr_1fr]">
            <RiskRankingChartPanel
              title="Criticality Score Ranking"
              formula="C_crit = 100 * (0.30 Reach + 0.25 Unbuffered + 0.20 RevPR + 0.15 Betw + 0.10 Depth)"
              items={sortedCritItems.slice(0, 10).map((c) => ({
                id: c.company_id,
                rank: c.criticality_rank,
                name: c.company_name,
                subLabel: `${c.out_degree} direct · ${c.downstream_reachable_count} reachable`,
                score: c.supplier_criticality_score,
                category: c.criticality_category,
                barColor: categoryBarColor(c.criticality_category),
              }))}
              selectedId={selectedCritDetail?.company_id}
              onSelect={(cid) => loadCriticalityBreakdown(cid)}
            />

            <RiskScoreContributionsPanel
              companyName={selectedCritDetail?.company_name ?? "No supplier selected"}
              totalScore={selectedCritDetail?.supplier_criticality_score ?? 0}
              scoreLabel="Criticality Score"
              explanation={
                selectedCritDetail?.criticality_explanation ??
                "Select a supplier from the ranking or directory table to inspect weighted factor contributions."
              }
              factors={
                selectedCritDetail
                  ? [
                      {
                        id: "reach",
                        label: "Downstream Reach",
                        weightLabel: "0.30",
                        value: selectedCritDetail.contrib_downstream_reach,
                        color: NB_RISK_COLORS.moderate,
                      },
                      {
                        id: "unbuf",
                        label: "Non-Resilient Downstream",
                        weightLabel: "0.25",
                        value: selectedCritDetail.contrib_non_resilient_downstream,
                        color: NB_RISK_COLORS.critical,
                      },
                      {
                        id: "pr",
                        label: "Reverse PageRank Influence",
                        weightLabel: "0.20",
                        value: selectedCritDetail.contrib_reverse_pagerank,
                        color: NB_RISK_COLORS.low,
                      },
                      {
                        id: "betw",
                        label: "Chokepoint Betweenness",
                        weightLabel: "0.15",
                        value: selectedCritDetail.contrib_betweenness,
                        color: NB_THEME.accent,
                      },
                      {
                        id: "depth",
                        label: "Max Cascade Depth",
                        weightLabel: "0.10",
                        value: selectedCritDetail.contrib_cascade_depth,
                        color: NB_THEME.accent2,
                      },
                    ]
                  : []
              }
            />
          </div>

          {/* SECTION 8 — SUPPLIER RISK DIRECTORY */}
          <section
            aria-label="Supplier Criticality Ranking Table"
            className="nb-panel flex flex-col gap-3 p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] pb-3">
              <div>
                <h2 className="font-display m-0 text-sm font-bold tracking-[0.01em] text-[var(--ink)] sm:text-base">
                  Supplier Risk Directory
                </h2>
                <p className="mt-0.5 mb-0 text-xs text-[var(--ink-soft)]">
                  Phase 5 explainable structural criticality rankings &amp; cascade reachability
                </p>
              </div>
              <span className="font-mono text-xs font-bold tabular-nums text-[var(--ink)]">
                {sortedCritItems.length} suppliers
              </span>
            </div>

            <div className="nb-panel overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold tracking-wide text-[var(--ink)] uppercase">
                    <th className="px-3.5 py-2.5">Rank</th>
                    <th className="px-3.5 py-2.5">Supplier</th>
                    <th className="px-3.5 py-2.5 text-right">Score</th>
                    <th className="px-3.5 py-2.5">Category</th>
                    <th className="px-3.5 py-2.5 text-right">Out</th>
                    <th className="px-3.5 py-2.5 text-right">Reachable</th>
                    <th className="px-3.5 py-2.5 text-right">Depth</th>
                    <th className="px-3.5 py-2.5 text-right">Unbuffered</th>
                    <th className="px-3.5 py-2.5">Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ink)]/20">
                  {pagedCritItems.map((c) => {
                    const isSelected = selectedCritDetail?.company_id === c.company_id;
                    return (
                      <tr
                        key={c.company_id}
                        className={
                          isSelected
                            ? "bg-[var(--surface-alt)]"
                            : "transition-colors hover:bg-[var(--surface-alt)]"
                        }
                      >
                        <td className="px-3.5 py-2.5 font-mono tabular-nums text-[var(--ink-muted)]">
                          #{c.criticality_rank}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              loadCriticalityBreakdown(c.company_id);
                              onInspectCompany(c.company_id);
                            }}
                            className="text-left font-semibold text-[var(--ink)] underline decoration-[var(--accent-2)] decoration-2 underline-offset-4 transition-colors hover:bg-[var(--accent)]"
                          >
                            {c.company_name}
                          </button>
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono font-bold tabular-nums text-[var(--ink)]">
                          {c.supplier_criticality_score.toFixed(2)}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <StatusBadge label={c.criticality_category} showIcon={false} />
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--ink)]">
                          {c.out_degree}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--ink)] whitespace-nowrap">
                          {c.downstream_reachable_count} ({c.downstream_reachability_pct.toFixed(1)}%)
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--ink-soft)]">
                          {c.max_cascade_depth}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--ink-soft)]">
                          {c.non_resilient_downstream_count}
                        </td>
                        <td className="max-w-sm px-3.5 py-2.5 text-[var(--ink-soft)]">
                          {c.criticality_explanation}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <TablePagination
              page={safeCritPage}
              pageSize={10}
              totalItems={sortedCritItems.length}
              onPageChange={setCritPage}
              entityLabel="suppliers"
              variant="executive"
            />
          </section>
        </>
      ) : (
        <>
          {/* SECTION 9 — TWO-COLUMN STRUCTURAL VULNERABILITY ANALYTICS */}
          <div className="grid items-stretch gap-4 lg:grid-cols-[1.15fr_1fr]">
            <RiskRankingChartPanel
              title="Structural Vulnerability Ranking"
              formula="V_struct = 100 * (0.35 UnbufExp + 0.25 Conc(1/in_deg) + 0.20 UpExp + 0.20 Crit)"
              items={sortedVulnItems.slice(0, 10).map((v) => ({
                id: v.company_id,
                rank: v.vulnerability_rank,
                name: v.company_name,
                subLabel: `${v.in_degree} suppliers · Conc ${v.supplier_concentration_index.toFixed(2)}`,
                score: v.structural_vulnerability_score,
                category: v.vulnerability_category,
                barColor: categoryBarColor(v.vulnerability_category),
              }))}
              selectedId={activeFallbackVuln?.company_id}
              onSelect={(cid) => loadVulnerabilityBreakdown(cid)}
            />

            <RiskScoreContributionsPanel
              companyName={activeFallbackVuln?.company_name ?? "No company selected"}
              totalScore={activeFallbackVuln?.structural_vulnerability_score ?? 0}
              scoreLabel="Vulnerability Score"
              explanation={
                activeFallbackVuln?.vulnerability_explanation ??
                "Select a firm from the ranking or directory table to inspect upstream dependency decomposition."
              }
              emptyMessage="Detailed vulnerability factor decomposition unavailable for this item."
              factors={
                selectedVulnDetail
                  ? [
                      {
                        id: "v-unbuf",
                        label: "Unbuffered Exposure",
                        weightLabel: "0.35",
                        value: selectedVulnDetail.contrib_unbuffered_exposure,
                        color: NB_RISK_COLORS.critical,
                      },
                      {
                        id: "v-conc",
                        label: "Supplier Concentration Proxy",
                        weightLabel: "0.25",
                        value: selectedVulnDetail.contrib_supplier_concentration,
                        color: NB_THEME.accent,
                      },
                      {
                        id: "v-up",
                        label: "Upstream Exposure",
                        weightLabel: "0.20",
                        value: selectedVulnDetail.contrib_upstream_exposure,
                        color: NB_RISK_COLORS.moderate,
                      },
                      {
                        id: "v-crit",
                        label: "Criticality Spillover",
                        weightLabel: "0.20",
                        value: selectedVulnDetail.contrib_criticality_spillover,
                        color: NB_THEME.accent2,
                      },
                    ]
                  : []
              }
            />
          </div>

          {/* STRUCTURAL VULNERABILITY DIRECTORY TABLE */}
          <section
            aria-label="Structural Vulnerability Ranking Table"
            className="nb-panel flex flex-col gap-3 p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ink)] pb-3">
              <div>
                <h2 className="font-display m-0 text-sm font-bold tracking-[0.01em] text-[var(--ink)] sm:text-base">
                  Structural Vulnerability Directory
                </h2>
                <p className="mt-0.5 mb-0 text-xs text-[var(--ink-soft)]">
                  Ranks upstream exposure frequency, inverse recorded supplier concentration (1 /
                  in_degree), and criticality spillover
                </p>
              </div>
              <span className="font-mono text-xs font-bold tabular-nums text-[var(--ink)]">
                {sortedVulnItems.length} companies
              </span>
            </div>

            <div className="nb-panel overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-[var(--ink)] bg-[var(--accent)] text-[11px] font-bold tracking-wide text-[var(--ink)] uppercase">
                    <th className="px-3.5 py-2.5">Rank</th>
                    <th className="px-3.5 py-2.5">Company</th>
                    <th className="px-3.5 py-2.5 text-right">Score</th>
                    <th className="px-3.5 py-2.5">Category</th>
                    <th className="px-3.5 py-2.5 text-right">In-degree</th>
                    <th className="px-3.5 py-2.5 text-right">Concentration</th>
                    <th className="px-3.5 py-2.5 text-right">Upstream exp</th>
                    <th className="px-3.5 py-2.5 text-right">Unbuffered exp</th>
                    <th className="px-3.5 py-2.5">Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ink)]/20">
                  {pagedVulnItems.map((v) => {
                    const isSelected = selectedVulnDetail?.company_id === v.company_id;
                    return (
                      <tr
                        key={v.company_id}
                        className={
                          isSelected
                            ? "bg-[var(--surface-alt)]"
                            : "transition-colors hover:bg-[var(--surface-alt)]"
                        }
                      >
                        <td className="px-3.5 py-2.5 font-mono tabular-nums text-[var(--ink-muted)]">
                          #{v.vulnerability_rank}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              loadVulnerabilityBreakdown(v.company_id);
                              onInspectCompany(v.company_id);
                            }}
                            className="text-left font-semibold text-[var(--ink)] underline decoration-[var(--accent-2)] decoration-2 underline-offset-4 transition-colors hover:bg-[var(--accent)]"
                          >
                            {v.company_name}
                          </button>
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono font-bold tabular-nums text-[var(--ink)]">
                          {v.structural_vulnerability_score.toFixed(2)}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <StatusBadge label={v.vulnerability_category} showIcon={false} />
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--ink)]">
                          {v.in_degree}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--ink)]">
                          {v.supplier_concentration_index.toFixed(2)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--ink-soft)]">
                          {v.upstream_exposure_count}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--ink-soft)]">
                          {v.unbuffered_exposure_count}
                        </td>
                        <td className="max-w-sm px-3.5 py-2.5 text-[var(--ink-soft)]">
                          {v.vulnerability_explanation}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <TablePagination
              page={safeVulnPage}
              pageSize={10}
              totalItems={sortedVulnItems.length}
              onPageChange={setVulnPage}
              entityLabel="companies"
              variant="executive"
            />
          </section>
        </>
      )}
    </div>
  );
}
