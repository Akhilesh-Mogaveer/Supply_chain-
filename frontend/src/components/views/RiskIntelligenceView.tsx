import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  CriticalityDetailData,
  CriticalityItem,
  VulnerabilityItem,
} from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { ScientificDisclaimer } from "../common/ScientificDisclaimer";
import { StatusBadge } from "../common/StatusBadge";

interface RiskIntelligenceViewProps {
  onInspectCompany: (companyId: string) => void;
}

export function RiskIntelligenceView({ onInspectCompany }: RiskIntelligenceViewProps) {
  const [subTab, setSubTab] = useState<"criticality" | "vulnerability">("criticality");
  const [search, setSearch] = useState("");
  const [riskCategory, setRiskCategory] = useState("");
  const [activeOnly, setActiveOnly] = useState(true);
  const [singleSupplierOnly, setSingleSupplierOnly] = useState(false);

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
          page_size: 45,
        },
        controller.signal
      ),
      sccsApi.getVulnerabilityRankings(
        {
          search: search.trim() || undefined,
          risk_category: riskCategory || undefined,
          single_supplier_only: singleSupplierOnly ? true : undefined,
          page: 1,
          page_size: 45,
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

  return (
    <div className="flex flex-col gap-5">
      <ScientificDisclaimer note="Phase 5 Criticality and Structural Vulnerability scores in [0, 100] reflect graph reach, centrality, and equal-weight supplier concentration proxies (1 / in_degree)—never failure probabilities or empirical spend shares." />

      <section aria-label="Risk Intelligence Filters" className="rounded-xl border border-seam bg-carbon p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2" role="tablist" aria-label="Risk analysis focus">
            <button
              type="button"
              role="tab"
              aria-selected={subTab === "criticality"}
              onClick={() => setSubTab("criticality")}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                subTab === "criticality"
                  ? "border-teal-400/50 bg-teal-400 text-abyss"
                  : "border-seam-strong bg-basalt text-slate-200"
              }`}
            >
              Supplier Criticality ({critItems.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === "vulnerability"}
              onClick={() => setSubTab("vulnerability")}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                subTab === "vulnerability"
                  ? "border-teal-400/50 bg-teal-400 text-abyss"
                  : "border-seam-strong bg-basalt text-slate-200"
              }`}
            >
              Structural Vulnerability ({vulnItems.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                size={14}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8B9BB4]"
              />
              <input
                aria-label="Search suppliers"
                placeholder="Search company..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="min-h-9 rounded-md border border-seam-strong bg-basalt pl-8 pr-3 text-xs text-slate-100 placeholder:text-[#8B9BB4]"
              />
            </div>

            <select
              aria-label="Filter by risk category"
              value={riskCategory}
              onChange={(e) => setRiskCategory(e.target.value)}
              className="min-h-9 rounded-md border border-seam-strong bg-basalt px-3 text-xs text-slate-100"
            >
              <option value="">All Categories</option>
              <option value="Critical">Critical (&ge;60)</option>
              <option value="High">High (40–60)</option>
              <option value="Moderate">Moderate (20–40)</option>
              <option value="Low">Low (&gt;0–20)</option>
            </select>

            {subTab === "criticality" ? (
              <label className="inline-flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={activeOnly}
                  onChange={(e) => setActiveOnly(e.target.checked)}
                />
                Active suppliers only
              </label>
            ) : (
              <label className="inline-flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={singleSupplierOnly}
                  onChange={(e) => setSingleSupplierOnly(e.target.checked)}
                />
                Single recorded supplier only
              </label>
            )}
          </div>
        </div>
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs text-rose-200"
        >
          {error}
        </div>
      ) : loading ? (
        <div className="h-56 animate-pulse rounded-xl border border-seam bg-carbon" />
      ) : subTab === "criticality" ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <HorizontalBarChart
              title="Criticality Score Ranking (Click Bar for Decomposition)"
              subtitle="C_crit = 100 * (0.30 Reach + 0.25 Unbuffered + 0.20 RevPR + 0.15 Betw + 0.10 Depth)"
              items={critItems.slice(0, 12).map((c) => ({
                id: c.company_id,
                label: `#${c.criticality_rank} ${c.company_name}`,
                subLabel: `${c.out_degree} direct • ${c.downstream_reachable_count} reachable`,
                value: c.supplier_criticality_score,
                category: c.criticality_category,
                color:
                  c.criticality_category === "Critical"
                    ? "#F43F5E"
                    : c.criticality_category === "High"
                    ? "#F59E0B"
                    : "#2DD4BF",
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
                    color: "#2DD4BF",
                  },
                  {
                    id: "unbuf",
                    label: "Non-Resilient Downstream (0.25)",
                    value: selectedCritDetail.contrib_non_resilient_downstream,
                    color: "#F43F5E",
                  },
                  {
                    id: "pr",
                    label: "Reverse PageRank Influence (0.20)",
                    value: selectedCritDetail.contrib_reverse_pagerank,
                    color: "#10B981",
                  },
                  {
                    id: "betw",
                    label: "Chokepoint Betweenness (0.15)",
                    value: selectedCritDetail.contrib_betweenness,
                    color: "#F59E0B",
                  },
                  {
                    id: "depth",
                    label: "Max Cascade Depth (0.10)",
                    value: selectedCritDetail.contrib_cascade_depth,
                    color: "#818CF8",
                  },
                ]}
              />
            ) : null}
          </div>

          <section className="rounded-xl border border-seam bg-carbon p-4">
            <div className="overflow-x-auto rounded-lg border border-seam">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-seam bg-basalt text-[11px] uppercase tracking-wider text-[#8B9BB4]">
                    <th className="px-3 py-2">Rank</th>
                    <th className="px-3 py-2">Supplier</th>
                    <th className="px-3 py-2">Score</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2">Out</th>
                    <th className="px-3 py-2">Reachable</th>
                    <th className="px-3 py-2">Depth</th>
                    <th className="px-3 py-2">Unbuffered</th>
                    <th className="px-3 py-2">Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-seam/60">
                  {critItems.map((c) => (
                    <tr
                      key={c.company_id}
                      className={
                        selectedCritDetail?.company_id === c.company_id
                          ? "bg-teal-400/12"
                          : "hover:bg-teal-400/[0.04]"
                      }
                    >
                      <td className="px-3 py-2 font-mono">#{c.criticality_rank}</td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => {
                            loadCriticalityBreakdown(c.company_id);
                            onInspectCompany(c.company_id);
                          }}
                          className="rounded border border-seam-strong bg-basalt px-2 py-0.5 font-semibold text-slate-100 hover:border-teal-400/50"
                        >
                          {c.company_name}
                        </button>
                      </td>
                      <td className="px-3 py-2 font-mono font-bold tabular-nums text-slate-100">
                        {c.supplier_criticality_score.toFixed(2)}
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge label={c.criticality_category} />
                      </td>
                      <td className="px-3 py-2 font-mono">{c.out_degree}</td>
                      <td className="px-3 py-2 font-mono tabular-nums">
                        {c.downstream_reachable_count} ({c.downstream_reachability_pct.toFixed(1)}%)
                      </td>
                      <td className="px-3 py-2 font-mono">{c.max_cascade_depth}</td>
                      <td className="px-3 py-2 font-mono">{c.non_resilient_downstream_count}</td>
                      <td className="max-w-sm px-3 py-2 text-slate-300">
                        {c.criticality_explanation}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <section className="rounded-xl border border-seam bg-carbon p-4">
          <div className="mb-3">
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Structural Vulnerability Ranking
            </h3>
            <p className="mt-0.5 text-xs text-[#8B9BB4]">
              Ranks upstream exposure frequency, inverse recorded supplier concentration (1 / in_degree), and systemic spillover.
            </p>
          </div>
          <div className="overflow-x-auto rounded-lg border border-seam">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-seam bg-basalt text-[11px] uppercase tracking-wider text-[#8B9BB4]">
                  <th className="px-3 py-2">Rank</th>
                  <th className="px-3 py-2">Company</th>
                  <th className="px-3 py-2">Score</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">In-Degree</th>
                  <th className="px-3 py-2">Concentration</th>
                  <th className="px-3 py-2">Upstream Exp</th>
                  <th className="px-3 py-2">Unbuffered Exp</th>
                  <th className="px-3 py-2">Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-seam/60">
                {vulnItems.map((v) => (
                  <tr key={v.company_id} className="hover:bg-teal-400/[0.04]">
                    <td className="px-3 py-2 font-mono">#{v.vulnerability_rank}</td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => onInspectCompany(v.company_id)}
                        className="rounded border border-seam-strong bg-basalt px-2 py-0.5 font-semibold text-slate-100 hover:border-teal-400/50"
                      >
                        {v.company_name}
                      </button>
                    </td>
                    <td className="px-3 py-2 font-mono font-bold tabular-nums text-slate-100">
                      {v.structural_vulnerability_score.toFixed(2)}
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge label={v.vulnerability_category} />
                    </td>
                    <td className="px-3 py-2 font-mono">{v.in_degree}</td>
                    <td className="px-3 py-2 font-mono tabular-nums">
                      {v.supplier_concentration_index.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 font-mono">{v.upstream_exposure_count}</td>
                    <td className="px-3 py-2 font-mono">{v.unbuffered_exposure_count}</td>
                    <td className="max-w-sm px-3 py-2 text-slate-300">
                      {v.vulnerability_explanation}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
