"""Single- and multi-supplier disruption simulation service wrapping DisruptionSimulator."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.core.dependencies import EngineRegistry
from app.core.exceptions import (
    CompanyNotFoundError,
    InvalidSimulationRequestError,
)
from app.utils.response_utils import dataframe_to_records, to_json_safe


def execute_single_simulation(
    registry: EngineRegistry,
    target_company_id: str,
    scenario_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Execute single-supplier disruption BFS simulation without mutating master graph."""
    G = registry.get_master_graph()
    orig_nodes = G.number_of_nodes()
    orig_edges = G.number_of_edges()
    simulator = registry.get_simulator()

    try:
        sim_res = simulator.run_simulation(target_company_id)
    except KeyError as exc:
        raise CompanyNotFoundError(f"Company '{target_company_id}' was not found in the network.") from exc
    except (ValueError, TypeError) as exc:
        raise InvalidSimulationRequestError(str(exc)) from exc

    nodes_after = G.number_of_nodes()
    edges_after = G.number_of_edges()
    assert nodes_after == orig_nodes and edges_after == orig_edges, "Master graph invariant violated!"

    exposed_records = dataframe_to_records(sim_res["exposed_df"])
    direct = [r for r in exposed_records if r.get("is_direct_customer")]
    indirect = [r for r in exposed_records if not r.get("is_direct_customer")]

    return {
        "scenario_id": scenario_id or f"single_{sim_res['target_company_id']}",
        "target_company_id": sim_res["target_company_id"],
        "target_company_name": sim_res["target_company_name"],
        "target_sector": sim_res["target_sector"],
        "target_country": sim_res["target_country"],
        "scenario_graph_removed_target": bool(sim_res["scenario_graph_removed_target"]),
        "total_direct_customers": int(sim_res["total_direct_customers"]),
        "total_indirect_companies": int(sim_res["total_indirect_companies"]),
        "total_downstream_reachable": int(sim_res["total_downstream_reachable"]),
        "maximum_cascade_depth": int(sim_res["maximum_cascade_depth"]),
        "percentage_of_network_exposed": float(sim_res["percentage_of_network_exposed"]),
        "tier_distribution": {str(k): int(v) for k, v in sim_res["tier_distribution"].items()},
        "companies_with_unaffected_suppliers": int(sim_res["companies_with_unaffected_suppliers"]),
        "companies_without_unaffected_suppliers": int(sim_res["companies_without_unaffected_suppliers"]),
        "structural_resilience_percentage": float(sim_res["structural_resilience_percentage"]),
        "tier_with_unaffected_distribution": {
            str(k): int(v) for k, v in sim_res["tier_with_unaffected_distribution"].items()
        },
        "tier_without_unaffected_distribution": {
            str(k): int(v) for k, v in sim_res["tier_without_unaffected_distribution"].items()
        },
        "direct_customers_list": to_json_safe(sim_res["direct_customers_list"]),
        "directly_exposed_companies": direct,
        "indirectly_exposed_companies": indirect,
        "master_graph_nodes_after": nodes_after,
        "master_graph_edges_after": edges_after,
        "assumptions": to_json_safe(sim_res["assumptions"]),
    }


def execute_multi_simulation(
    registry: EngineRegistry,
    target_company_ids: List[str],
    scenario_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Execute simultaneous multi-supplier disruption simulation with overlap & attribution."""
    if not target_company_ids:
        raise InvalidSimulationRequestError("At least one disrupted supplier ID must be provided.")
    if len(target_company_ids) > registry.settings.MAX_MULTI_DISRUPTION_TARGETS:
        raise InvalidSimulationRequestError(
            f"At most {registry.settings.MAX_MULTI_DISRUPTION_TARGETS} simultaneous disruption targets are supported."
        )

    G = registry.get_master_graph()
    orig_nodes = G.number_of_nodes()
    orig_edges = G.number_of_edges()
    simulator = registry.get_simulator()

    try:
        multi_res = simulator.run_multi_simulation(target_company_ids, scenario_id=scenario_id)
    except KeyError as exc:
        raise CompanyNotFoundError(str(exc).strip("'\"")) from exc
    except (ValueError, TypeError) as exc:
        raise InvalidSimulationRequestError(str(exc)) from exc

    nodes_after = G.number_of_nodes()
    edges_after = G.number_of_edges()
    assert nodes_after == orig_nodes and edges_after == orig_edges, "Master graph invariant violated!"

    exposed_records = dataframe_to_records(multi_res["exposed_df"])
    direct = [r for r in exposed_records if r.get("is_direct_customer")]
    indirect = [r for r in exposed_records if not r.get("is_direct_customer")]

    return {
        "scenario_id": multi_res["scenario_id"],
        "target_company_ids": to_json_safe(multi_res["target_company_ids"]),
        "target_company_names": to_json_safe(multi_res["target_company_names"]),
        "num_disrupted_suppliers": int(multi_res["num_disrupted_suppliers"]),
        "scenario_graph_removed_all_targets": bool(multi_res["scenario_graph_removed_all_targets"]),
        "total_unique_exposed": int(multi_res["total_unique_exposed"]),
        "total_direct_customers": int(multi_res["total_direct_customers"]),
        "total_indirect_companies": int(multi_res["total_indirect_companies"]),
        "maximum_cascade_depth": int(multi_res["maximum_cascade_depth"]),
        "percentage_of_network_exposed": float(multi_res["percentage_of_network_exposed"]),
        "tier_distribution": {str(k): int(v) for k, v in multi_res["tier_distribution"].items()},
        "sum_of_individual_exposures": int(multi_res["sum_of_individual_exposures"]),
        "double_counting_avoided": int(multi_res["double_counting_avoided"]),
        "overlapping_exposed_companies_count": int(multi_res["overlapping_exposed_companies_count"]),
        "unique_source_exposed_companies_count": int(multi_res["unique_source_exposed_companies_count"]),
        "overlap_percentage_of_exposed": float(multi_res["overlap_percentage_of_exposed"]),
        "overlap_multiplicity_distribution": {
            str(k): int(v) for k, v in multi_res["overlap_multiplicity_distribution"].items()
        },
        "disrupted_targets_also_downstream": to_json_safe(
            multi_res["disrupted_targets_also_downstream"]
        ),
        "disrupted_targets_also_downstream_count": int(
            multi_res["disrupted_targets_also_downstream_count"]
        ),
        "companies_with_unaffected_suppliers": int(multi_res["companies_with_unaffected_suppliers"]),
        "companies_without_unaffected_suppliers": int(
            multi_res["companies_without_unaffected_suppliers"]
        ),
        "structural_resilience_percentage": float(multi_res["structural_resilience_percentage"]),
        "tier_with_unaffected_distribution": {
            str(k): int(v) for k, v in multi_res["tier_with_unaffected_distribution"].items()
        },
        "tier_without_unaffected_distribution": {
            str(k): int(v) for k, v in multi_res["tier_without_unaffected_distribution"].items()
        },
        "individual_scenario_summaries": to_json_safe(multi_res["individual_scenario_summaries"]),
        "direct_exposed_companies": direct,
        "indirect_exposed_companies": indirect,
        "master_graph_nodes_after": nodes_after,
        "master_graph_edges_after": edges_after,
        "assumptions": to_json_safe(multi_res["assumptions"]),
    }
