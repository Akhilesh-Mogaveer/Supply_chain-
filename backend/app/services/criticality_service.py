"""Supplier criticality ranking and detail service (Phase 5 Module 1)."""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

from app.core.dependencies import EngineRegistry
from app.core.exceptions import CompanyNotFoundError
from app.services.network_service import load_criticality_dataframe
from app.utils.response_utils import dataframe_to_records, paginate_items, to_json_safe
from sccs.risk_intelligence.risk_intelligence import CRITICALITY_WEIGHTS
from sccs.simulation.disruption_simulator import resolve_company_node


def list_criticality_rankings(
    registry: EngineRegistry,
    search: Optional[str] = None,
    risk_category: Optional[str] = None,
    active_suppliers_only: bool = False,
    sort_order: str = "desc",
    page: int = 1,
    page_size: int = 50,
) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """Return paginated, filtered, sorted supplier criticality rankings."""
    df = load_criticality_dataframe(registry)

    if active_suppliers_only:
        df = df[df["out_degree"] > 0]
    if risk_category and risk_category.strip():
        cat_q = risk_category.strip().lower()
        df = df[df["criticality_category"].astype(str).str.lower() == cat_q]
    if search and search.strip():
        q = search.strip().lower()
        mask = (
            df["company_id"].astype(str).str.lower().str.contains(q, regex=False)
            | df["company_name"].astype(str).str.lower().str.contains(q, regex=False)
        )
        df = df[mask]

    ascending = sort_order.lower() == "asc"
    df = df.sort_values(
        by=["supplier_criticality_score", "criticality_rank"],
        ascending=[ascending, True],
    )
    records = dataframe_to_records(df)
    items, meta = paginate_items(records, page=page, page_size=page_size)
    meta["weights"] = to_json_safe(CRITICALITY_WEIGHTS)
    return items, meta


def get_company_criticality(registry: EngineRegistry, company_id: str) -> Dict[str, Any]:
    """Return detailed criticality score, components, and weighted contributions for one company."""
    G = registry.get_master_graph()
    try:
        resolved_id = resolve_company_node(G, company_id)
    except (KeyError, ValueError) as exc:
        raise CompanyNotFoundError(f"Company '{company_id}' was not found.") from exc

    df = load_criticality_dataframe(registry)
    matched = df[df["company_id"] == resolved_id]
    if matched.empty:
        raise CompanyNotFoundError(f"Criticality record for '{company_id}' was not found.")

    record = dataframe_to_records(matched)[0]
    record["weights_used"] = to_json_safe(CRITICALITY_WEIGHTS)
    return record
