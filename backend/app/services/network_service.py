"""Network topology summary, graph serialization, and shared read-only metric loaders."""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Set, Tuple

import pandas as pd

from app.core.dependencies import EngineRegistry
from app.utils.path_utils import resolve_results_file
from app.utils.response_utils import to_json_safe
from sccs.network.network_analysis import (
    build_full_metrics_dataframe,
    calculate_betweenness_metrics,
    calculate_components_metrics,
    calculate_degree_metrics,
    calculate_network_statistics,
    perform_critical_company_analysis,
)


def load_network_metrics_dataframes(registry: EngineRegistry) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """
    Return `(advanced_metrics_df, critical_company_df)` from verified Phase 2 outputs,
    falling back to live computation from `sccs.network.network_analysis` when absent.
    """
    settings = registry.settings
    adv_path = resolve_results_file(settings, "analysis", "advanced_network_metrics.csv")
    crit_path = resolve_results_file(settings, "analysis", "critical_company_analysis.csv")

    adv_df = registry.load_csv_cached("analysis:advanced_metrics", adv_path)
    crit_df = registry.load_csv_cached("analysis:critical_company", crit_path)
    if adv_df is not None and crit_df is not None:
        return adv_df, crit_df

    def _compute() -> Tuple[pd.DataFrame, pd.DataFrame]:
        G = registry.get_master_graph()
        deg = calculate_degree_metrics(G)
        betw = calculate_betweenness_metrics(G)
        comp = calculate_components_metrics(G)
        full_df = build_full_metrics_dataframe(G, deg, betw, comp)
        company_crit_df = perform_critical_company_analysis(full_df)
        return full_df, company_crit_df

    computed_adv, computed_crit = registry.get_or_load_cached(
        "analysis:computed_metrics_pair",
        (),
        _compute,
    )
    return (
        adv_df if adv_df is not None else computed_adv.copy(),
        crit_df if crit_df is not None else computed_crit.copy(),
    )


def load_criticality_dataframe(registry: EngineRegistry) -> pd.DataFrame:
    """
    Return Phase 5 supplier criticality DataFrame from verified CSV or live engine calculation.
    """
    from sccs.risk_intelligence.risk_intelligence import compute_supplier_criticality

    csv_path = resolve_results_file(
        registry.settings, "risk_intelligence", "supplier_criticality_ranking.csv"
    )
    cached_df = registry.load_csv_cached("risk:criticality_df", csv_path)
    if cached_df is not None:
        return cached_df

    def _compute() -> pd.DataFrame:
        G = registry.get_master_graph()
        sim = registry.get_simulator()
        crit_df, _, _, _ = compute_supplier_criticality(G, simulator=sim)
        return crit_df

    return registry.get_or_load_cached("risk:computed_criticality_df", (), _compute).copy()


def load_vulnerability_dataframe(registry: EngineRegistry) -> pd.DataFrame:
    """
    Return Phase 5 structural vulnerability DataFrame from verified CSV or live engine calculation.
    """
    from sccs.risk_intelligence.risk_intelligence import (
        compute_supplier_criticality,
        compute_supplier_vulnerability,
    )

    csv_path = resolve_results_file(
        registry.settings, "risk_intelligence", "supplier_vulnerability_ranking.csv"
    )
    cached_df = registry.load_csv_cached("risk:vulnerability_df", csv_path)
    if cached_df is not None:
        return cached_df

    def _compute() -> pd.DataFrame:
        G = registry.get_master_graph()
        sim = registry.get_simulator()
        crit_df, _, upstream_exp, unbuf_exp = compute_supplier_criticality(G, simulator=sim)
        return compute_supplier_vulnerability(G, crit_df, upstream_exp, unbuf_exp)

    return registry.get_or_load_cached("risk:computed_vulnerability_df", (), _compute).copy()


