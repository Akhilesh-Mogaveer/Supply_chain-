import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  CriticalityDetailData,
  CriticalityItem,
  VulnerabilityItem,
} from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { ErrorState, LoadingSkeleton } from "../common/AsyncStates";
import { ScientificDisclaimer } from "../common/ScientificDisclaimer";
import { StatusBadge } from "../common/StatusBadge";
import { TablePagination } from "../common/TablePagination";

interface RiskIntelligenceViewProps {
  onInspectCompany: (companyId: string) => void;
}

export function RiskIntelligenceView({ onInspectCompany }: RiskIntelligenceViewProps) {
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
        setCritItems(clist);
        setVulnItems(vulnRes.data ?? []);
        setError(null);
        setLoading(false);
        if (clist.length > 0 && !selectedCritDetail) {
          void sccsApi
            .getCriticalityDetail(clist[0].company_id, controller.signal)
            .then((d) => {
              if (active) setSelectedCritDetail(d.data);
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
  }, [search, riskCategory, activeOnly, singleSupplierOnly]);

  const loadCriticalityBreakdown = (cid: string) => {
    void sccsApi
      .getCriticalityDetail(cid)
      .then((res) => setSelectedCritDetail(res.data))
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

  return (
    <div className="flex flex-col gap-5">
      <ScientificDisclaimer note="Phase 5 Criticality and Structural Vulnerability scores in [0, 100] reflect graph reach, centrality, and equal-weight supplier concentration proxies (1 / in_degree)—never failure probabilities or empirical spend shares." />

      <section aria-label="Risk Intelligence Filters" className="rounded-lg border border-seam bg-carbon px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1.5 rounded-lg border border-seam bg-basalt p-1" role="tablist" aria-label="Risk analysis focus">
            <button
              type="button"
              role="tab"
              aria-selected={subTab === "criticality"}
              onClick={() => setSubTab("criticality")}
              className={`h-8 rounded-md px-3 text-xs font-medium transition-colors ${
                subTab === "criticality"
                  ? "bg-[#D99B38] text-[#120D08]"
                  : "text-[#CBB897] hover:text-slate-100"
              }`}
            >
              Supplier Criticality ({critItems.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === "vulnerability"}
              onClick={() => setSubTab("vulnerability")}
              className={`h-8 rounded-md px-3 text-xs font-medium transition-colors ${
                subTab === "vulnerability"
                  ? "bg-[#D99B38] text-[#120D08]"
                  : "text-[#CBB897] hover:text-slate-100"
              }`}
            >
              Structural Vulnerability ({vulnItems.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                size={15}
                strokeWidth={1.5}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                aria-label="Search suppliers"
                placeholder="Search companies"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCritPage(1);
                  setVulnPage(1);
                }}
                className="h-9 rounded-lg border border-seam-strong bg-basalt pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-400"
              />
            </div>

            <select
              aria-label="Filter by risk category"
              value={riskCategory}
              onChange={(e) => {
                setRiskCategory(e.target.value);
                setCritPage(1);
                setVulnPage(1);
              }}
              className="h-9 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100"
            >
              <option value="">All categories</option>
              <option value="Critical">Critical (&ge;60)</option>
              <option value="High">High (40–60)</option>
              <option value="Moderate">Moderate (20–40)</option>
              <option value="Low">Low (&gt;0–20)</option>
            </select>

            <select
              aria-label="Sort rankings"
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value as "desc" | "asc");
                setCritPage(1);
                setVulnPage(1);
              }}
              className="h-9 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100"
            >
              <option value="desc">Rank: Highest first</option>
              <option value="asc">Rank: Lowest first</option>
            </select>

            {subTab === "criticality" ? (
              <label className="inline-flex items-center gap-2 text-xs text-[#CBB897]">
                <input
                  type="checkbox"
                  checked={activeOnly}
                  onChange={(e) => {
                    setActiveOnly(e.target.checked);
                    setCritPage(1);
                  }}
                />
                Active suppliers only
              </label>
            ) : (
              <label className="inline-flex items-center gap-2 text-xs text-[#CBB897]">
                <input
                  type="checkbox"
                  checked={singleSupplierOnly}
                  onChange={(e) => {
                    setSingleSupplierOnly(e.target.checked);
                    setVulnPage(1);
                  }}
                />
                Single recorded supplier only
              </label>
            )}
          </div>
        </div>
      </section>

      {error ? (
        <ErrorState title="Risk intelligence unavailable" message={error} />
      ) : loading ? (
        <LoadingSkeleton rows={5} label="Loading Phase 5 criticality and vulnerability indices..." />
      ) : subTab === "criticality" ? (
        <>
          <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
            <HorizontalBarChart
              title="Criticality score ranking"
              subtitle="C_crit = 100 * (0.30 Reach + 0.25 Unbuffered + 0.20 RevPR + 0.15 Betw + 0.10 Depth)"
              items={critItems.slice(0, 12).map((c) => ({
                id: c.company_id,
                label: `#${c.criticality_rank} ${c.company_name}`,
                subLabel: `${c.out_degree} direct · ${c.downstream_reachable_count} reachable`,
                value: c.supplier_criticality_score,
                category: c.criticality_category,
                color:
                  c.criticality_category === "Critical"
                    ? "#E5484D"
                    : c.criticality_category === "High"
                    ? "#E5A03D"
                    : "#38BDF8",
              }))}
              maxValue={100}
              selectedId={selectedCritDetail?.company_id}
              onSelect={(item) => loadCriticalityBreakdown(item.id)}
            />

            {selectedCritDetail ? (
              <HorizontalBarChart
                title={`Score Contributions: ${selectedCritDetail.company_name} (${selectedCritDetail.supplier_criticality_score.toFixed(2)}/100)`}
                subtitle={selectedCritDetail.criticality_explanation}
                maxValue={35}
                items={[
                  {
                    id: "reach",
                    label: "Downstream Reach (0.30)",
                    value: selectedCritDetail.contrib_downstream_reach,
                    color: "#38BDF8",
                  },
                  {
                    id: "unbuf",
                    label: "Non-Resilient Downstream (0.25)",
                    value: selectedCritDetail.contrib_non_resilient_downstream,
                    color: "#E5484D",
                  },
                  {
                    id: "pr",
                    label: "Reverse PageRank Influence (0.20)",
                    value: selectedCritDetail.contrib_reverse_pagerank,
                    color: "#3DD68C",
                  },
                  {
                    id: "betw",
                    label: "Chokepoint Betweenness (0.15)",
                    value: selectedCritDetail.contrib_betweenness,
                    color: "#E5A03D",
                  },
                  {
                    id: "depth",
                    label: "Max Cascade Depth (0.10)",
                    value: selectedCritDetail.contrib_cascade_depth,
                    color: "#94A3B8",
                  },
                ]}
              />
            ) : null}
          </div>

          <section aria-label="Supplier Criticality Ranking Table" className="flex flex-col gap-3 rounded-lg border border-seam bg-carbon p-5">
            <div className="overflow-x-auto rounded-lg border border-seam">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-seam bg-basalt text-xs text-slate-400">
                    <th className="px-3 py-2.5 font-medium">Rank</th>
                    <th className="px-3 py-2.5 font-medium">Supplier</th>
                    <th className="px-3 py-2.5 font-medium">Score</th>
                    <th className="px-3 py-2.5 font-medium">Category</th>
                    <th className="px-3 py-2.5 font-medium">Out</th>
                    <th className="px-3 py-2.5 font-medium">Reachable</th>
                    <th className="px-3 py-2.5 font-medium">Depth</th>
                    <th className="px-3 py-2.5 font-medium">Unbuffered</th>
                    <th className="px-3 py-2.5 font-medium">Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-seam/60">
                  {pagedCritItems.map((c) => (
                    <tr
                      key={c.company_id}
                      className={
                        selectedCritDetail?.company_id === c.company_id
                          ? "bg-white/[0.06]"
                          : "hover:bg-white/[0.02]"
                      }
                    >
                      <td className="px-3 py-2.5 font-mono tabular-nums text-slate-400">
                        #{c.criticality_rank}
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            loadCriticalityBreakdown(c.company_id);
                            onInspectCompany(c.company_id);
                          }}
                          className="font-medium text-slate-100 underline decoration-white/20 underline-offset-4 transition-colors hover:text-[#F5B841] hover:decoration-[#D99B38]"
                        >
                          {c.company_name}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 font-mono font-medium tabular-nums text-slate-100">
                        {c.supplier_criticality_score.toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge label={c.criticality_category} />
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums">{c.out_degree}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums">
                        {c.downstream_reachable_count} ({c.downstream_reachability_pct.toFixed(1)}%)
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums">{c.max_cascade_depth}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums">{c.non_resilient_downstream_count}</td>
                      <td className="max-w-sm px-3 py-2.5 text-[#CBB897]">
                        {c.criticality_explanation}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <TablePagination
              page={safeCritPage}
              pageSize={10}
              totalItems={sortedCritItems.length}
              onPageChange={setCritPage}
              entityLabel="suppliers"
            />
          </section>
        </>
      ) : (
        <section aria-label="Structural Vulnerability Ranking Table" className="flex flex-col gap-3 rounded-lg border border-seam bg-carbon p-5">
          <div>
            <h3 className="font-display text-sm font-medium text-slate-100">
              Structural vulnerability ranking
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Ranks upstream exposure frequency, inverse recorded supplier concentration (1 / in_degree), and systemic spillover
            </p>
          </div>
          <div className="overflow-x-auto rounded-lg border border-seam">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-seam bg-basalt text-xs text-slate-400">
                  <th className="px-3 py-2.5 font-medium">Rank</th>
                  <th className="px-3 py-2.5 font-medium">Company</th>
                  <th className="px-3 py-2.5 font-medium">Score</th>
                  <th className="px-3 py-2.5 font-medium">Category</th>
                  <th className="px-3 py-2.5 font-medium">In-degree</th>
                  <th className="px-3 py-2.5 font-medium">Concentration</th>
                  <th className="px-3 py-2.5 font-medium">Upstream exp</th>
                  <th className="px-3 py-2.5 font-medium">Unbuffered exp</th>
                  <th className="px-3 py-2.5 font-medium">Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-seam/60">
                {pagedVulnItems.map((v) => (
                  <tr key={v.company_id} className="hover:bg-white/[0.02]">
                    <td className="px-3 py-2.5 font-mono tabular-nums text-slate-400">
                      #{v.vulnerability_rank}
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => onInspectCompany(v.company_id)}
                        className="font-medium text-slate-100 underline decoration-white/20 underline-offset-4 transition-colors hover:text-[#F5B841] hover:decoration-[#D99B38]"
                      >
                        {v.company_name}
                      </button>
                    </td>
                    <td className="px-3 py-2.5 font-mono font-medium tabular-nums text-slate-100">
                      {v.structural_vulnerability_score.toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge label={v.vulnerability_category} />
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">{v.in_degree}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">
                      {v.supplier_concentration_index.toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">{v.upstream_exposure_count}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">{v.unbuffered_exposure_count}</td>
                    <td className="max-w-sm px-3 py-2.5 text-[#CBB897]">
                      {v.vulnerability_explanation}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <TablePagination
            page={safeVulnPage}
            pageSize={10}
            totalItems={sortedVulnItems.length}
            onPageChange={setVulnPage}
            entityLabel="companies"
          />
        </section>
      )}
    </div>
  );
}
