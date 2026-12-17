import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Search, ShieldCheck, Zap } from "lucide-react";
import { sccsApi } from "../../api/client";
import type {
  CompanyDetailData,
  CompanySummaryItem,
  CriticalityDetailData,
  ResilienceSummaryData,
  VulnerabilityDetailData,
} from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { MetricReadout } from "../common/KpiCard";
import { ScientificDisclaimer } from "../common/ScientificDisclaimer";
import { StatusBadge } from "../common/StatusBadge";

interface CompanyInspectorViewProps {
  companyId: string;
  onSelectCompany: (companyId: string) => void;
  onSimulateCompany: (companyId: string) => void;
}

export function CompanyInspectorView({
  companyId,
  onSelectCompany,
  onSimulateCompany,
}: CompanyInspectorViewProps) {
  const [directory, setDirectory] = useState<CompanySummaryItem[]>([]);
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<CompanyDetailData | null>(null);
  const [critDetail, setCritDetail] = useState<CriticalityDetailData | null>(null);
  const [vulnDetail, setVulnDetail] = useState<VulnerabilityDetailData | null>(null);
  const [resilience, setResilience] = useState<ResilienceSummaryData | null>(null);
  const [loadedKey, setLoadedKey] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    sccsApi
      .getCompanies({ page: 1, page_size: 250, sort_by: "company_name" }, controller.signal)
      .then((res) => setDirectory(res.data ?? []))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    Promise.all([
      sccsApi.getCompanyDetail(companyId, controller.signal),
      sccsApi.getCriticalityDetail(companyId, controller.signal),
      sccsApi.getVulnerabilityDetail(companyId, controller.signal),
      sccsApi.getCompanyResilience(companyId, controller.signal),
    ])
      .then(([compRes, critRes, vulnRes, resRes]) => {
        if (!active) return;
        setDetail(compRes.data);
        setCritDetail(critRes.data);
        setVulnDetail(vulnRes.data);
        setResilience(resRes.data);
        setLoadedKey(companyId);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active || (err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load company intelligence.");
        setLoadedKey(companyId);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [companyId]);

  const filteredDirectory = search.trim()
    ? directory.filter(
        (c) =>
          c.company_name.toLowerCase().includes(search.trim().toLowerCase()) ||
          c.company_id.toLowerCase().includes(search.trim().toLowerCase())
      )
    : directory;

  const isLoading = loadedKey !== companyId && !error;

  return (
    <div className="flex flex-col gap-5">
      <ScientificDisclaimer />

      {/* Selector Bar */}
      <section aria-label="Company Selection Bar" className="rounded-xl border border-seam bg-carbon p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                size={14}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8B9BB4]"
              />
              <input
                aria-label="Filter company selector"
                placeholder="Filter 250 companies..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="min-h-9 rounded-md border border-seam-strong bg-basalt pl-8 pr-3 text-xs text-slate-100 placeholder:text-[#8B9BB4]"
              />
            </div>

            <label htmlFor="inspector-select" className="sr-only">
              Select company to inspect
            </label>
            <select
              id="inspector-select"
              value={companyId}
              onChange={(e) => onSelectCompany(e.target.value)}
              className="min-h-9 min-w-60 rounded-md border border-seam-strong bg-basalt px-3 text-xs text-slate-100"
            >
              {filteredDirectory.map((c) => (
                <option key={c.company_id} value={c.company_id}>
                  {c.company_name} ({c.company_id}) — In:{c.in_degree} / Out:{c.out_degree}
                </option>
              ))}
            </select>
          </div>

          {detail ? (
            <button
              type="button"
              onClick={() => onSimulateCompany(detail.company_id)}
              className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-teal-400 px-4 py-1.5 text-xs font-semibold text-abyss hover:bg-teal-300"
            >
              <Zap size={14} aria-hidden="true" />
              <span>Simulate {detail.company_name} Disruption</span>
            </button>
          ) : null}
        </div>
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs text-rose-200"
        >
          {error}
        </div>
      ) : isLoading || !detail ? (
        <div className="h-64 animate-pulse rounded-xl border border-seam bg-carbon" />
      ) : (
        <>
          {/* Profile Header & Badges */}
          <section className="rounded-xl border border-seam bg-carbon p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-teal-400/35 bg-teal-400/12 px-2.5 py-0.5 font-mono text-xs text-teal-300">
                    {detail.company_id}
                  </span>
                  {detail.network_metrics.structural_role ? (
                    <StatusBadge label={detail.network_metrics.structural_role} variant="teal" />
                  ) : null}
                  {critDetail ? <StatusBadge label={`Crit: ${critDetail.criticality_category}`} variant="amber" /> : null}
                  {vulnDetail ? <StatusBadge label={`Vuln: ${vulnDetail.vulnerability_category}`} variant="crimson" /> : null}
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold text-slate-100">
                  {detail.company_name}
                </h2>
                <p className="mt-1 text-xs text-[#8B9BB4]">
                  Sector: {detail.sector ?? "Unknown"} • Country: {detail.country ?? "—"} • Segment:{" "}
                  {detail.segment ?? "—"} • WCC: {detail.network_metrics.component_id ?? "—"} (
                  {detail.network_metrics.component_size ?? 1} firms)
                </p>
              </div>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricReadout
              label="Criticality Score"
              value={critDetail?.supplier_criticality_score.toFixed(2) ?? "0.00"}
              hint={`Rank #${critDetail?.criticality_rank ?? "—"} • ${critDetail?.downstream_reachable_count ?? 0} reachable`}
              tone="amber"
            />
            <MetricReadout
              label="Vulnerability Score"
              value={vulnDetail?.structural_vulnerability_score.toFixed(2) ?? "0.00"}
              hint={`Rank #${vulnDetail?.vulnerability_rank ?? "—"} • ${vulnDetail?.unbuffered_exposure_count ?? 0} unbuffered exposures`}
              tone="crimson"
            />
            <MetricReadout
              label="Downstream Cascade Reach"
              value={resilience?.total_downstream_reachable ?? 0}
              hint={`Direct Tier 1: ${resilience?.total_direct_customers ?? 0} • Depth: ${resilience?.maximum_cascade_depth ?? 0}`}
              tone="teal"
            />
            <MetricReadout
              label="Downstream Resilience"
              value={`${resilience?.structural_resilience_percentage ?? 0}%`}
              hint={`${resilience?.companies_with_unaffected_suppliers ?? 0} buffered / ${resilience?.companies_without_unaffected_suppliers ?? 0} unbuffered`}
              icon={<ShieldCheck size={16} />}
              tone="emerald"
            />
          </section>

          {/* Weighted Decompositions */}
          {critDetail && vulnDetail ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <HorizontalBarChart
                title="Criticality Score Component Contributions"
                subtitle={critDetail.criticality_explanation}
                maxValue={35}
                items={[
                  {
                    id: "c_reach",
                    label: "Downstream Reach (0.30)",
                    value: critDetail.contrib_downstream_reach,
                    color: "#2DD4BF",
                  },
                  {
                    id: "c_unbuf",
                    label: "Unbuffered Downstream (0.25)",
                    value: critDetail.contrib_non_resilient_downstream,
                    color: "#F43F5E",
                  },
                  {
                    id: "c_pr",
                    label: "Reverse PageRank (0.20)",
                    value: critDetail.contrib_reverse_pagerank,
                    color: "#10B981",
                  },
                  {
                    id: "c_betw",
                    label: "Betweenness Centrality (0.15)",
                    value: critDetail.contrib_betweenness,
                    color: "#F59E0B",
                  },
                  {
                    id: "c_depth",
                    label: "Cascade Depth (0.10)",
                    value: critDetail.contrib_cascade_depth,
                    color: "#818CF8",
                  },
                ]}
              />

              <HorizontalBarChart
                title="Structural Vulnerability Contributions"
                subtitle={vulnDetail.vulnerability_explanation}
                maxValue={35}
                items={[
                  {
                    id: "v_unbuf",
                    label: "Unbuffered Upstream Freq (0.35)",
                    value: vulnDetail.contrib_unbuffered_exposure,
                    color: "#F43F5E",
                  },
                  {
                    id: "v_conc",
                    label: "Supplier Concentration 1/k (0.25)",
                    value: vulnDetail.contrib_supplier_concentration,
                    color: "#F59E0B",
                  },
                  {
                    id: "v_up",
                    label: "Upstream Exposure Freq (0.20)",
                    value: vulnDetail.contrib_upstream_exposure,
                    color: "#2DD4BF",
                  },
                  {
                    id: "v_crit",
                    label: "Criticality Spillover (0.20)",
                    value: vulnDetail.contrib_criticality_spillover,
                    color: "#818CF8",
                  },
                ]}
              />
            </div>
          ) : null}

          {/* Neighbors Lists */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-seam bg-carbon p-4">
              <div className="mb-3 flex items-center gap-2">
                <ArrowDownRight size={15} aria-hidden="true" className="text-teal-300" />
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Recorded Direct Suppliers ({detail.recorded_suppliers_count})
                </h3>
              </div>
              {detail.recorded_suppliers.length === 0 ? (
                <p className="text-xs text-[#8B9BB4]">None recorded (source node).</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {detail.recorded_suppliers.map((s) => (
                    <button
                      key={s.company_id}
                      type="button"
                      onClick={() => onSelectCompany(s.company_id)}
                      className="rounded-md border border-seam-strong bg-basalt px-2.5 py-1.5 text-xs text-slate-200 hover:border-teal-400/50 hover:text-teal-200"
                    >
                      {s.company_name}{" "}
                      <span className="font-mono text-[#8B9BB4]">({s.company_id})</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-seam bg-carbon p-4">
              <div className="mb-3 flex items-center gap-2">
                <ArrowUpRight size={15} aria-hidden="true" className="text-amber-300" />
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Recorded Direct Customers ({detail.recorded_customers_count})
                </h3>
              </div>
              {detail.recorded_customers.length === 0 ? (
                <p className="text-xs text-[#8B9BB4]">None recorded (sink node).</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {detail.recorded_customers.map((c) => (
                    <button
                      key={c.company_id}
                      type="button"
                      onClick={() => onSelectCompany(c.company_id)}
                      className="rounded-md border border-seam-strong bg-basalt px-2.5 py-1.5 text-xs text-slate-200 hover:border-teal-400/50 hover:text-teal-200"
                    >
                      {c.company_name}{" "}
                      <span className="font-mono text-[#8B9BB4]">({c.company_id})</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