def get_network_summary(registry: EngineRegistry) -> Dict[str, Any]:
    """Return global topological network statistics from Phase 2 reports or SCCS engine."""
    summary_path = resolve_results_file(registry.settings, "analysis", "network_summary.json")
    summary_json = registry.load_json_cached("analysis:summary_json", summary_path)
    if summary_json is not None:
        return {
            **summary_json,
            "is_directed": True,
            "relationship_direction": "supplier_id -> customer_id",
        }

    def _compute() -> Dict[str, Any]:
        G = registry.get_master_graph()
        deg = calculate_degree_metrics(G)
        comp = calculate_components_metrics(G)
        stats = calculate_network_statistics(G, deg, comp)
        stats["top_10_betweenness_centrality"] = []
        stats["top_10_out_degree"] = []
        stats["top_10_in_degree"] = []
        return stats

    computed = registry.get_or_load_cached("analysis:computed_summary_json", (), _compute)
    return {
        **to_json_safe(computed),
        "is_directed": True,
        "relationship_direction": "supplier_id -> customer_id",
    }


def get_network_graph(
    registry: EngineRegistry,
    limit: Optional[int] = None,
    offset: int = 0,
    sector: Optional[str] = None,
    search: Optional[str] = None,
    include_scores: bool = True,
) -> Dict[str, Any]:
    """
    Serialize nodes and directed edges for frontend visualization without inventing missing fields.
    When `limit` or filters are applied, returns matching node slice plus edges connecting them.
    """
    G = registry.get_master_graph()
    adv_df, _ = load_network_metrics_dataframes(registry)
    betw_map = dict(zip(adv_df["company_id"], adv_df["betweenness_centrality"]))

    crit_lookup: Dict[str, Dict[str, Any]] = {}
    vuln_lookup: Dict[str, Dict[str, Any]] = {}
    if include_scores:
        crit_df = load_criticality_dataframe(registry)
        vuln_df = load_vulnerability_dataframe(registry)
        crit_lookup = crit_df.set_index("company_id").to_dict(orient="index")
        vuln_lookup = vuln_df.set_index("company_id").to_dict(orient="index")

    sector_q = sector.strip().lower() if sector and sector.strip() else None
    search_q = search.strip().lower() if search and search.strip() else None

    all_nodes: List[Dict[str, Any]] = []
    for node_id in sorted(G.nodes(), key=lambda nid: (str(G.nodes[nid].get("name", nid)).lower(), str(nid))):
        attrs = G.nodes[node_id]
        name = str(attrs.get("name", node_id))
        node_sector = attrs.get("sector")
        if sector_q and str(node_sector or "").strip().lower() != sector_q:
            continue
        if search_q and search_q not in str(node_id).lower() and search_q not in name.lower():
            continue

        crit_info = crit_lookup.get(node_id, {})
        vuln_info = vuln_lookup.get(node_id, {})

        all_nodes.append({
            "company_id": str(node_id),
            "company_name": name,
            "country": to_json_safe(attrs.get("country")),
            "sector": to_json_safe(node_sector),
            "segment": to_json_safe(attrs.get("segment")),
            "in_degree": int(G.in_degree(node_id)),
            "out_degree": int(G.out_degree(node_id)),
            "total_degree": int(G.in_degree(node_id) + G.out_degree(node_id)),
            "betweenness_centrality": to_json_safe(betw_map.get(node_id)),
            "criticality_score": to_json_safe(crit_info.get("supplier_criticality_score")),
            "criticality_category": to_json_safe(crit_info.get("criticality_category")),
            "vulnerability_score": to_json_safe(vuln_info.get("structural_vulnerability_score")),
            "vulnerability_category": to_json_safe(vuln_info.get("vulnerability_category")),
        })

    sliced_nodes = all_nodes[offset:] if limit is None else all_nodes[offset : offset + limit]
    included_ids: Set[str] = {n["company_id"] for n in sliced_nodes}

    edges: List[Dict[str, Any]] = [
        {
            "source_company_id": str(src),
            "target_company_id": str(dst),
            "relationship_direction": "supplier_to_customer",
        }
        for src, dst in G.edges()
        if str(src) in included_ids and str(dst) in included_ids
    ]

    return {
        "nodes": sliced_nodes,
        "edges": edges,
        "total_graph_nodes": G.number_of_nodes(),
        "total_graph_edges": G.number_of_edges(),
        "returned_nodes": len(sliced_nodes),
        "returned_edges": len(edges),
    }
