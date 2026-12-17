"""Phase 3 structural resilience analysis service."""

from __future__ import annotations

from typing import Any, Dict

from app.core.dependencies import EngineRegistry
from app.core.exceptions import CompanyNotFoundError
from app.utils.path_utils import resolve_results_file
from app.utils.response_utils import dataframe_to_records, to_json_safe
from sccs.resilience.resilience_analysis import (
    build_scenario_summary_record,
    format_resilience_dataframe,
)
from sccs.simulation.disruption_simulator import (
    SIMULATION_ASSUMPTIONS,
    resolve_company_node,
)


def get_company_resilience(registry: EngineRegistry, company_id: str) -> Dict[str, Any]:
    """
    Return Phase 3 structural resilience profile for `company_id`.
    Reuses verified `results/resilience/resilience_scenarios.json` for precomputed
    benchmark suppliers and delegates any other valid company to `DisruptionSimulator`.
    """
    G = registry.get_master_graph()
    orig_nodes = G.number_of_nodes()
    orig_edges = G.number_of_edges()

    try:
        resolved_id = resolve_company_node(G, company_id)
    except (KeyError, ValueError) as exc:
        raise CompanyNotFoundError(f"Company '{company_id}' was not found in the network.") from exc

    resilience_json_path = resolve_results_file(
        registry.settings, "resilience", "resilience_scenarios.json"
    )
    report_payload = registry.load_json_cached("resilience:scenarios_json", resilience_json_path)

    if report_payload is not None:
        meta = report_payload.get("metadata", {})
        scenarios = report_payload.get("scenarios", {})
        if (
            meta.get("master_graph_nodes") == orig_nodes
            and meta.get("master_graph_edges") == orig_edges
            and resolved_id in scenarios
        ):
            sc = scenarios[resolved_id]
            topo = sc.get("topological_exposure", {})
            resil = sc.get("structural_resilience", {})
            return {
                "target_id": sc["target_company_id"],
                "target_name": sc["target_company_name"],
                "sector": sc.get("target_sector"),
                "country": sc.get("target_country"),
                "source_mode": "verified_report",
                "total_direct_customers": int(topo.get("total_direct_customers", 0)),
                "total_indirect_companies": int(topo.get("total_indirect_companies", 0)),
                "total_downstream_reachable": int(topo.get("total_downstream_reachable", 0)),
                "maximum_cascade_depth": int(topo.get("maximum_cascade_depth", 0)),
                "pct_network_exposed": float(topo.get("percentage_of_network_exposed", 0.0)),
                "companies_with_unaffected_suppliers": int(
                    resil.get("companies_with_unaffected_suppliers", 0)
                ),
                "companies_without_unaffected_suppliers": int(
                    resil.get("companies_without_unaffected_suppliers", 0)
                ),
                "structural_resilience_percentage": float(
                    resil.get("structural_resilience_percentage", 0.0)
                ),
                "tier_distribution": {
                    str(k): int(v) for k, v in topo.get("tier_distribution", {}).items()
                },
                "tier_with_unaffected_distribution": {
                    str(k): int(v) for k, v in resil.get("tier_with_unaffected_distribution", {}).items()
                },
                "tier_without_unaffected_distribution": {
                    str(k): int(v) for k, v in resil.get("tier_without_unaffected_distribution", {}).items()
                },
                "exposed_companies": to_json_safe(sc.get("exposed_companies", [])),
                "assumptions": to_json_safe(meta.get("assumptions_and_limitations", SIMULATION_ASSUMPTIONS)),
            }

    # Dynamic Phase 3 execution via existing SCCS engine for any other company
    simulator = registry.get_simulator()
    sim_res = simulator.run_simulation(resolved_id)
    nodes_after = G.number_of_nodes()
    edges_after = G.number_of_edges()
    assert nodes_after == orig_nodes and edges_after == orig_edges, "Master graph invariant violated!"

    formatted_df = format_resilience_dataframe(sim_res["exposed_df"])
    summary_row = build_scenario_summary_record(sim_res, nodes_after, edges_after)

    return {
        "target_id": summary_row["target_id"],
        "target_name": summary_row["target_name"],
        "sector": summary_row["sector"],
        "country": summary_row["country"],
        "source_mode": "computed_from_engine",
        "total_direct_customers": int(summary_row["total_direct_customers"]),
        "total_indirect_companies": int(summary_row["total_indirect_companies"]),
        "total_downstream_reachable": int(summary_row["total_downstream_reachable"]),
        "maximum_cascade_depth": int(summary_row["maximum_cascade_depth"]),
        "pct_network_exposed": float(summary_row["pct_network_exposed"]),
        "companies_with_unaffected_suppliers": int(
            summary_row["companies_with_unaffected_suppliers"]
        ),
        "companies_without_unaffected_suppliers": int(
            summary_row["companies_without_unaffected_suppliers"]
        ),
        "structural_resilience_percentage": float(summary_row["structural_resilience_percentage"]),
        "tier_distribution": {
            str(k): int(v) for k, v in sim_res["tier_distribution"].items()
        },
        "tier_with_unaffected_distribution": {
            str(k): int(v) for k, v in sim_res["tier_with_unaffected_distribution"].items()
        },
        "tier_without_unaffected_distribution": {
            str(k): int(v) for k, v in sim_res["tier_without_unaffected_distribution"].items()
        },
        "exposed_companies": dataframe_to_records(formatted_df),
        "assumptions": to_json_safe(SIMULATION_ASSUMPTIONS),
    }
