import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Crosshair,
  GitFork,
  Layers,
  Search,
  Share2,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";
import { sccsApi } from "../../api/client";
import { NB_RISK_COLORS, NB_THEME } from "../../constants/theme";
import type {
  CompanyDetailData,
  CompanySummaryItem,
  CriticalityDetailData,
  ResilienceSummaryData,
  VulnerabilityDetailData,
} from "../../types/sccs";
import { HorizontalBarChart } from "../charts/HorizontalBarChart";
import { MetricReadout } from "../common/KpiCard";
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
    <div className="flex flex-col gap-4 text-[var(--ink)]">
      {/* Selector Bar */}
      <section
        aria-label="Company Selection Bar"
        className="nb-panel px-4 py-3 sm:px-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
              <Search
                size={15}
                strokeWidth={1.8}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <input
                aria-label="Filter company selector"
                placeholder="Search companies..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="nb-input h-9 w-full pl-9 pr-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
              />
            </div>

            <label htmlFor="inspector-select" className="sr-only">
              Select company to inspect
            </label>
            <select
              id="inspector-select"
              value={companyId}
              onChange={(e) => onSelectCompany(e.target.value)}
              className="nb-input h-9 w-full px-3 text-xs text-[var(--ink)] sm:w-auto sm:min-w-64"
            >
              {filteredDirectory.map((c) => (
                <option key={c.company_id} value={c.company_id}>
                  {c.company_name} ({c.company_id}) — In: {c.in_degree} / Out: {c.out_degree}
                </option>
              ))}
            </select>
          </div>

          {detail ? (
            <button
              type="button"
              onClick={() => onSimulateCompany(detail.company_id)}
              className="nb-button inline-flex h-9 shrink-0 items-center gap-2 px-4 text-xs"
            >
              <Zap size={15} strokeWidth={1.8} aria-hidden="true" />
              <span>Simulate {detail.company_name} Disruption</span>
            </button>
          ) : null}
        </div>
      </section>

      {error ? (
        <div
          role="alert"
          className="border-2 border-[var(--ink)] border-l-[6px] border-l-[var(--risk-critical)] bg-[var(--surface-alt)] px-4 py-3 text-xs font-semibold text-[var(--ink)]"
        >
          {error}
        </div>
      ) : isLoading || !detail ? (
        <div className="nb-panel h-64 bg-[var(--surface-alt)]" />
      ) : (
        <>
          {/* Profile Identity Banner */}
          <section
            aria-label="Company Identity Overview"
            className="nb-panel p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-[4px] border-2 border-[var(--ink)] bg-[var(--surface-alt)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--ink)]">
                    {detail.company_id}
                  </span>
                  {detail.network_metrics.structural_role ? (
                    <StatusBadge label={detail.network_metrics.structural_role} variant="teal" />
                  ) : null}
                  {critDetail ? (
                    <StatusBadge label={`Crit: ${critDetail.criticality_category}`} variant="amber" />
                  ) : null}
                  {vulnDetail ? (
                    <StatusBadge
                      label={`Vuln: ${vulnDetail.vulnerability_category}`}
                      variant="crimson"
                    />
                  ) : null}
                </div>
                <h2 className="mt-2.5 mb-0 font-[family-name:var(--font-display)] text-2xl font-bold tracking-[-0.02em] text-[var(--ink)] sm:text-3xl">
                  {detail.company_name}
                </h2>
                <p className="mt-1.5 mb-0 text-xs text-[var(--ink-soft)]">
                  Sector: <span className="font-semibold text-[var(--ink)]">{detail.sector ?? "Unknown"}</span> ·
                  Country: <span className="font-semibold text-[var(--ink)]">{detail.country ?? "—"}</span> · Segment:{" "}
                  <span className="font-semibold text-[var(--ink)]">{detail.segment ?? "—"}</span> · WCC:{" "}
                  <span className="font-mono font-semibold text-[var(--ink)]">
                    {detail.network_metrics.component_id ?? "—"}
                  </span>{" "}
                  ({detail.network_metrics.component_size ?? 1} firms)
                </p>
              </div>
            </div>
          </section>

          {/* 4 KPI Cards with Large Illuminated Icons & Subtle Horizon Glow */}
          <section
            aria-label="Company Metrics Summary"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <MetricReadout
              label="Criticality Score"
              value={critDetail?.supplier_criticality_score.toFixed(2) ?? "0.00"}
              hint={`Rank #${critDetail?.criticality_rank ?? "—"} · ${critDetail?.downstream_reachable_count ?? 0} reachable`}
              icon={<Crosshair size={22} strokeWidth={1.7} aria-hidden="true" />}
              accentColor="gold"
              iconSize="lg"
              layout="label-top"
            />
            <MetricReadout
              label="Vulnerability Score"
              value={vulnDetail?.structural_vulnerability_score.toFixed(2) ?? "0.00"}
              hint={`Rank #${vulnDetail?.vulnerability_rank ?? "—"} · ${vulnDetail?.unbuffered_exposure_count ?? 0} unbuffered exposures`}
              tone="crimson"
              icon={<AlertTriangle size={22} strokeWidth={1.7} aria-hidden="true" />}
              accentColor="gold"
              iconSize="lg"
              layout="label-top"
            />
            <MetricReadout
              label="Downstream Cascade Reach"
              value={resilience?.total_downstream_reachable ?? 0}
              hint={`Direct Tier 1: ${resilience?.total_direct_customers ?? 0} · Depth: ${resilience?.maximum_cascade_depth ?? 0}`}
              icon={<Share2 size={22} strokeWidth={1.7} aria-hidden="true" />}
              accentColor="gold"
              iconSize="lg"
              layout="label-top"
            />
            <MetricReadout
              label="Downstream Resilience"
              value={`${resilience?.structural_resilience_percentage ?? 0}%`}
              hint={`${resilience?.companies_with_unaffected_suppliers ?? 0} buffered · ${resilience?.companies_without_unaffected_suppliers ?? 0} unbuffered`}
              tone="emerald"
              icon={<ShieldCheck size={22} strokeWidth={1.7} aria-hidden="true" />}
              accentColor="emerald"
              iconSize="lg"
              layout="label-top"
            />
          </section>

          {/* Two Side-by-Side Contribution Panels */}
          {critDetail && vulnDetail ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <HorizontalBarChart
                title="Criticality Score Component Contributions"
                subtitle={critDetail.criticality_explanation}
                maxValue={35}
                variant="executive"
                icon={<BarChart3 size={16} strokeWidth={1.7} aria-hidden="true" />}
                items={[
                  {
                    id: "c_reach",
                    label: "Downstream Reach (0.30)",
                    value: critDetail.contrib_downstream_reach,
                    color: NB_RISK_COLORS.moderate,
                  },
                  {
                    id: "c_unbuf",
                    label: "Unbuffered Downstream (0.25)",
                    value: critDetail.contrib_non_resilient_downstream,
                    color: NB_RISK_COLORS.critical,
                  },
                  {
                    id: "c_pr",
                    label: "Reverse PageRank (0.20)",
                    value: critDetail.contrib_reverse_pagerank,
                    color: NB_RISK_COLORS.low,
                  },
                  {
                    id: "c_betw",
                    label: "Betweenness Centrality (0.15)",
                    value: critDetail.contrib_betweenness,
                    color: NB_RISK_COLORS.high,
                  },
                  {
                    id: "c_depth",
                    label: "Cascade Depth (0.10)",
                    value: critDetail.contrib_cascade_depth,
                    color: NB_THEME.accent2,
                  },
                ]}
              />

              <HorizontalBarChart
                title="Structural Vulnerability Contributions"
                subtitle={vulnDetail.vulnerability_explanation}
                maxValue={35}
                variant="executive"
                icon={<Layers size={16} strokeWidth={1.7} aria-hidden="true" />}
                items={[
                  {
                    id: "v_unbuf",
                    label: "Unbuffered Upstream Freq (0.35)",
                    value: vulnDetail.contrib_unbuffered_exposure,
                    color: NB_RISK_COLORS.critical,
                  },
                  {
                    id: "v_conc",
                    label: "Supplier Concentration 1/k (0.25)",
                    value: vulnDetail.contrib_supplier_concentration,
                    color: NB_RISK_COLORS.high,
                  },
                  {
                    id: "v_up",
                    label: "Upstream Exposure Freq (0.20)",
                    value: vulnDetail.contrib_upstream_exposure,
                    color: NB_RISK_COLORS.moderate,
                  },
                  {
                    id: "v_crit",
                    label: "Criticality Spillover (0.20)",
                    value: vulnDetail.contrib_criticality_spillover,
                    color: NB_THEME.accent2,
                  },
                ]}
              />
            </div>
          ) : null}

          {/* Two Bottom Panels — Recorded Direct Suppliers & Customers */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section
              aria-label="Recorded Direct Suppliers"
              className="nb-panel p-5"
            >
              <div className="mb-3.5 flex items-center gap-2 border-b-2 border-[var(--ink)] pb-2.5">
                <GitFork size={16} strokeWidth={1.8} aria-hidden="true" className="text-[var(--ink)]" />
                <h3 className="font-display m-0 text-sm font-bold tracking-[0.01em] text-[var(--ink)] sm:text-base">
                  Recorded Direct Suppliers ({detail.recorded_suppliers_count})
                </h3>
              </div>
              {detail.recorded_suppliers.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">None recorded (source node)</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {detail.recorded_suppliers.map((s) => (
                    <button
                      key={s.company_id}
                      type="button"
                      onClick={() => onSelectCompany(s.company_id)}
                      className="nb-button !bg-[var(--surface)] px-3 py-1.5 text-xs hover:!bg-[var(--accent)]"
                    >
                      {s.company_name}{" "}
                      <span className="font-mono text-[var(--ink-muted)]">({s.company_id})</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section
              aria-label="Recorded Direct Customers"
              className="nb-panel p-5"
            >
              <div className="mb-3.5 flex items-center gap-2 border-b-2 border-[var(--ink)] pb-2.5">
                <Users size={16} strokeWidth={1.8} aria-hidden="true" className="text-[var(--ink)]" />
                <h3 className="font-display m-0 text-sm font-bold tracking-[0.01em] text-[var(--ink)] sm:text-base">
                  Recorded Direct Customers ({detail.recorded_customers_count})
                </h3>
              </div>
              {detail.recorded_customers.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">None recorded (sink node)</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {detail.recorded_customers.map((c) => (
                    <button
                      key={c.company_id}
                      type="button"
                      onClick={() => onSelectCompany(c.company_id)}
                      className="nb-button !bg-[var(--surface)] px-3 py-1.5 text-xs hover:!bg-[var(--accent)]"
                    >
                      {c.company_name}{" "}
                      <span className="font-mono text-[var(--ink-muted)]">({c.company_id})</span>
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
