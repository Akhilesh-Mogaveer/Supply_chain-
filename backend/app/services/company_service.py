"""Company directory and single-company structural profile service."""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

from app.core.dependencies import EngineRegistry
from app.core.exceptions import CompanyNotFoundError
from app.services.network_service import (
    load_criticality_dataframe,
    load_network_metrics_dataframes,
    load_vulnerability_dataframe,
)
from app.utils.response_utils import paginate_items, to_json_safe
from sccs.simulation.disruption_simulator import resolve_company_node


def list_companies(
    registry: EngineRegistry,
    search: Optional[str] = None,
    sector: Optional[str] = None,
    country: Optional[str] = None,
    sort_by: str = "company_name",
    sort_order: str = "asc",
    page: int = 1,
    page_size: int = 50,
) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """Return paginated, searchable, sortable company records from the master graph and analytics."""
    G = registry.get_master_graph()
    adv_df, role_df = load_network_metrics_dataframes(registry)
    crit_df = load_criticality_dataframe(registry)
    vuln_df = load_vulnerability_dataframe(registry)

    adv_map = adv_df.set_index("company_id").to_dict(orient="index")
    role_map = role_df.set_index("company_id").to_dict(orient="index")
    crit_map = crit_df.set_index("company_id").to_dict(orient="index")
    vuln_map = vuln_df.set_index("company_id").to_dict(orient="index")

    search_q = search.strip().lower() if search and search.strip() else None
    sector_q = sector.strip().lower() if sector and sector.strip() else None
    country_q = country.strip().lower() if country and country.strip() else None

    records: List[Dict[str, Any]] = []
    for cid in G.nodes():
        attrs = G.nodes[cid]
        name = str(attrs.get("name", cid))
        c_sector = attrs.get("sector")
        c_country = attrs.get("country")

        if search_q and search_q not in str(cid).lower() and search_q not in name.lower():
            continue
        if sector_q and str(c_sector or "").strip().lower() != sector_q:
            continue
        if country_q and str(c_country or "").strip().lower() != country_q:
            continue

        adv = adv_map.get(cid, {})
        role = role_map.get(cid, {})
        crit = crit_map.get(cid, {})
        vuln = vuln_map.get(cid, {})

        records.append({
            "company_id": str(cid),
            "company_name": name,
            "country": to_json_safe(c_country),
            "sector": to_json_safe(c_sector),
            "segment": to_json_safe(attrs.get("segment")),
            "in_degree": int(G.in_degree(cid)),
            "out_degree": int(G.out_degree(cid)),
            "total_degree": int(G.in_degree(cid) + G.out_degree(cid)),
            "betweenness_centrality": to_json_safe(adv.get("betweenness_centrality")),
            "structural_role": to_json_safe(role.get("structural_role")),
            "supplier_criticality_score": to_json_safe(crit.get("supplier_criticality_score")),
            "criticality_category": to_json_safe(crit.get("criticality_category")),
            "structural_vulnerability_score": to_json_safe(vuln.get("structural_vulnerability_score")),
            "vulnerability_category": to_json_safe(vuln.get("vulnerability_category")),
        })

    reverse = sort_order.lower() == "desc"
    valid_sort_fields = {
        "company_name",
        "company_id",
        "in_degree",
        "out_degree",
        "total_degree",
        "betweenness_centrality",
        "supplier_criticality_score",
        "structural_vulnerability_score",
    }
    key_field = sort_by if sort_by in valid_sort_fields else "company_name"

    def _sort_key(item: Dict[str, Any]) -> Any:
        val = item.get(key_field)
        if isinstance(val, str):
            return val.lower()
        return val if val is not None else -1.0

    records.sort(key=_sort_key, reverse=reverse)
    return paginate_items(records, page=page, page_size=page_size)


