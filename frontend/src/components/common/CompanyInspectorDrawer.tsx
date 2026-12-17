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
      className="flex flex-col gap-3.5 rounded-xl border border-teal-400/35 bg-carbon p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-block rounded-full border border-teal-400/35 bg-teal-400/12 px-2.5 py-0.5 font-mono text-xs text-teal-300">
            {companyId}
          </span>
          <h3 className="mt-2 font-display text-base font-bold text-slate-100">
            {isLoading ? "Loading company profile..." : detail?.company_name ?? companyId}
          </h3>
          {detail ? (
            <p className="mt-0.5 text-xs text-[#8B9BB4]">
              {detail.sector ?? "Unknown sector"} • {detail.country ?? "—"} •{" "}
              {detail.segment ?? "—"}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close company inspector"
          className="grid h-8 w-8 place-items-center rounded-md border border-seam-strong bg-basalt text-slate-300 hover:border-teal-400/50 hover:text-slate-100"
        >
          <X size={15} aria-hidden="true" />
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
            className="inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg bg-teal-400 px-3 py-2 text-xs font-semibold text-abyss hover:bg-teal-300"
          >
            <Zap size={14} aria-hidden="true" />
            <span>Simulate {detail.company_name} Disruption</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-seam bg-basalt px-3 py-2">
              <div className="text-[11px] text-[#8B9BB4]">Suppliers / Customers</div>
              <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-100">
                {detail.network_metrics.in_degree} / {detail.network_metrics.out_degree}
              </div>
            </div>
            <div className="rounded-lg border border-seam bg-basalt px-3 py-2">
              <div className="text-[11px] text-[#8B9BB4]">Betweenness</div>
              <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-100">
                {detail.network_metrics.betweenness_centrality?.toFixed(5) ?? "0.00000"}
              </div>
            </div>
            <div className="rounded-lg border border-seam bg-basalt px-3 py-2">
              <div className="text-[11px] text-[#8B9BB4]">Criticality</div>
              <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-amber-300">
                {detail.risk_information?.supplier_criticality_score?.toFixed(2) ?? "0.00"}
              </div>
            </div>
            <div className="rounded-lg border border-seam bg-basalt px-3 py-2">
              <div className="text-[11px] text-[#8B9BB4]">Vulnerability</div>
              <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-rose-300">
                {detail.risk_information?.structural_vulnerability_score?.toFixed(2) ?? "0.00"}
              </div>
            </div>
          </div>

          {resilience ? (
            <div className="rounded-lg border border-seam bg-basalt p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                  <ShieldAlert size={13} aria-hidden="true" className="text-amber-300" />
                  Downstream Exposure
                </span>
                <span className="font-mono font-semibold text-teal-300">
                  {resilience.total_downstream_reachable} firms
                </span>
              </div>
              <div className="mt-1 text-[#8B9BB4]">
                Depth {resilience.maximum_cascade_depth} • Reach {resilience.pct_network_exposed}% •
                Resilience{" "}
                <strong className="font-mono text-emerald-400">
                  {resilience.structural_resilience_percentage}%
                </strong>
              </div>
            </div>
          ) : null}

          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#8B9BB4]">
              <ArrowDownRight size={13} aria-hidden="true" className="text-teal-300" />
              <span>Recorded Suppliers ({detail.recorded_suppliers_count})</span>
            </div>
            {detail.recorded_suppliers.length === 0 ? (
              <p className="m-0 text-xs text-[#8B9BB4]">None recorded (upstream source node).</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {detail.recorded_suppliers.map((sup) => (
                  <button
                    key={sup.company_id}
                    type="button"
                    onClick={() => onSelectCompany(sup.company_id)}
                    className="rounded-md border border-seam-strong bg-basalt px-2 py-1 text-xs text-slate-200 hover:border-teal-400/50 hover:text-teal-200"
                  >
                    {sup.company_name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#8B9BB4]">
              <ArrowUpRight size={13} aria-hidden="true" className="text-amber-300" />
              <span>Recorded Customers ({detail.recorded_customers_count})</span>
            </div>
            {detail.recorded_customers.length === 0 ? (
              <p className="m-0 text-xs text-[#8B9BB4]">None recorded (downstream sink node).</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {detail.recorded_customers.map((cust) => (
                  <button
                    key={cust.company_id}
                    type="button"
                    onClick={() => onSelectCompany(cust.company_id)}
                    className="rounded-md border border-seam-strong bg-basalt px-2 py-1 text-xs text-slate-200 hover:border-teal-400/50 hover:text-teal-200"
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
