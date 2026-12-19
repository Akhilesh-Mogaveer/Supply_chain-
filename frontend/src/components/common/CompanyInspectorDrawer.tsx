import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, ShieldAlert, X, Zap } from "lucide-react";
import { sccsApi } from "../../api/client";
import type { CompanyDetailData, ResilienceSummaryData } from "../../types/sccs";
import { StatusBadge } from "./StatusBadge";

interface CompanyInspectorDrawerProps {
  companyId: string | null;
  onClose: () => void;
  onSelectCompany: (companyId: string) => void;
  onSimulateCompany: (companyId: string) => void;
}

export function CompanyInspectorDrawer({
  companyId,
  onClose,
  onSelectCompany,
  onSimulateCompany,
}: CompanyInspectorDrawerProps) {
  const [detail, setDetail] = useState<CompanyDetailData | null>(null);
  const [resilience, setResilience] = useState<ResilienceSummaryData | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!companyId) return;
    const controller = new AbortController();
    let active = true;

    Promise.all([
      sccsApi.getCompanyDetail(companyId, controller.signal),
      sccsApi.getCompanyResilience(companyId, controller.signal),
    ])
      .then(([compRes, resRes]) => {
        if (!active) return;
        setDetail(compRes.data);
        setResilience(resRes.data);
        setLoadedId(companyId);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active || (err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load company profile.");
        setLoadedId(companyId);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [companyId]);

  if (!companyId) return null;
  const isLoading = loadedId !== companyId && !error;

  return (
    <aside
      aria-label="Company Intelligence Inspector Drawer"
      className="flex flex-col gap-4 rounded-lg border border-seam-strong bg-carbon p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="font-mono text-xs text-slate-400">{companyId}</span>
          <h3 className="mt-1 font-display text-base font-medium text-slate-100">
            {isLoading ? "Loading company profile" : detail?.company_name ?? companyId}
          </h3>
          {detail ? (
            <p className="mt-1 text-xs text-slate-400">
              {detail.sector ?? "Unknown sector"} · {detail.country ?? "—"} · {detail.segment ?? "—"}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close company inspector"
          className="grid h-8 w-8 place-items-center rounded-lg border border-seam-strong bg-basalt text-[#A8B5C8] transition-colors duration-150 hover:border-white/25 hover:text-slate-100"
        >
          <X size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2">
          <div className="h-4 w-3/4 animate-pulse rounded bg-graphite" />
          <div className="h-14 w-full animate-pulse rounded bg-graphite" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-graphite" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/12 px-3 py-2 text-xs text-rose-200"
        >
          {error}
        </div>
      ) : detail ? (
        <>
          <div className="flex flex-wrap gap-1.5">
            {detail.network_metrics.structural_role ? (
              <StatusBadge label={detail.network_metrics.structural_role} variant="teal" />
            ) : null}
            {detail.risk_information?.criticality_category ? (
              <StatusBadge
                label={`Crit: ${detail.risk_information.criticality_category}`}
                variant={
                  detail.risk_information.criticality_category === "Critical"
                    ? "crimson"
                    : detail.risk_information.criticality_category === "High"
                    ? "amber"
                    : "teal"
                }
              />
            ) : null}
            {detail.risk_information?.vulnerability_category ? (
              <StatusBadge
                label={`Vuln: ${detail.risk_information.vulnerability_category}`}
                variant={
                  detail.risk_information.vulnerability_category === "Critical"
                    ? "crimson"
                    : detail.risk_information.vulnerability_category === "High"
                    ? "amber"
                    : "emerald"
                }
              />
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => onSimulateCompany(detail.company_id)}
            className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#E5B84B]/80 bg-[#E5B84B] px-4 text-xs font-semibold text-[#061020] transition-colors duration-150 hover:bg-[#F3CA62]"
          >
            <Zap size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Simulate {detail.company_name} disruption</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-seam bg-basalt px-3 py-2.5">
              <div className="text-xs text-slate-400">Suppliers / Customers</div>
              <div className="mt-1 font-mono text-sm font-medium tabular-nums text-slate-100">
                {detail.network_metrics.in_degree} / {detail.network_metrics.out_degree}
              </div>
            </div>
            <div className="rounded-lg border border-seam bg-basalt px-3 py-2.5">
              <div className="text-xs text-slate-400">Betweenness</div>
              <div className="mt-1 font-mono text-sm font-medium tabular-nums text-slate-100">
                {detail.network_metrics.betweenness_centrality?.toFixed(5) ?? "0.00000"}
              </div>
            </div>
            <div className="rounded-lg border border-seam bg-basalt px-3 py-2.5">
              <div className="text-xs text-slate-400">Criticality</div>
              <div className="mt-1 font-mono text-sm font-medium tabular-nums text-slate-100">
                {detail.risk_information?.supplier_criticality_score?.toFixed(2) ?? "0.00"}
              </div>
            </div>
            <div className="rounded-lg border border-seam bg-basalt px-3 py-2.5">
              <div className="text-xs text-slate-400">Vulnerability</div>
              <div className="mt-1 font-mono text-sm font-medium tabular-nums text-slate-100">
                {detail.risk_information?.structural_vulnerability_score?.toFixed(2) ?? "0.00"}
              </div>
            </div>
          </div>

          {resilience ? (
            <div className="rounded-lg border border-seam bg-basalt p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                  <ShieldAlert size={16} strokeWidth={1.5} aria-hidden="true" className="text-slate-400" />
                  Downstream exposure
                </span>
                <span className="font-mono font-medium tabular-nums text-slate-100">
                  {resilience.total_downstream_reachable} firms
                </span>
              </div>
              <div className="mt-1.5 text-slate-400">
                Depth {resilience.maximum_cascade_depth} · Reach {resilience.pct_network_exposed}% ·
                Resilience{" "}
                <span className="font-mono font-medium text-emerald-400">
                  {resilience.structural_resilience_percentage}%
                </span>
              </div>
            </div>
          ) : null}

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#A8B5C8]">
              <ArrowDownRight size={16} strokeWidth={1.5} aria-hidden="true" className="text-slate-400" />
              <span>Recorded suppliers ({detail.recorded_suppliers_count})</span>
            </div>
            {detail.recorded_suppliers.length === 0 ? (
              <p className="m-0 text-xs text-slate-400">None recorded (upstream source node)</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {detail.recorded_suppliers.map((sup) => (
                  <button
                    key={sup.company_id}
                    type="button"
                    onClick={() => onSelectCompany(sup.company_id)}
                    className="rounded-md border border-seam-strong bg-basalt px-2 py-1 text-xs text-slate-200 transition-colors duration-150 hover:border-white/25 hover:text-slate-100"
                  >
                    {sup.company_name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#A8B5C8]">
              <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" className="text-slate-400" />
              <span>Recorded customers ({detail.recorded_customers_count})</span>
            </div>
            {detail.recorded_customers.length === 0 ? (
              <p className="m-0 text-xs text-slate-400">None recorded (downstream sink node)</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {detail.recorded_customers.map((cust) => (
                  <button
                    key={cust.company_id}
                    type="button"
                    onClick={() => onSelectCompany(cust.company_id)}
                    className="rounded-md border border-seam-strong bg-basalt px-2 py-1 text-xs text-slate-200 transition-colors duration-150 hover:border-white/25 hover:text-slate-100"
                  >
                    {cust.company_name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}
    </aside>
  );
}
