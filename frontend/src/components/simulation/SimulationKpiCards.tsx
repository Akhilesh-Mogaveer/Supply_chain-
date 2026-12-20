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
        <div className="nb-panel flex items-center gap-3.5 px-4 py-3.5 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)]">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--risk-critical)] text-[var(--ink)]">
            <ShieldAlert size={20} strokeWidth={1.9} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold text-[var(--ink-soft)]">
              Disrupted Supplier
            </div>
            <div className="mt-0.5 inline-block max-w-full truncate border-b-[3px] border-[var(--risk-critical)] pb-0.5 font-mono text-xl font-bold tracking-tight text-[var(--ink)]">
              {singleResult.target_company_name}
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-[var(--ink-muted)]">
              {singleResult.target_company_id} · Isolated removal{" "}
              {singleResult.scenario_graph_removed_target ? "Yes" : "No"}
            </div>
          </div>
        </div>

        <div className="nb-panel flex items-center gap-3.5 px-4 py-3.5 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)]">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--risk-moderate)] text-[var(--ink)]">
            <Share2 size={20} strokeWidth={1.9} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold text-[var(--ink-soft)]">
              Downstream Exposed Firms
            </div>
            <div className="mt-0.5 inline-block border-b-[3px] border-[var(--risk-moderate)] pb-0.5 font-mono text-2xl font-bold leading-none tabular-nums text-[var(--ink)]">
              {singleResult.total_downstream_reachable}
            </div>
            <div className="mt-1 font-mono text-[11px] text-[var(--ink-muted)]">
              Direct: {singleResult.total_direct_customers} · Indirect:{" "}
              {singleResult.total_indirect_companies}
            </div>
          </div>
        </div>

        <div className="nb-panel flex items-center gap-3.5 px-4 py-3.5 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)]">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--accent)] text-[var(--ink)]">
            <Layers size={20} strokeWidth={1.9} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold text-[var(--ink-soft)]">
              Maximum Cascade Depth
            </div>
            <div className="mt-0.5 inline-block border-b-[3px] border-[var(--risk-high)] pb-0.5 font-mono text-2xl font-bold leading-none tabular-nums text-[var(--ink)]">
              Tier {singleResult.maximum_cascade_depth}
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-[var(--ink-muted)]">
              {singleResult.percentage_of_network_exposed}% of {singleResult.master_graph_nodes_after}
              -firm network
            </div>
          </div>
        </div>

        <div className="nb-panel flex items-center gap-3.5 px-4 py-3.5 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)]">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--risk-low)] text-[var(--ink)]">
            <ShieldCheck size={20} strokeWidth={1.9} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold text-[var(--ink-soft)]">
              Structural Resilience
            </div>
            <div className="mt-0.5 inline-block border-b-[3px] border-[var(--risk-low)] pb-0.5 font-mono text-2xl font-bold leading-none tabular-nums text-[var(--ink)]">
              {singleResult.structural_resilience_percentage}%
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-[var(--ink-muted)]">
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
        <div className="nb-panel flex items-center gap-3.5 px-4 py-3.5 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)]">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--risk-critical)] text-[var(--ink)]">
            <ShieldAlert size={20} strokeWidth={1.9} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold text-[var(--ink-soft)]">
              Disrupted Suppliers
            </div>
            <div className="mt-0.5 inline-block border-b-[3px] border-[var(--risk-critical)] pb-0.5 font-mono text-2xl font-bold leading-none tabular-nums text-[var(--ink)]">
              {multiResult.num_disrupted_suppliers} Targets
            </div>
            <div
              className="mt-1 truncate text-[11px] text-[var(--ink-muted)]"
              title={multiResult.target_company_names.join(", ")}
            >
              {multiResult.target_company_names.join(", ")} · Isolated{" "}
              {multiResult.scenario_graph_removed_all_targets ? "Yes" : "No"}
            </div>
          </div>
        </div>

        <div className="nb-panel flex items-center gap-3.5 px-4 py-3.5 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)]">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--risk-moderate)] text-[var(--ink)]">
            <Share2 size={20} strokeWidth={1.9} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold text-[var(--ink-soft)]">
              Unique Combined Exposed
            </div>
            <div className="mt-0.5 inline-block border-b-[3px] border-[var(--risk-moderate)] pb-0.5 font-mono text-2xl font-bold leading-none tabular-nums text-[var(--ink)]">
              {multiResult.total_unique_exposed}
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-[var(--ink-muted)]">
              Direct {multiResult.total_direct_customers} · Indirect{" "}
              {multiResult.total_indirect_companies} ({multiResult.double_counting_avoided} overlap
              deduped)
            </div>
          </div>
        </div>

        <div className="nb-panel flex items-center gap-3.5 px-4 py-3.5 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)]">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--accent)] text-[var(--ink)]">
            <Layers size={20} strokeWidth={1.9} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold text-[var(--ink-soft)]">
              Maximum Cascade Depth
            </div>
            <div className="mt-0.5 inline-block border-b-[3px] border-[var(--risk-high)] pb-0.5 font-mono text-2xl font-bold leading-none tabular-nums text-[var(--ink)]">
              Tier {multiResult.maximum_cascade_depth}
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-[var(--ink-muted)]">
              {multiResult.percentage_of_network_exposed}% exposed · Overlapping{" "}
              {multiResult.overlapping_exposed_companies_count} ({multiResult.overlap_percentage_of_exposed}%)
            </div>
          </div>
        </div>

        <div className="nb-panel flex items-center gap-3.5 px-4 py-3.5 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)]">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--risk-low)] text-[var(--ink)]">
            <ShieldCheck size={20} strokeWidth={1.9} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold text-[var(--ink-soft)]">
              Structural Resilience
            </div>
            <div className="mt-0.5 inline-block border-b-[3px] border-[var(--risk-low)] pb-0.5 font-mono text-2xl font-bold leading-none tabular-nums text-[var(--ink)]">
              {multiResult.structural_resilience_percentage}%
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-[var(--ink-muted)]">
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
      className="nb-panel-alt px-5 py-6 text-center text-xs text-[var(--ink-soft)]"
    >
      Select a single supplier or simultaneous multi-supplier target set above and click{" "}
      <span className="font-bold text-[var(--ink)]">Execute Single BFS</span> or{" "}
      <span className="font-bold text-[var(--ink)]">Run simultaneous removal</span> to compute live
      BFS cascade exposure and redundancy results.
    </section>
  );
}
