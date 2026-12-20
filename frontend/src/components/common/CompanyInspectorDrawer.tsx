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
      className="nb-panel flex flex-col gap-4 border-l-2 border-[var(--ink)] p-5 !shadow-[var(--shadow-lg)]"
    >
      <div className="flex items-start justify-between gap-3 border-b-2 border-[var(--ink)] pb-3">
        <div>
          <span className="font-mono text-xs text-[var(--ink-muted)]">{companyId}</span>
          <h3 className="mt-1 mb-0 font-[family-name:var(--font-display)] text-base font-bold tracking-[-0.02em] text-[var(--ink)]">
            {isLoading ? "Loading company profile" : detail?.company_name ?? companyId}
          </h3>
          {detail ? (
            <p className="mt-1 mb-0 text-xs text-[var(--ink-soft)]">
              {detail.sector ?? "Unknown sector"} · {detail.country ?? "—"} · {detail.segment ?? "—"}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close company inspector"
          className="nb-button grid h-8 w-8 shrink-0 place-items-center !bg-[var(--surface)] hover:!bg-[var(--accent)]"
        >
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2">
          <div className="h-4 w-3/4 border-2 border-[var(--ink)] bg-[var(--surface-alt)]" />
          <div className="h-14 w-full border-2 border-[var(--ink)] bg-[var(--surface-alt)]" />
          <div className="h-4 w-5/6 border-2 border-[var(--ink)] bg-[var(--surface-alt)]" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="border-2 border-[var(--ink)] border-l-[6px] border-l-[var(--risk-critical)] bg-[var(--surface-alt)] px-3 py-2 text-xs font-medium text-[var(--ink)]"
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
            className="nb-button inline-flex h-9 w-full items-center justify-center gap-2 px-4 text-xs"
          >
            <Zap size={16} strokeWidth={2} aria-hidden="true" />
            <span>Simulate {detail.company_name} disruption</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <div className="nb-tile px-3 py-2.5">
              <div className="text-[11px] font-semibold text-[var(--ink-soft)]">
                Suppliers / Customers
              </div>
              <div className="mt-1 font-mono text-sm font-bold tabular-nums text-[var(--ink)]">
                {detail.network_metrics.in_degree} / {detail.network_metrics.out_degree}
              </div>
            </div>
            <div className="nb-tile px-3 py-2.5">
              <div className="text-[11px] font-semibold text-[var(--ink-soft)]">Betweenness</div>
              <div className="mt-1 font-mono text-sm font-bold tabular-nums text-[var(--ink)]">
                {detail.network_metrics.betweenness_centrality?.toFixed(5) ?? "0.00000"}
              </div>
            </div>
            <div className="nb-tile px-3 py-2.5">
              <div className="text-[11px] font-semibold text-[var(--ink-soft)]">Criticality</div>
              <div className="mt-1 font-mono text-sm font-bold tabular-nums text-[var(--ink)]">
                {detail.risk_information?.supplier_criticality_score?.toFixed(2) ?? "0.00"}
              </div>
            </div>
            <div className="nb-tile px-3 py-2.5">
              <div className="text-[11px] font-semibold text-[var(--ink-soft)]">Vulnerability</div>
              <div className="mt-1 font-mono text-sm font-bold tabular-nums text-[var(--ink)]">
                {detail.risk_information?.structural_vulnerability_score?.toFixed(2) ?? "0.00"}
              </div>
            </div>
          </div>

          {resilience ? (
            <div className="nb-tile p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
                  <ShieldAlert size={16} strokeWidth={2} aria-hidden="true" className="text-[var(--ink)]" />
                  Downstream exposure
                </span>
                <span className="font-mono font-bold tabular-nums text-[var(--ink)]">
                  {resilience.total_downstream_reachable} firms
                </span>
              </div>
              <div className="mt-1.5 text-[var(--ink-soft)]">
                Depth {resilience.maximum_cascade_depth} · Reach {resilience.pct_network_exposed}% ·
                Resilience{" "}
                <span className="inline-block border-b-2 border-[var(--risk-low)] font-mono font-bold text-[var(--ink)]">
                  {resilience.structural_resilience_percentage}%
                </span>
              </div>
            </div>
          ) : null}

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-soft)]">
              <ArrowDownRight size={16} strokeWidth={2} aria-hidden="true" className="text-[var(--ink)]" />
              <span>Recorded suppliers ({detail.recorded_suppliers_count})</span>
            </div>
            {detail.recorded_suppliers.length === 0 ? (
              <p className="m-0 text-xs text-[var(--ink-muted)]">None recorded (upstream source node)</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {detail.recorded_suppliers.map((sup) => (
                  <button
                    key={sup.company_id}
                    type="button"
                    onClick={() => onSelectCompany(sup.company_id)}
                    className="nb-button !bg-[var(--surface)] px-2 py-1 text-xs !font-medium hover:!bg-[var(--accent)]"
                  >
                    {sup.company_name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-soft)]">
              <ArrowUpRight size={16} strokeWidth={2} aria-hidden="true" className="text-[var(--ink)]" />
              <span>Recorded customers ({detail.recorded_customers_count})</span>
            </div>
            {detail.recorded_customers.length === 0 ? (
              <p className="m-0 text-xs text-[var(--ink-muted)]">None recorded (downstream sink node)</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {detail.recorded_customers.map((cust) => (
                  <button
                    key={cust.company_id}
                    type="button"
                    onClick={() => onSelectCompany(cust.company_id)}
                    className="nb-button !bg-[var(--surface)] px-2 py-1 text-xs !font-medium hover:!bg-[var(--accent)]"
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
