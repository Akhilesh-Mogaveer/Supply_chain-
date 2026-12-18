"""Read-only structural exposure extraction from existing SCCS Phase 1-5 outputs."""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional

import networkx as nx
import pandas as pd

from sccs_combined.schemas import (
    StructuralDisruptionImpactSummary,
    StructuralExposureRecord,
    StructuralSourceRecord,
)


def _safe_float(val: Any) -> Optional[float]:
    if val is None:
        return None
    try:
        f = float(val)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(f) or math.isinf(f) else f


def _safe_int(val: Any) -> Optional[int]:
    if val is None:
        return None
    try:
        f = float(val)
    except (TypeError, ValueError):
        return None
    if math.isnan(f) or math.isinf(f):
        return None
    return int(f)


def _safe_str(val: Any) -> Optional[str]:
    if val is None:
        return None
    if isinstance(val, float) and math.isnan(val):
        return None
    s = str(val).strip()
    return s if s else None


def _df_index_by_company(df: Optional[pd.DataFrame]) -> Dict[str, Dict[str, Any]]:
    if df is None or df.empty or "company_id" not in df.columns:
        return {}
    out: Dict[str, Dict[str, Any]] = {}
    for row in df.to_dict(orient="records"):
        cid = _safe_str(row.get("company_id"))
        if cid is not None and cid not in out:
            out[cid] = row
    return out


