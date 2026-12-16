"""
Supply Chain Cascade Simulator - Supplier Disruption Simulation Engine
=======================================================================
This module simulates supply chain disruptions by evaluating the downstream
propagation of a supplier firm's unavailability.

Key Features & Methodological Principles:
1. Graph Isolation: Clones the master graph (G.copy()) and removes the disrupted
   supplier from the scenario graph for every simulation. The original master
   graph is strictly read-only and never mutated.
2. Case-Insensitive Entity Resolution: Supports company ID or company name.
3. Breadth-First Search (BFS) Propagation:
   Traces topological downstream cascade paths level-by-level (Tier 1, Tier 2, etc.).
4. Exposure Classification:
   - Direct Exposure (Tier 1): Immediate customers of the disrupted supplier.
   - Indirect Exposure (Tier 2+): Customers of customers reached transitively.
5. Structural Resilience & Unaffected Recorded Supplier Check:
   - Evaluates each exposed firm's recorded suppliers against the full affected
     set (disrupted supplier S union all downstream reachable firms).
   - Separates topological exposure from structural supplier redundancy.
   - Does NOT assume firms with no unaffected recorded supplier suffer operational
     failure, nor that unaffected recorded suppliers guarantee supply availability.
6. Publication-Quality Visualization:
   Generates dual-panel visualizations showing cascade topology and tier resilience.
7. Explicit Limitations & Scientific Assumptions:
   - Dataset captures structural topology only (no inventory buffers, lead times,
     production volumes, contract values, or dynamic rerouting capacities).
   - Metrics reflect structural exposure and recorded supplier redundancy, not
     operational outcomes or financial losses.
"""

import os
import sys
import json
import argparse
from pathlib import Path
from collections import deque, Counter
from typing import Dict, List, Tuple, Any, Optional, Sequence, Set

import matplotlib
matplotlib.use("Agg")  # Headless non-interactive rendering
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
import pandas as pd
import networkx as nx

# Reuse existing graph builder and data resolver
from sccs.network.build_network import build_network, resolve_data_paths
from sccs.utils.paths import get_results_dir as _get_project_results_dir


# Documented Scientific Assumptions & Limitations
SIMULATION_ASSUMPTIONS = {
    "structural_reach_only": (
        "Cascade reach is determined strictly by topological directed paths. "
        "A reachable downstream firm has structural exposure, not necessarily "
        "operational failure."
    ),
    "structural_vs_operational_resilience": (
        "Having at least one unaffected recorded supplier indicates structural "
        "supplier redundancy in the recorded dataset only. It does not guarantee "
        "sufficient alternative capacity, component compatibility, or uninterrupted "
        "supply availability."
    ),
    "no_failure_inference": (
        "Classifying a company as 'No Unaffected Recorded Supplier' indicates zero "
        "recorded suppliers outside the affected cascade set; it does not mean the "
        "company has operationally failed."
    ),
    "absence_of_flow_data": (
        "The Sectivia dataset lacks transaction volumes, inventory buffer stock (days of inventory), "
        "order frequency, component criticality, and contract terms. All relationships are "
        "treated as unweighted binary dependencies."
    ),
    "no_instantaneous_rerouting": (
        "The model reports existing recorded alternative suppliers outside the affected set. "
        "It does not model dynamic spot-market contracting, supplier switching costs, or "
        "unrecorded qualified replacement suppliers."
    ),
    "no_financial_claims": (
        "This simulation does not estimate dollar financial losses, revenue impacts, or stock price changes."
    ),
}


def get_results_dir() -> Path:
    """Ensure and return the output results/simulation directory."""
    return _get_project_results_dir("simulation")


def resolve_company_node(G: nx.DiGraph, query: str) -> str:
    """
    Resolve a user-provided company query (ID or company name) to a canonical node ID.
    Supports case-insensitive matching and partial matching.
    """
    clean_q = query.strip().lower()

    # 1. Exact node ID match (case-insensitive)
    id_map = {str(n).lower(): n for n in G.nodes()}
    if clean_q in id_map:
        return id_map[clean_q]

    # 2. Exact company name match (case-insensitive)
    name_map = {}
    for n, d in G.nodes(data=True):
        nm = d.get("name", "")
        if nm:
            name_map[nm.lower()] = n
    if clean_q in name_map:
        return name_map[clean_q]

    # 3. Substring match in company name
    partial_matches = [
        (n, d.get("name", n)) for n, d in G.nodes(data=True)
        if clean_q in d.get("name", "").lower() or clean_q in str(n).lower()
    ]
    if len(partial_matches) == 1:
        return partial_matches[0][0]
    elif len(partial_matches) > 1:
        options = ", ".join([f"{name} ({nid})" for nid, name in partial_matches[:5]])
        raise ValueError(
            f"Ambiguous query '{query}'. Multiple matches found: {options}"
        )

    raise KeyError(f"Company '{query}' was not found in the supply chain network.")


