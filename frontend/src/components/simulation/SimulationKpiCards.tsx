import { Layers, ShieldAlert, ShieldCheck, Share2 } from "lucide-react";
import type { MultiSimulationData, SingleSimulationData } from "../../types/sccs";

interface SimulationKpiCardsProps {
  singleResult: SingleSimulationData | null;
  multiResult: MultiSimulationData | null;
}

export function SimulationKpiCards({ singleResult, multiResult }: SimulationKpiCardsProps) {
  if (singleResult) {
    return (
      <section
        aria-label="Single Disruption Summary"
        className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="executive-kpi-card flex items-center gap-3.5 rounded-xl px-4 py-3.5">
          <div className="executive-kpi-icon grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-rose-500/40 bg-rose-500/12 text-rose-400">
            <ShieldAlert size={19} strokeWidth={1.65} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-[#9EB0CC]">Disrupted Supplier</div>
            <div className="mt-0.5 truncate text-xl font-bold tracking-tight text-rose-400">
              {singleResult.target_company_name}
            </div>
            <div className="mt-0.5 truncate font-mono text-[11px] text-[#879AB8]">
              {singleResult.target_company_id} · Isolated removal{" "}
              {singleResult.scenario_graph_removed_target ? "Yes" : "No"}
            </div>
          </div>
        </div>

        <div className="executive-kpi-card flex items-center gap-3.5 rounded-xl px-4 py-3.5">
          <div className="executive-kpi-icon grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-[#E5B84B]/40 bg-[#E5B84B]/12 text-[#E5B84B]">
            <Share2 size={19} strokeWidth={1.65} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-[#9EB0CC]">Downstream Exposed Firms</div>
            <div className="mt-0.5 font-mono text-2xl font-bold leading-none tabular-nums text-[#F8F4EA]">
              {singleResult.total_downstream_reachable}
            </div>
            <div className="mt-1 font-mono text-[11px] text-[#879AB8]">
              Direct: {singleResult.total_direct_customers} · Indirect:{" "}
              {singleResult.total_indirect_companies}
            </div>
          </div>
        </div>

        <div className="executive-kpi-card flex items-center gap-3.5 rounded-xl px-4 py-3.5">
          <div className="executive-kpi-icon grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-[#E5B84B]/40 bg-[#E5B84B]/12 text-[#E5B84B]">
            <Layers size={19} strokeWidth={1.65} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-[#9EB0CC]">Maximum Cascade Depth</div>
            <div className="mt-0.5 font-mono text-2xl font-bold leading-none tabular-nums text-[#E5B84B]">
              Tier {singleResult.maximum_cascade_depth}
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-[#879AB8]">
              {singleResult.percentage_of_network_exposed}% of {singleResult.master_graph_nodes_after}
              -firm network
            </div>
          </div>
        </div>

        <div className="executive-kpi-card flex items-center gap-3.5 rounded-xl px-4 py-3.5">
          <div className="executive-kpi-icon grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-emerald-500/40 bg-emerald-500/12 text-emerald-400">
            <ShieldCheck size={19} strokeWidth={1.65} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-[#9EB0CC]">Structural Resilience</div>
            <div className="mt-0.5 font-mono text-2xl font-bold leading-none tabular-nums text-emerald-400">
              {singleResult.structural_resilience_percentage}%
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-[#879AB8]">
              {singleResult.companies_with_unaffected_suppliers} buffered ·{" "}
              {singleResult.companies_without_unaffected_suppliers} unbuffered
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (multiResult) {
    return (
      <section
        aria-label="Multi-Disruption Summary"
        className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="executive-kpi-card flex items-center gap-3.5 rounded-xl px-4 py-3.5">
          <div className="executive-kpi-icon grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-rose-500/40 bg-rose-500/12 text-rose-400">
            <ShieldAlert size={19} strokeWidth={1.65} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-[#9EB0CC]">Disrupted Suppliers</div>
            <div className="mt-0.5 font-mono text-2xl font-bold leading-none tabular-nums text-rose-400">
              {multiResult.num_disrupted_suppliers} Targets
            </div>
            <div
              className="mt-1 truncate text-[11px] text-[#879AB8]"
              title={multiResult.target_company_names.join(", ")}
            >
              {multiResult.target_company_names.join(", ")} · Isolated{" "}
              {multiResult.scenario_graph_removed_all_targets ? "Yes" : "No"}
            </div>
          </div>
        </div>

        <div className="executive-kpi-card flex items-center gap-3.5 rounded-xl px-4 py-3.5">
          <div className="executive-kpi-icon grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-[#E5B84B]/40 bg-[#E5B84B]/12 text-[#E5B84B]">
            <Share2 size={19} strokeWidth={1.65} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-[#9EB0CC]">Unique Combined Exposed</div>
            <div className="mt-0.5 font-mono text-2xl font-bold leading-none tabular-nums text-[#F8F4EA]">
              {multiResult.total_unique_exposed}
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-[#879AB8]">
              Direct {multiResult.total_direct_customers} · Indirect{" "}
              {multiResult.total_indirect_companies} ({multiResult.double_counting_avoided} overlap
              deduped)
            </div>
          </div>
        </div>

        <div className="executive-kpi-card flex items-center gap-3.5 rounded-xl px-4 py-3.5">
          <div className="executive-kpi-icon grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-[#E5B84B]/40 bg-[#E5B84B]/12 text-[#E5B84B]">
            <Layers size={19} strokeWidth={1.65} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-[#9EB0CC]">Maximum Cascade Depth</div>
            <div className="mt-0.5 font-mono text-2xl font-bold leading-none tabular-nums text-[#E5B84B]">
              Tier {multiResult.maximum_cascade_depth}
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-[#879AB8]">
              {multiResult.percentage_of_network_exposed}% exposed · Overlapping{" "}
              {multiResult.overlapping_exposed_companies_count} ({multiResult.overlap_percentage_of_exposed}%)
            </div>
          </div>
        </div>

        <div className="executive-kpi-card flex items-center gap-3.5 rounded-xl px-4 py-3.5">
          <div className="executive-kpi-icon grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-emerald-500/40 bg-emerald-500/12 text-emerald-400">
            <ShieldCheck size={19} strokeWidth={1.65} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-[#9EB0CC]">Structural Resilience</div>
            <div className="mt-0.5 font-mono text-2xl font-bold leading-none tabular-nums text-emerald-400">
              {multiResult.structural_resilience_percentage}%
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-[#879AB8]">
              {multiResult.companies_with_unaffected_suppliers} buffered ·{" "}
              {multiResult.companies_without_unaffected_suppliers} unbuffered
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Simulation Placeholder State"
      className="executive-panel executive-panel-gold-bright rounded-xl px-5 py-6 text-center text-xs text-[#879AB8]"
    >
      Select a single supplier or simultaneous multi-supplier target set above and click{" "}
      <span className="font-semibold text-[#E5B84B]">Execute Single BFS</span> or{" "}
      <span className="font-semibold text-rose-300">Run simultaneous removal</span> to compute live
      BFS cascade exposure and redundancy results.
    </section>
  );
}