def extract_structural_exposure_map(
    G: nx.DiGraph,
    adv_df: Optional[pd.DataFrame] = None,
    role_df: Optional[pd.DataFrame] = None,
    crit_df: Optional[pd.DataFrame] = None,
    vuln_df: Optional[pd.DataFrame] = None,
) -> Dict[str, StructuralExposureRecord]:
    """
    Extract structural network metrics and disruption impact summaries per node without modifying
    `G` or recalculating Phase 1-5 formulas. Missing precomputed metrics stay `None` and are
    explicitly listed in `missing_metrics`.
    """
    n_nodes = G.number_of_nodes()
    n_edges = G.number_of_edges()
    graph_snapshot = f"master_graph ({n_nodes} nodes, {n_edges} edges, unweighted directed)"

    adv_map = _df_index_by_company(adv_df)
    role_map = _df_index_by_company(role_df)
    crit_map = _df_index_by_company(crit_df)
    vuln_map = _df_index_by_company(vuln_df)

    # Fallback WCC lookup only if `adv_df` did not supply `component_id`
    wccs = sorted(nx.weakly_connected_components(G), key=len, reverse=True)
    wcc_lookup: Dict[str, Dict[str, Any]] = {}
    for idx, comp in enumerate(wccs, start=1):
        for nid in comp:
            wcc_lookup[str(nid)] = {"component_id": f"WCC-{idx}", "component_size": len(comp)}

    exposure_map: Dict[str, StructuralExposureRecord] = {}
    for nid in sorted(str(n) for n in G.nodes()):
        attrs = G.nodes[nid]
        in_d = int(G.in_degree(nid))
        out_d = int(G.out_degree(nid))
        total_d = in_d + out_d

        adv = adv_map.get(nid, {})
        role = role_map.get(nid, {})
        crit = crit_map.get(nid, {})
        vuln = vuln_map.get(nid, {})

        betw = _safe_float(adv.get("betweenness_centrality"))
        if betw is None:
            betw = _safe_float(crit.get("betweenness_centrality"))

        downstream_reachable = _safe_int(crit.get("downstream_reachable_count"))
        downstream_reach_pct = _safe_float(crit.get("downstream_reachability_pct"))
        max_depth = _safe_int(crit.get("max_cascade_depth"))
        resilient_ds = _safe_int(crit.get("resilient_downstream_count"))
        non_resilient_ds = _safe_int(crit.get("non_resilient_downstream_count"))
        downstream_res_pct = _safe_float(crit.get("downstream_resilience_pct"))

        upstream_exp = _safe_int(vuln.get("upstream_exposure_count"))
        unbuf_exp = _safe_int(vuln.get("unbuffered_exposure_count"))

        crit_score = _safe_float(crit.get("supplier_criticality_score"))
        crit_rank = _safe_int(crit.get("criticality_rank"))
        crit_cat = _safe_str(crit.get("criticality_category"))

        vuln_score = _safe_float(vuln.get("structural_vulnerability_score"))
        vuln_rank = _safe_int(vuln.get("vulnerability_rank"))
        vuln_cat = _safe_str(vuln.get("vulnerability_category"))

        comp_id = _safe_str(adv.get("component_id")) or wcc_lookup.get(nid, {}).get("component_id")
        comp_size = _safe_int(adv.get("component_size"))
        if comp_size is None:
            comp_size = wcc_lookup.get(nid, {}).get("component_size")
        struct_role = _safe_str(role.get("structural_role"))

        indirect_ds: Optional[int] = None
        if downstream_reachable is not None:
            indirect_ds = max(0, downstream_reachable - out_d)

        missing_metrics: List[str] = []
        if betw is None:
            missing_metrics.append("betweenness_centrality")
        if downstream_reachable is None:
            missing_metrics.append("downstream_reachable_count")
        if crit_score is None:
            missing_metrics.append("structural_criticality_score")
        if vuln_score is None:
            missing_metrics.append("structural_vulnerability_score")
        if upstream_exp is None:
            missing_metrics.append("upstream_exposure_count")
        if struct_role is None:
            missing_metrics.append("structural_role")

        source_records: List[StructuralSourceRecord] = [
            StructuralSourceRecord(
                dataset="data/processed/clean_companies.csv & clean_relations.csv",
                record_id=nid,
                graph_snapshot=graph_snapshot,
                metric_source="degree & connected_components",
            )
        ]
        if adv:
            source_records.append(
                StructuralSourceRecord(
                    dataset="results/analysis/advanced_network_metrics.csv",
                    record_id=nid,
                    graph_snapshot=graph_snapshot,
                    metric_source="betweenness_centrality & component_membership",
                )
            )
        if crit:
            source_records.append(
                StructuralSourceRecord(
                    dataset="results/risk_intelligence/supplier_criticality_ranking.csv",
                    record_id=nid,
                    graph_snapshot=graph_snapshot,
                    metric_source="supplier_criticality & downstream_resilience_summary",
                )
            )
        if vuln:
            source_records.append(
                StructuralSourceRecord(
                    dataset="results/risk_intelligence/supplier_vulnerability_ranking.csv",
                    record_id=nid,
                    graph_snapshot=graph_snapshot,
                    metric_source="structural_vulnerability & upstream_exposure",
                )
            )

        has_exposure = (
            total_d > 0
            or (downstream_reachable is not None and downstream_reachable > 0)
            or (upstream_exp is not None and upstream_exp > 0)
        )

        exposure_map[nid] = StructuralExposureRecord(
            company_id=nid,
            company_name=_safe_str(attrs.get("name")) or nid,
            sector=_safe_str(attrs.get("sector")),
            country=_safe_str(attrs.get("country")),
            segment=_safe_str(attrs.get("segment")),
            in_degree=in_d,
            out_degree=out_d,
            total_degree=total_d,
            betweenness_centrality=betw,
            downstream_reachable_count=downstream_reachable,
            downstream_reachability_pct=downstream_reach_pct,
            upstream_exposure_count=upstream_exp,
            unbuffered_exposure_count=unbuf_exp,
            structural_criticality_score=crit_score,
            criticality_rank=crit_rank,
            criticality_category=crit_cat,
            structural_vulnerability_score=vuln_score,
            vulnerability_rank=vuln_rank,
            vulnerability_category=vuln_cat,
            component_id=comp_id,
            component_size=comp_size,
            structural_role=struct_role,
            disruption_impact_summary=StructuralDisruptionImpactSummary(
                direct_customers_count=out_d,
                indirect_companies_count=indirect_ds,
                downstream_reachable_count=downstream_reachable,
                downstream_reachability_pct=downstream_reach_pct,
                max_cascade_depth=max_depth,
                companies_with_unaffected_suppliers=resilient_ds,
                companies_without_unaffected_suppliers=non_resilient_ds,
                structural_resilience_percentage=downstream_res_pct,
            ),
            has_structural_exposure=has_exposure,
            metrics_available=len(missing_metrics) == 0,
            missing_metrics=missing_metrics,
            source_records=source_records,
        )

    return exposure_map
