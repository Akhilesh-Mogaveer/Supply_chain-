import { useEffect, useState } from "react";
import { ArrowRight, Database, FileSearch, ShieldCheck } from "lucide-react";
import { sccsApi } from "../../api/client";
import type { CombinedOverviewReport } from "../../types/combined";
import type { OperationalOverviewData } from "../../types/operational";
import type { ActiveTab } from "../../types/sccs";
import { StatusBadge } from "../common/StatusBadge";
import { CommandPanel } from "../executive/CommandPanel";

interface DataEvidenceHubViewProps {
  onNavigateTab: (tab: ActiveTab) => void;
}

/**
 * Focused entry hub for Evidence & Data Quality (/operational/quality)
 * and Evidence Traceability (/combined/traceability). Reuses existing routes and APIs.
 */
export function DataEvidenceHubView({ onNavigateTab }: DataEvidenceHubViewProps) {
  const [opOverview, setOpOverview] = useState<OperationalOverviewData | null>(null);
  const [combOverview, setCombOverview] = useState<CombinedOverviewReport | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    void Promise.allSettled([
      sccsApi.getOperationalOverview({}, controller.signal),
      sccsApi.getCombinedOverview({ include_scenario: false }, controller.signal),
    ]).then(([opRes, combRes]) => {
      if (!active) return;
      if (opRes.status === "fulfilled") setOpOverview(opRes.value.data);
      if (combRes.status === "fulfilled") setCombOverview(combRes.value.data);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return (
    <div className="flex flex-col gap-5 text-slate-100">
      <CommandPanel
        title="Data Governance, Evidence Quality & Provenance Audit"
        subtitle="Central hub for dataset validation diagnostics, physical telemetry gaps, and cross-domain source traceability"
        provenance="operational"
        accent="cyan"
        icon={<ShieldCheck size={14} className="text-cyan-300" aria-hidden="true" />}
      >
        <div className="cosmic-glass-tile flex items-start gap-3 rounded-xl border border-sky-300/16 px-4 py-3 text-xs leading-relaxed text-slate-300">
          <Database size={15} className="mt-0.5 shrink-0 text-cyan-300" aria-hidden="true" />
          <p className="m-0">
            SCCS enforces strict scientific boundaries: structural edges remain unweighted binary
            links, missing physical inventory/capacity records stay marked{" "}
            <span className="font-mono text-amber-200">unavailable_in_real_data</span>, USD
            transactions are excluded unless evidenced, and{" "}
            <span className="font-mono text-amber-200">SCENARIO_ONLY</span> stress-test links never
            contaminate evidence-only metrics.
          </p>
        </div>
      </CommandPanel>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Card 1: Evidence & Data Quality */}
        <CommandPanel
          title="Evidence & Data Quality"
          subtitle="Operational dataset validation errors, physical availability limits & scenario pathway consistency"
          provenance="operational"
          accent="cyan"
          icon={<Database size={14} className="text-emerald-300" aria-hidden="true" />}
          headerAction={<StatusBadge label="Foundation" variant="teal" showIcon={false} />}
        >
          <div className="flex flex-1 flex-col justify-between gap-4">
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="cosmic-glass-tile rounded-xl border border-sky-300/16 p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Validation Status
                </div>
                <div className="mt-1 font-mono text-base font-semibold text-emerald-300">
                  {opOverview ? opOverview.data_quality.overall_status : "Available via API"}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                  {opOverview
                    ? `${opOverview.data_quality.total_validation_errors} validation errors`
                    : "Inspect in module"}
                </div>
              </div>

              <div className="cosmic-glass-tile rounded-xl border border-sky-300/16 p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Scenario Consistency
                </div>
                <div className="mt-1 font-mono text-base font-semibold text-cyan-200">
                  {opOverview
                    ? opOverview.scenario_consistency.validation_status
                    : "Audit Ready"}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                  {opOverview
                    ? `Inventories: ${opOverview.physical_inventory_availability.real_usable_record_count} · Cap: ${opOverview.supplier_capacity_availability.real_usable_record_count}`
                    : "Includes availability matrix"}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-sky-300/12 pt-3">
              <span className="font-mono text-[11px] text-slate-400">/operational/quality</span>
              <button
                type="button"
                onClick={() => onNavigateTab("op_quality")}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-cyan-300/35 bg-cyan-400/12 px-3 text-xs font-medium text-cyan-100 transition-colors hover:border-cyan-300/65 hover:bg-cyan-400/22"
              >
                <span>Open Evidence &amp; Data Quality</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        </CommandPanel>

        {/* Card 2: Evidence Traceability */}
        <CommandPanel
          title="Evidence Traceability"
          subtitle="Source dataset tables, SEC EDGAR & GLEIF provenance, USD exclusions & scenario-only isolation audit"
          provenance="combined"
          accent="purple"
          icon={<FileSearch size={14} className="text-violet-300" aria-hidden="true" />}
          headerAction={<StatusBadge label="Live" variant="emerald" showIcon={false} />}
        >
          <div className="flex flex-1 flex-col justify-between gap-4">
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="cosmic-glass-tile rounded-xl border border-sky-300/16 p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Reconciled Entities
                </div>
                <div className="mt-1 font-mono text-base font-semibold text-white">
                  {combOverview ? combOverview.total_reconciled_entities : "Reconciliation Audit"}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-violet-200/85">
                  {combOverview
                    ? `${combOverview.mapping_status_counts.matched} matched across graphs`
                    : "Inspect mapping provenance"}
                </div>
              </div>

              <div className="cosmic-glass-tile rounded-xl border border-sky-300/16 p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Isolation Audit
                </div>
                <div className="mt-1 font-mono text-base font-semibold text-emerald-300">
                  {combOverview
                    ? combOverview.scenario_consistency_valid
                      ? "Aligned"
                      : "Check"
                    : "Verified Ledger"}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                  Source tables &amp; USD exclusions
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-sky-300/12 pt-3">
              <span className="font-mono text-[11px] text-slate-400">/combined/traceability</span>
              <button
                type="button"
                onClick={() => onNavigateTab("comb_traceability")}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-violet-400/35 bg-violet-500/12 px-3 text-xs font-medium text-violet-100 transition-colors hover:border-violet-300/65 hover:bg-violet-500/22"
              >
                <span>Open Evidence Traceability</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        </CommandPanel>
      </div>
    </div>
  );
}
