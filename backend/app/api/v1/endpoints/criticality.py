"""Supplier criticality endpoints (`/api/v1/risks/criticality`)."""

from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, Query

from app.core.dependencies import EngineRegistry, get_engine_registry
from app.schemas.common import ApiResponse
from app.schemas.risk import CriticalityDetailData, CriticalityItem
from app.services import criticality_service
from app.utils.response_utils import build_response

router = APIRouter(prefix="/risks/criticality", tags=["Risk Intelligence - Criticality"])


@router.get("", response_model=ApiResponse[List[CriticalityItem]])
def list_criticality(
    search: Optional[str] = Query(default=None, description="Search by company ID or name."),
    risk_category: Optional[str] = Query(
        default=None, description="Filter by criticality category (Critical, High, Moderate, Low, Minimal)."
    ),
    active_suppliers_only: bool = Query(
        default=False, description="When true, return only suppliers with out_degree > 0."
    ),
    sort_order: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=250),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return paginated supplier criticality rankings from Phase 5."""
    items, meta = criticality_service.list_criticality_rankings(
        registry=registry,
        search=search,
        risk_category=risk_category,
        active_suppliers_only=active_suppliers_only,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )
    meta["scientific_note"] = (
        "Criticality scores in [0, 100] reflect structural graph reach and centrality, "
        "not failure probabilities or financial risk."
    )
    return build_response(
        message="Supplier criticality rankings retrieved successfully",
        data=items,
        meta=meta,
    )


@router.get("/{company_id}", response_model=ApiResponse[CriticalityDetailData])
def get_criticality_detail(
    company_id: str,
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return criticality score, normalized components, and weighted contributions for a company."""
    data = criticality_service.get_company_criticality(registry, company_id)
    return build_response(
        message="Supplier criticality details retrieved successfully",
        data=data,
    )