def get_company_detail(registry: EngineRegistry, company_id: str) -> Dict[str, Any]:
    """
    Return full recorded company profile, upstream suppliers, downstream customers,
    network metrics, and criticality/vulnerability scores. Raises CompanyNotFoundError (404).
    """
    G = registry.get_master_graph()
    try:
        resolved_id = resolve_company_node(G, company_id)
    except KeyError as exc:
        raise CompanyNotFoundError(f"Company '{company_id}' was not found.") from exc
    except ValueError as exc:
        raise CompanyNotFoundError(str(exc)) from exc

    adv_df, role_df = load_network_metrics_dataframes(registry)
    crit_df = load_criticality_dataframe(registry)
    vuln_df = load_vulnerability_dataframe(registry)

    adv_row = adv_df[adv_df["company_id"] == resolved_id].to_dict(orient="records")
    role_row = role_df[role_df["company_id"] == resolved_id].to_dict(orient="records")
    crit_row = crit_df[crit_df["company_id"] == resolved_id].to_dict(orient="records")
    vuln_row = vuln_df[vuln_df["company_id"] == resolved_id].to_dict(orient="records")

    adv = adv_row[0] if adv_row else {}
    role = role_row[0] if role_row else {}
    crit = crit_row[0] if crit_row else {}
    vuln = vuln_row[0] if vuln_row else {}

    attrs = G.nodes[resolved_id]

    def _rel_item(nid: str) -> Dict[str, Any]:
        node_attrs = G.nodes[nid]
        return {
            "company_id": str(nid),
            "company_name": str(node_attrs.get("name", nid)),
            "sector": to_json_safe(node_attrs.get("sector")),
            "country": to_json_safe(node_attrs.get("country")),
            "segment": to_json_safe(node_attrs.get("segment")),
        }

    suppliers = sorted(
        (_rel_item(pid) for pid in G.predecessors(resolved_id)),
        key=lambda x: x["company_name"].lower(),
    )
    customers = sorted(
        (_rel_item(sid) for sid in G.successors(resolved_id)),
        key=lambda x: x["company_name"].lower(),
    )

    in_d = int(G.in_degree(resolved_id))
    out_d = int(G.out_degree(resolved_id))

    return {
        "company_id": str(resolved_id),
        "company_name": str(attrs.get("name", resolved_id)),
        "country": to_json_safe(attrs.get("country")),
        "sector": to_json_safe(attrs.get("sector")),
        "segment": to_json_safe(attrs.get("segment")),
        "recorded_suppliers_count": len(suppliers),
        "recorded_customers_count": len(customers),
        "recorded_suppliers": suppliers,
        "recorded_customers": customers,
        "network_metrics": {
            "in_degree": in_d,
            "out_degree": out_d,
            "total_degree": in_d + out_d,
            "in_degree_centrality": to_json_safe(adv.get("in_degree_centrality")),
            "out_degree_centrality": to_json_safe(adv.get("out_degree_centrality")),
            "betweenness_centrality": to_json_safe(adv.get("betweenness_centrality")),
            "is_source": in_d == 0,
            "is_sink": out_d == 0,
            "is_isolated": in_d == 0 and out_d == 0,
            "component_id": to_json_safe(adv.get("component_id")),
            "component_size": to_json_safe(adv.get("component_size")),
            "structural_role": to_json_safe(role.get("structural_role")),
        },
        "risk_information": {
            "supplier_criticality_score": to_json_safe(crit.get("supplier_criticality_score")),
            "criticality_rank": to_json_safe(crit.get("criticality_rank")),
            "criticality_category": to_json_safe(crit.get("criticality_category")),
            "criticality_explanation": to_json_safe(crit.get("criticality_explanation")),
            "downstream_reachable_count": to_json_safe(crit.get("downstream_reachable_count")),
            "downstream_reachability_pct": to_json_safe(crit.get("downstream_reachability_pct")),
            "max_cascade_depth": to_json_safe(crit.get("max_cascade_depth")),
            "structural_vulnerability_score": to_json_safe(vuln.get("structural_vulnerability_score")),
            "vulnerability_rank": to_json_safe(vuln.get("vulnerability_rank")),
            "vulnerability_category": to_json_safe(vuln.get("vulnerability_category")),
            "vulnerability_explanation": to_json_safe(vuln.get("vulnerability_explanation")),
            "supplier_concentration_index": to_json_safe(vuln.get("supplier_concentration_index")),
            "is_single_recorded_supplier": to_json_safe(vuln.get("is_single_recorded_supplier")),
            "upstream_exposure_count": to_json_safe(vuln.get("upstream_exposure_count")),
            "unbuffered_exposure_count": to_json_safe(vuln.get("unbuffered_exposure_count")),
        },
    }