def resolve_company_nodes(G: nx.DiGraph, queries: Sequence[str]) -> List[str]:
    """
    Resolve and validate a sequence of disrupted supplier queries (IDs or names).
    Rejects empty inputs, non-string/blank items, unknown companies, and duplicates.
    """
    if isinstance(queries, (str, bytes)):
        raise TypeError("queries must be a sequence of company IDs or names, not a single string.")
    if queries is None:
        raise ValueError("At least one disrupted supplier must be provided.")

    query_list = list(queries)
    if not query_list:
        raise ValueError("At least one disrupted supplier must be provided.")

    resolved_ids: List[str] = []
    seen: Set[str] = set()
    for raw in query_list:
        if not isinstance(raw, str) or not raw.strip():
            raise ValueError(f"Invalid supplier query: {raw!r}. Expected a non-empty string.")
        cid = resolve_company_node(G, raw)
        if cid in seen:
            raise ValueError(f"Duplicate disrupted supplier specified: '{cid}' (from query '{raw}').")
        seen.add(cid)
        resolved_ids.append(cid)

    return resolved_ids


class DisruptionSimulator:
    """
    Engine for simulating single-supplier unavailability and evaluating downstream cascade reach.
    """

    def __init__(self, master_graph: Optional[nx.DiGraph] = None):
        if master_graph is None:
            self.master_graph = build_network()
        else:
            self.master_graph = master_graph

        # Store immutable node attributes
        self.node_names = nx.get_node_attributes(self.master_graph, "name")
        self.node_sectors = nx.get_node_attributes(self.master_graph, "sector")
        self.node_countries = nx.get_node_attributes(self.master_graph, "country")
        self.node_segments = nx.get_node_attributes(self.master_graph, "segment")

    def _bfs_downstream(self, start_id: str) -> Tuple[Dict[str, int], Dict[str, str], Dict[str, List[str]]]:
        """Traverse downstream directed paths from `start_id` on the read-only master graph."""
        visited_depth: Dict[str, int] = {start_id: 0}
        parent_map: Dict[str, str] = {}
        sample_path: Dict[str, List[str]] = {start_id: [start_id]}

        queue = deque([start_id])
        while queue:
            curr = queue.popleft()
            curr_lvl = visited_depth[curr]
            for succ in self.master_graph.successors(curr):
                if succ not in visited_depth:
                    visited_depth[succ] = curr_lvl + 1
                    parent_map[succ] = curr
                    sample_path[succ] = sample_path[curr] + [succ]
                    queue.append(succ)

        return visited_depth, parent_map, sample_path

    def _evaluate_company_resilience(
        self,
        comp_id: str,
        sim_graph: nx.DiGraph,
        affected_set: Set[str],
        downstream_set: Set[str],
    ) -> Dict[str, Any]:
        """Classify recorded supplier redundancy for an exposed firm using the full affected set."""
        all_suppliers = set(self.master_graph.predecessors(comp_id))
        total_suppliers = len(all_suppliers)

        suppliers_in_affected = all_suppliers & affected_set
        num_in_affected = len(suppliers_in_affected)

        # Evaluate surviving suppliers in the scenario graph (disrupted target(s) already removed)
        remaining_in_sim = set(sim_graph.predecessors(comp_id))
        unaffected_suppliers = remaining_in_sim - downstream_set
        num_unaffected = len(unaffected_suppliers)
        has_unaffected = num_unaffected > 0

        resilience_classification = (
            "Has Unaffected Recorded Supplier" if has_unaffected else "No Unaffected Recorded Supplier"
        )

        affected_names = [self.node_names.get(s, s) for s in sorted(suppliers_in_affected)]
        unaffected_names = [self.node_names.get(s, s) for s in sorted(unaffected_suppliers)]

        return {
            "total_recorded_suppliers": total_suppliers,
            "suppliers_in_affected_set_count": num_in_affected,
            "unaffected_suppliers_count": num_unaffected,
            "has_unaffected_recorded_supplier": has_unaffected,
            "resilience_classification": resilience_classification,
            "suppliers_in_affected_set_list": "; ".join(affected_names) if affected_names else "None",
            "unaffected_suppliers_list": "; ".join(unaffected_names) if unaffected_names else "None",
        }

    def run_simulation(self, target_query: str) -> Dict[str, Any]:
        """
        Execute a structural disruption and resilience simulation on a target supplier S:
        1. Resolve target company S.
        2. Snapshot master graph counts and run BFS on the read-only master graph
           to identify all downstream reachable companies and shortest cascade depths.
        3. Create an independent scenario graph (master_graph.copy()) and remove S.
        4. For every exposed company C, separate recorded suppliers into those inside
           the full affected set (S and all downstream exposed companies) and those
           strictly outside it using the scenario graph.
        5. Compute topological exposure and structural resilience summary metrics.
        6. Assert the original master graph remains completely unchanged.
        """
        target_id = resolve_company_node(self.master_graph, target_query)
        target_name = self.node_names.get(target_id, target_id)
        target_sector = self.node_sectors.get(target_id, "Unknown")
        target_country = self.node_countries.get(target_id, "Unknown")

        # Snapshot baseline graph counts to verify non-mutation
        orig_node_count = self.master_graph.number_of_nodes()
        orig_edge_count = self.master_graph.number_of_edges()

        # Step 1 & 2: Identify direct customers and shortest BFS cascade depths on master graph
        direct_customers = list(self.master_graph.successors(target_id))
        visited_depth, parent_map, sample_path = self._bfs_downstream(target_id)

        # Downstream exposed companies (excluding the disrupted supplier itself)
        downstream_nodes = [n for n in visited_depth if n != target_id]
        downstream_set = set(downstream_nodes)
        affected_set = downstream_set | {target_id}

        # Step 3 & 4: Create independent scenario graph and remove disrupted supplier S
        sim_graph = self.master_graph.copy()
        sim_graph.remove_node(target_id)

        # Classify exposure levels and structural supplier redundancy
        exposed_records = []
        tier_counts: Dict[int, int] = Counter()
        tier_no_unaffected_counts: Dict[int, int] = Counter()
        tier_with_unaffected_counts: Dict[int, int] = Counter()

        num_with_unaffected_suppliers = 0
        num_without_unaffected_suppliers = 0

        for comp_id in downstream_nodes:
            depth = visited_depth[comp_id]
            tier_counts[depth] += 1
            is_direct = (depth == 1)

            res_info = self._evaluate_company_resilience(comp_id, sim_graph, affected_set, downstream_set)
            if res_info["has_unaffected_recorded_supplier"]:
                num_with_unaffected_suppliers += 1
                tier_with_unaffected_counts[depth] += 1
            else:
                num_without_unaffected_suppliers += 1
                tier_no_unaffected_counts[depth] += 1

            exposed_records.append({
                "company_id": comp_id,
                "company_name": self.node_names.get(comp_id, comp_id),
                "sector": self.node_sectors.get(comp_id, "Unknown"),
                "country": self.node_countries.get(comp_id, "Unknown"),
                "cascade_depth": depth,
                "exposure_type": "Direct Customer (Tier 1)" if is_direct else f"Indirect Exposure (Tier {depth})",
                "is_direct_customer": is_direct,
                "total_recorded_suppliers": res_info["total_recorded_suppliers"],
                "suppliers_in_affected_set_count": res_info["suppliers_in_affected_set_count"],
                "unaffected_suppliers_count": res_info["unaffected_suppliers_count"],
                "has_unaffected_recorded_supplier": res_info["has_unaffected_recorded_supplier"],
                "resilience_classification": res_info["resilience_classification"],
                # Backward-compatible fields reflecting corrected unaffected-supplier logic
                "alternative_suppliers_count": res_info["unaffected_suppliers_count"],
                "has_alternative_suppliers": res_info["has_unaffected_recorded_supplier"],
                "is_sole_dependent": (not res_info["has_unaffected_recorded_supplier"]),
                "redundancy_status": res_info["resilience_classification"],
                "immediate_supplier_in_cascade": self.node_names.get(parent_map.get(comp_id, ""), parent_map.get(comp_id, "")),
                "propagation_path": " -> ".join([self.node_names.get(p, p) for p in sample_path[comp_id]]),
                "suppliers_in_affected_set_list": res_info["suppliers_in_affected_set_list"],
                "unaffected_suppliers_list": res_info["unaffected_suppliers_list"],
                "alternative_suppliers_list": res_info["unaffected_suppliers_list"],
            })

        # Build DataFrame
        exposed_df = pd.DataFrame(exposed_records)
        if not exposed_df.empty:
            exposed_df = exposed_df.sort_values(
                by=["cascade_depth", "has_unaffected_recorded_supplier", "total_recorded_suppliers", "company_name"],
                ascending=[True, True, True, True]
            ).reset_index(drop=True)

        # Compute summary metrics separating topological exposure from structural resilience
        total_direct = len(direct_customers)
        total_downstream = len(downstream_nodes)
        total_indirect = total_downstream - total_direct
        max_depth = max(visited_depth.values()) if downstream_nodes else 0

        pct_network_exposed = round((total_downstream / orig_node_count) * 100, 2) if orig_node_count > 0 else 0.0
        structural_resilience_pct = (
            round((num_with_unaffected_suppliers / total_downstream) * 100, 2)
            if total_downstream > 0 else 0.0
        )

        # Verify master graph was not modified
        assert self.master_graph.number_of_nodes() == orig_node_count, "Master graph node count altered!"
        assert self.master_graph.number_of_edges() == orig_edge_count, "Master graph edge count altered!"

        simulation_result = {
            "target_company_id": target_id,
            "target_company_name": target_name,
            "target_sector": target_sector,
            "target_country": target_country,
            "scenario_graph_removed_target": target_id not in sim_graph,
            # Topological exposure metrics
            "total_direct_customers": total_direct,
            "total_downstream_reachable": total_downstream,
            "total_indirect_companies": total_indirect,
            "total_indirectly_exposed": total_indirect,
            "maximum_cascade_depth": max_depth,
            "percentage_of_network_exposed": pct_network_exposed,
            "tier_distribution": dict(sorted(tier_counts.items())),
            # Structural resilience metrics
            "companies_with_unaffected_suppliers": num_with_unaffected_suppliers,
            "companies_without_unaffected_suppliers": num_without_unaffected_suppliers,
            "structural_resilience_percentage": structural_resilience_pct,
            "tier_with_unaffected_distribution": dict(sorted(tier_with_unaffected_counts.items())),
            "tier_without_unaffected_distribution": dict(sorted(tier_no_unaffected_counts.items())),
            # Backward-compatible summary keys
            "companies_with_alternative_suppliers": num_with_unaffected_suppliers,
            "solely_dependent_companies": num_without_unaffected_suppliers,
            "tier_sole_dependency_distribution": dict(sorted(tier_no_unaffected_counts.items())),
            "tier_with_alternative_distribution": dict(sorted(tier_with_unaffected_counts.items())),
            "direct_customers_list": [self.node_names.get(c, c) for c in direct_customers],
            "assumptions": SIMULATION_ASSUMPTIONS,
            "exposed_df": exposed_df,
        }

        return simulation_result

    def run_multi_simulation(
        self,
        target_queries: Sequence[str],
        scenario_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Execute a simultaneous multi-supplier disruption simulation for targets S = {s_1, ..., s_k}:
        1. Validate and resolve all distinct target supplier IDs.
        2. Run downstream BFS from each s in S on the read-only master graph.
        3. Compute combined exposed companies as (union of downstream reachable sets) \\ S,
           preventing any double counting of overlapping firms.
        4. Clone master_graph and remove all nodes in S from the isolated scenario graph.
        5. Track per-company disrupting source attribution, minimum cascade depth from S,
           direct vs. indirect exposure, overlap multiplicity, and unaffected recorded suppliers.
        6. Assert the original master graph remains completely unchanged.
        """
        target_ids = resolve_company_nodes(self.master_graph, target_queries)
        target_names = [self.node_names.get(tid, tid) for tid in target_ids]
        target_set = set(target_ids)
        resolved_scenario_id = scenario_id if scenario_id else "_".join(sorted(target_ids))

        orig_node_count = self.master_graph.number_of_nodes()
        orig_edge_count = self.master_graph.number_of_edges()

        # Per-source BFS reachability and individual baselines
        per_source_depths: Dict[str, Dict[str, int]] = {}
        per_source_paths: Dict[str, Dict[str, List[str]]] = {}
        individual_summaries: Dict[str, Dict[str, Any]] = {}

        for tid in target_ids:
            depths, _, paths = self._bfs_downstream(tid)
            per_source_depths[tid] = depths
            per_source_paths[tid] = paths
            indiv_res = self.run_simulation(tid)
            individual_summaries[tid] = {
                "target_company_id": tid,
                "target_company_name": indiv_res["target_company_name"],
                "total_direct_customers": indiv_res["total_direct_customers"],
                "total_indirect_companies": indiv_res["total_indirect_companies"],
                "total_downstream_reachable": indiv_res["total_downstream_reachable"],
                "maximum_cascade_depth": indiv_res["maximum_cascade_depth"],
                "percentage_of_network_exposed": indiv_res["percentage_of_network_exposed"],
                "companies_with_unaffected_suppliers": indiv_res["companies_with_unaffected_suppliers"],
                "companies_without_unaffected_suppliers": indiv_res["companies_without_unaffected_suppliers"],
                "structural_resilience_percentage": indiv_res["structural_resilience_percentage"],
            }

        # Combined exposed set excludes the disrupted targets themselves
        all_reachable_union: Set[str] = set()
        for depths in per_source_depths.values():
            all_reachable_union.update(depths.keys())

        combined_downstream_set = all_reachable_union - target_set
        affected_set = target_set | combined_downstream_set

        # Disrupted targets that are also downstream of another disrupted target
        disrupted_targets_also_downstream = sorted(
            tid for tid in target_ids
            if any(tid != other and tid in per_source_depths[other] for other in target_ids)
        )

        # Create isolated scenario graph and remove all disrupted suppliers simultaneously
        sim_graph = self.master_graph.copy()
        sim_graph.remove_nodes_from(target_ids)

        exposed_records: List[Dict[str, Any]] = []
        tier_counts: Dict[int, int] = Counter()
        tier_with_unaffected_counts: Dict[int, int] = Counter()
        tier_no_unaffected_counts: Dict[int, int] = Counter()
        overlap_multiplicity_counts: Dict[int, int] = Counter()

        num_with_unaffected = 0
        num_without_unaffected = 0
        num_direct = 0
        num_overlapping = 0

        for comp_id in sorted(combined_downstream_set):
            source_depths = {
                tid: per_source_depths[tid][comp_id]
                for tid in target_ids
                if comp_id in per_source_depths[tid]
            }
            min_depth = min(source_depths.values())
            is_direct = (min_depth == 1)
            if is_direct:
                num_direct += 1

            # Tie-break deterministically by sorted target_id
            closest_source_id = min(source_depths.items(), key=lambda kv: (kv[1], kv[0]))[0]
            disrupting_source_ids = sorted(source_depths.keys())
            disrupting_source_names = [self.node_names.get(s, s) for s in disrupting_source_ids]
            num_sources = len(disrupting_source_ids)
            is_overlapping = (num_sources > 1)

            if is_overlapping:
                num_overlapping += 1
            overlap_multiplicity_counts[num_sources] += 1
            tier_counts[min_depth] += 1

            res_info = self._evaluate_company_resilience(
                comp_id, sim_graph, affected_set, combined_downstream_set
            )
            if res_info["has_unaffected_recorded_supplier"]:
                num_with_unaffected += 1
                tier_with_unaffected_counts[min_depth] += 1
            else:
                num_without_unaffected += 1
                tier_no_unaffected_counts[min_depth] += 1

            per_source_depths_str = "; ".join(
                f"{self.node_names.get(s, s)}:{source_depths[s]}" for s in disrupting_source_ids
            )
            shortest_path_ids = per_source_paths[closest_source_id][comp_id]
            shortest_path_str = " -> ".join(self.node_names.get(p, p) for p in shortest_path_ids)

            exposed_records.append({
                "scenario_id": resolved_scenario_id,
                "company_id": comp_id,
                "company_name": self.node_names.get(comp_id, comp_id),
                "sector": self.node_sectors.get(comp_id, "Unknown"),
                "country": self.node_countries.get(comp_id, "Unknown"),
                "min_cascade_depth": min_depth,
                "exposure_type": "Direct Exposure (Tier 1)" if is_direct else f"Indirect Exposure (Tier {min_depth})",
                "is_direct_customer": is_direct,
                "disrupting_sources_count": num_sources,
                "is_overlapping_exposure": is_overlapping,
                "disrupting_sources_ids": "; ".join(disrupting_source_ids),
                "disrupting_sources_list": "; ".join(disrupting_source_names),
                "closest_disrupted_supplier": self.node_names.get(closest_source_id, closest_source_id),
                "per_source_depths": per_source_depths_str,
                "shortest_propagation_path": shortest_path_str,
                "total_recorded_suppliers": res_info["total_recorded_suppliers"],
                "suppliers_in_affected_set_count": res_info["suppliers_in_affected_set_count"],
                "unaffected_suppliers_count": res_info["unaffected_suppliers_count"],
                "has_unaffected_recorded_supplier": res_info["has_unaffected_recorded_supplier"],
                "resilience_classification": res_info["resilience_classification"],
                "suppliers_in_affected_set_list": res_info["suppliers_in_affected_set_list"],
                "unaffected_suppliers_list": res_info["unaffected_suppliers_list"],
            })

        exposed_df = pd.DataFrame(exposed_records)
        if not exposed_df.empty:
            exposed_df = exposed_df.sort_values(
                by=["min_cascade_depth", "disrupting_sources_count", "has_unaffected_recorded_supplier", "company_name"],
                ascending=[True, False, True, True],
            ).reset_index(drop=True)

        total_unique_exposed = len(combined_downstream_set)
        total_indirect = total_unique_exposed - num_direct
        max_depth = max((r["min_cascade_depth"] for r in exposed_records), default=0)
        pct_network_exposed = round((total_unique_exposed / orig_node_count) * 100, 2) if orig_node_count > 0 else 0.0
        structural_resilience_pct = (
            round((num_with_unaffected / total_unique_exposed) * 100, 2)
            if total_unique_exposed > 0 else 0.0
        )

        sum_of_individual_exposures = sum(
            s["total_downstream_reachable"] for s in individual_summaries.values()
        )
        double_counting_avoided = sum_of_individual_exposures - total_unique_exposed
        unique_source_exposed = total_unique_exposed - num_overlapping
        overlap_pct = (
            round((num_overlapping / total_unique_exposed) * 100, 2)
            if total_unique_exposed > 0 else 0.0
        )

        # Verify master graph was not modified
        assert self.master_graph.number_of_nodes() == orig_node_count, "Master graph node count altered!"
        assert self.master_graph.number_of_edges() == orig_edge_count, "Master graph edge count altered!"

        return {
            "scenario_id": resolved_scenario_id,
            "target_company_ids": target_ids,
            "target_company_names": target_names,
            "num_disrupted_suppliers": len(target_ids),
            "scenario_graph_removed_all_targets": all(tid not in sim_graph for tid in target_ids),
            # Combined topological exposure metrics
            "total_unique_exposed": total_unique_exposed,
            "total_direct_customers": num_direct,
            "total_indirect_companies": total_indirect,
            "maximum_cascade_depth": max_depth,
            "percentage_of_network_exposed": pct_network_exposed,
            "tier_distribution": dict(sorted(tier_counts.items())),
            # Overlap and comparison vs individual scenarios
            "sum_of_individual_exposures": sum_of_individual_exposures,
            "double_counting_avoided": double_counting_avoided,
            "overlapping_exposed_companies_count": num_overlapping,
            "unique_source_exposed_companies_count": unique_source_exposed,
            "overlap_percentage_of_exposed": overlap_pct,
            "overlap_multiplicity_distribution": dict(sorted(overlap_multiplicity_counts.items())),
            "disrupted_targets_also_downstream": disrupted_targets_also_downstream,
            "disrupted_targets_also_downstream_count": len(disrupted_targets_also_downstream),
            "individual_scenario_summaries": individual_summaries,
            # Structural resilience metrics
            "companies_with_unaffected_suppliers": num_with_unaffected,
            "companies_without_unaffected_suppliers": num_without_unaffected,
            "structural_resilience_percentage": structural_resilience_pct,
            "tier_with_unaffected_distribution": dict(sorted(tier_with_unaffected_counts.items())),
            "tier_without_unaffected_distribution": dict(sorted(tier_no_unaffected_counts.items())),
            "assumptions": SIMULATION_ASSUMPTIONS,
            "exposed_df": exposed_df,
        }


def generate_disruption_visualization(sim_result: Dict[str, Any], G: nx.DiGraph, output_dir: Path) -> Path:
    """
    Generate a publication-quality dual-panel figure for the disruption scenario:
    - Left Panel: Hierarchical Cascade Subgraph (Tiers arranged left-to-right,
                  color-coded by exposure level and dependency risk).
    - Right Panel: Tier Resilience & Exposure Breakdown Bar Chart.
    """
    target_id = sim_result["target_company_id"]
    target_name = sim_result["target_company_name"]
    max_depth = sim_result["maximum_cascade_depth"]
    exposed_df = sim_result["exposed_df"]

    fig = plt.figure(figsize=(15, 7.5), dpi=300)
    gs = fig.add_gridspec(1, 2, width_ratios=[1.7, 1.0], wspace=0.28)

    # -------------------------------------------------------------
    # Panel 1: Cascade Subgraph
    # -------------------------------------------------------------
    ax1 = fig.add_subplot(gs[0, 0])
    
    # Extract subgraph of target and all downstream nodes
    nodes_in_subgraph = [target_id] + list(exposed_df["company_id"])
    subG = G.subgraph(nodes_in_subgraph).copy()

    # Assign coordinates based on cascade depth
    depth_map = {target_id: 0}
    for _, row in exposed_df.iterrows():
        depth_map[row["company_id"]] = row["cascade_depth"]

    # Calculate hierarchical layout positions: x = depth, y = spaced within depth
    tier_nodes: Dict[int, List[str]] = {}
    for n in nodes_in_subgraph:
        d = depth_map[n]
        tier_nodes.setdefault(d, []).append(n)

    pos = {}
    for d, n_list in tier_nodes.items():
        # Sort nodes within tier: sole-dependent first, then by name
        if d == 0:
            pos[n_list[0]] = (0.0, 0.0)
        else:
            k = len(n_list)
            y_coords = [-(i - (k - 1) / 2.0) * (2.2 / max(k, 1)) for i in range(k)]
            for i, nid in enumerate(n_list):
                pos[nid] = (float(d) * 2.5, y_coords[i])

    # Node coloring and styling
    node_colors = []
    edgecolors = []
    node_sizes = []

    # Map node to structural resilience status (no unaffected recorded supplier)
    no_unaffected_map = (
        dict(zip(exposed_df["company_id"], ~exposed_df["has_unaffected_recorded_supplier"]))
        if not exposed_df.empty else {}
    )

    for n in subG.nodes():
        if n == target_id:
            node_colors.append("#dc2626")  # Vibrant Red
            edgecolors.append("#7f1d1d")
            node_sizes.append(900)
        elif no_unaffected_map.get(n, False):
            # No unaffected recorded supplier: Coral/Salmon with dark red border
            node_colors.append("#f87171")
            edgecolors.append("#991b1b")
            node_sizes.append(500)
        else:
            # Has unaffected recorded supplier: Soft Teal/Sky Blue with slate border
            node_colors.append("#38bdf8")
            edgecolors.append("#0369a1")
            node_sizes.append(420)

    # Draw edges with soft gray arrows
    nx.draw_networkx_edges(
        subG, pos, ax=ax1,
        edge_color="#94a3b8",
        arrows=True,
        arrowsize=12,
        arrowstyle="-|>",
        connectionstyle="arc3,rad=0.08",
        width=1.0,
        alpha=0.65
    )

    # Draw nodes
    nx.draw_networkx_nodes(
        subG, pos, ax=ax1,
        node_color=node_colors,
        edgecolors=edgecolors,
        linewidths=1.8,
        node_size=node_sizes,
        alpha=0.92
    )

    # Label nodes (display name for root and key nodes; company ID for compact clarity)
    labels = {}
    for n in subG.nodes():
        nm = G.nodes[n].get("name", n)
        if n == target_id:
            labels[n] = f"{nm}\n[ORIGIN]"
        elif len(subG.nodes()) <= 25:
            labels[n] = f"{nm[:14]}"
        else:
            labels[n] = n

    font_size = 9 if len(subG.nodes()) <= 25 else 7.5
    nx.draw_networkx_labels(
        subG, pos, labels=labels, ax=ax1,
        font_size=font_size,
        font_weight="bold",
        font_color="#0f172a"
    )

    ax1.set_title(
        f"Propagation Topology: {target_name} ({sim_result['total_downstream_reachable']} Downstream Reachable)",
        fontsize=12, fontweight="bold", pad=12
    )
    ax1.axis("off")

    # Legend for Panel 1
    legend_handles = [
        mpatches.Patch(color="#dc2626", label=f"Disrupted Supplier: {target_name}"),
        mpatches.Patch(color="#f87171", label="No Unaffected Recorded Supplier"),
        mpatches.Patch(color="#38bdf8", label="Has Unaffected Recorded Supplier")
    ]
    ax1.legend(handles=legend_handles, loc="lower left", fontsize=8.5, frameon=True, framealpha=0.9)

    # -------------------------------------------------------------
    # Panel 2: Tier Breakdown & Resilience Chart
    # -------------------------------------------------------------
    ax2 = fig.add_subplot(gs[0, 1])
    
    tier_dist = sim_result["tier_distribution"]
    tier_no_unaff = sim_result["tier_without_unaffected_distribution"]
    tier_with_unaff = sim_result["tier_with_unaffected_distribution"]

    if tier_dist:
        tiers = sorted(tier_dist.keys())
        no_unaff_vals = [tier_no_unaff.get(t, 0) for t in tiers]
        with_unaff_vals = [tier_with_unaff.get(t, 0) for t in tiers]
        labels_tier = [f"Tier {t}" + (" (Direct)" if t == 1 else "") for t in tiers]

        x_indices = range(len(tiers))
        width = 0.55

        ax2.bar(x_indices, no_unaff_vals, width, label="No Unaffected Recorded Supplier", color="#ef4444", edgecolor="#991b1b", alpha=0.9)
        ax2.bar(x_indices, with_unaff_vals, width, bottom=no_unaff_vals, label="Has Unaffected Recorded Supplier", color="#0ea5e9", edgecolor="#0369a1", alpha=0.9)

        # Annotate totals on top of bars
        for idx in x_indices:
            total_h = no_unaff_vals[idx] + with_unaff_vals[idx]
            no_u_h = no_unaff_vals[idx]
            with_u_h = with_unaff_vals[idx]
            ax2.text(idx, total_h + 0.3, f"Total: {total_h}\n({no_u_h} none / {with_u_h} unaff)", ha="center", va="bottom", fontsize=8, fontweight="bold")

        ax2.set_xticks(x_indices)
        ax2.set_xticklabels(labels_tier, fontsize=9.5)
        ax2.set_ylabel("Number of Exposed Companies", fontsize=10, fontweight="bold")
        ax2.set_ylim(0, max([s + a for s, a in zip(no_unaff_vals, with_unaff_vals)] or [1]) * 1.35)
    else:
        ax2.text(0.5, 0.5, "No Downstream Reachable Customers\n(Company is a Pure Sink / Final Consumer)", ha="center", va="center", fontsize=11, color="#64748b")
        ax2.set_axis_off()

    ax2.set_title(
        f"Downstream Exposure by Cascade Tier\n(Total Exposed: {sim_result['total_downstream_reachable']})",
        fontsize=11.5, fontweight="bold", pad=12
    )
    ax2.legend(loc="upper right", fontsize=8.5, frameon=True)
    ax2.grid(axis="y", linestyle="--", alpha=0.5)

    # Global Footnote Documenting Assumptions
    plt.figtext(
        0.5, 0.02,
        "Methodology Note: Downstream reach indicates topological exposure. Firms with alternative recorded suppliers may mitigate impacts. "
        "Inventory buffers and contract quantities are unrecorded in this dataset.",
        ha="center", fontsize=7.5, color="#475569", style="italic"
    )

    chart_filename = f"disruption_cascade_{target_id}.png"
    chart_path = output_dir / chart_filename
    plt.savefig(chart_path, bbox_inches="tight")
    plt.close()

    return chart_path


def save_simulation_artifacts(sim_result: Dict[str, Any], output_dir: Path) -> Tuple[Path, Path]:
    """
    Save simulation deliverables:
    1. Detailed cascade nodes table as CSV.
    2. Comprehensive simulation summary as JSON.
    """
    target_id = sim_result["target_company_id"]
    csv_path = output_dir / f"disruption_cascade_{target_id}.csv"
    json_path = output_dir / f"disruption_summary_{target_id}.json"

    # Save CSV
    df: pd.DataFrame = sim_result["exposed_df"]
    df.to_csv(csv_path, index=False)

    # Prepare JSON serializable dictionary
    json_payload = {k: v for k, v in sim_result.items() if k != "exposed_df"}
    # Add top exposed records to JSON
    json_payload["exposed_companies_sample"] = df.head(15).to_dict(orient="records") if not df.empty else []

    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(json_payload, f, indent=4)

    return csv_path, json_path


def print_simulation_terminal_summary(sim_result: Dict[str, Any]):
    """
    Display a clear, structured terminal report for the simulated disruption scenario.
    """
    divider = "=" * 80
    subdivider = "-" * 80

    print("\n" + divider)
    print(f"   SUPPLIER DISRUPTION SIMULATION: {sim_result['target_company_name'].upper()} ({sim_result['target_company_id']})")
    print(divider)

    print("\n[1] SCENARIO TARGET INFORMATION")
    print(subdivider)
    print(f"  Target Company Name:                   {sim_result['target_company_name']}")
    print(f"  Target Company ID:                     {sim_result['target_company_id']}")
    print(f"  Sector:                                {sim_result['target_sector']}")
    print(f"  Country:                               {sim_result['target_country']}")

    print("\n[2] CASCADE PROPAGATION METRICS")
    print(subdivider)
    print(f"  Direct Customers (Tier 1):             {sim_result['total_direct_customers']}")
    print(f"  Total Downstream Reachable:            {sim_result['total_downstream_reachable']} companies ({sim_result['percentage_of_network_exposed']}% of entire network)")
    print(f"  Indirectly Exposed (Tier 2+):          {sim_result['total_indirectly_exposed']} companies")
    print(f"  Maximum Cascade Depth:                 Tier {sim_result['maximum_cascade_depth']}")
    print(f"  Tier Breakdown (Level Distribution):   {sim_result['tier_distribution']}")

    print("\n[3] STRUCTURAL RESILIENCE & RECORDED SUPPLIER REDUNDANCY")
    print(subdivider)
    print(f"  Has Unaffected Recorded Supplier:      {sim_result['companies_with_unaffected_suppliers']} / {sim_result['total_downstream_reachable']} ({sim_result['structural_resilience_percentage']}%)")
    print(f"  No Unaffected Recorded Supplier:       {sim_result['companies_without_unaffected_suppliers']} / {sim_result['total_downstream_reachable']}")
    print(f"  Unaffected Suppliers by Tier:          {sim_result['tier_with_unaffected_distribution']}")
    print(f"  No Unaffected Supplier by Tier:        {sim_result['tier_without_unaffected_distribution']}")

    exposed_df = sim_result["exposed_df"]
    if not exposed_df.empty:
        print("\n[4] SAMPLE DOWNSTREAM EXPOSED COMPANIES (FIRST 10)")
        print(subdivider)
        print(f"  {'Tier':<6} {'ID':<8} {'Company Name':<26} {'Resilience Classification':<33} {'Aff/Tot Sup'}")
        print(f"  {'-'*4} {'-'*6} {'-'*24} {'-'*31} {'-'*11}")
        for _, row in exposed_df.head(10).iterrows():
            sup_str = f"{row['suppliers_in_affected_set_count']}/{row['total_recorded_suppliers']}"
            print(f"  {row['cascade_depth']:<6} {row['company_id']:<8} {row['company_name'][:24]:<26} {row['resilience_classification']:<33} {sup_str}")

    print("\n[5] SCIENTIFIC ASSUMPTIONS & LIMITATIONS")
    print(subdivider)
    for k, v in sim_result["assumptions"].items():
        print(f"  * {k}: {v}")

    print("\n" + divider + "\n")


def run_comparative_suite(companies: List[str]) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    Run simulations across multiple benchmark companies and produce comparative cross-scenario tables.
    """
    simulator = DisruptionSimulator()
    results_dir = get_results_dir()

    summary_rows = []
    full_scenarios_dict = {}

    print("\n" + "=" * 80)
    print("      EXECUTING SUPPLIER DISRUPTION SIMULATION TEST SUITE")
    print("=" * 80)

    for comp in companies:
        sim_res = simulator.run_simulation(comp)
        print_simulation_terminal_summary(sim_res)
        
        # Save artifacts
        csv_p, json_p = save_simulation_artifacts(sim_res, results_dir)
        chart_p = generate_disruption_visualization(sim_res, simulator.master_graph, results_dir)
        print(f"  Saved artifacts for {sim_res['target_company_name']}:")
        print(f"   - CSV:   {csv_p.name}")
        print(f"   - JSON:  {json_p.name}")
        print(f"   - Chart: {chart_p.name}\n")

        summary_rows.append({
            "target_id": sim_res["target_company_id"],
            "target_name": sim_res["target_company_name"],
            "sector": sim_res["target_sector"],
            "direct_customers": sim_res["total_direct_customers"],
            "downstream_reachable": sim_res["total_downstream_reachable"],
            "indirectly_exposed": sim_res["total_indirectly_exposed"],
            "max_cascade_depth": sim_res["maximum_cascade_depth"],
            "with_alternative_suppliers": sim_res["companies_with_alternative_suppliers"],
            "with_unaffected_suppliers": sim_res["companies_with_unaffected_suppliers"],
            "solely_dependent": sim_res["solely_dependent_companies"],
            "pct_network_exposed": sim_res["percentage_of_network_exposed"]
        })

        # Keep JSON version
        clean_json = {k: v for k, v in sim_res.items() if k != "exposed_df"}
        full_scenarios_dict[sim_res["target_company_id"]] = clean_json

    comp_df = pd.DataFrame(summary_rows)
    comp_csv_path = results_dir / "disruption_comparative_summary.csv"
    comp_df.to_csv(comp_csv_path, index=False)

    all_json_path = results_dir / "disruption_all_scenarios.json"
    with open(all_json_path, "w", encoding="utf-8") as f:
        json.dump(full_scenarios_dict, f, indent=4)

    print("=" * 80)
    print("COMPARATIVE SCENARIOS SUMMARY TABLE:")
    print(comp_df.to_string(index=False))
    print("=" * 80)
    print(f"Comparative summary saved to: {comp_csv_path.name}")
    print(f"All scenarios JSON saved to: {all_json_path.name}\n")

    return comp_df, full_scenarios_dict


def main():
    parser = argparse.ArgumentParser(description="Supply Chain Cascade Simulator - Supplier Disruption Simulation")
    parser.add_argument("--company", type=str, default=None, help="Company ID or name to simulate (e.g. 'Amazon', 'nvda', 'Microsoft')")
    parser.add_argument("--suite", action="store_true", help="Run comparative benchmark suite on Amazon, Microsoft, Nvidia")
    args = parser.parse_args()

    results_dir = get_results_dir()

    if args.company:
        simulator = DisruptionSimulator()
        sim_res = simulator.run_simulation(args.company)
        print_simulation_terminal_summary(sim_res)
        csv_p, json_p = save_simulation_artifacts(sim_res, results_dir)
        chart_p = generate_disruption_visualization(sim_res, simulator.master_graph, results_dir)
        print(f"Deliverables saved to {results_dir}:")
        print(f" - CSV:   {csv_p.name}")
        print(f" - JSON:  {json_p.name}")
        print(f" - Chart: {chart_p.name}")
    else:
        # Default behavior: run benchmark suite on Amazon, Microsoft, Nvidia and additional test companies
        test_firms = ["Amazon", "Microsoft", "Nvidia"]
        run_comparative_suite(test_firms)


if __name__ == "__main__":
    main()

