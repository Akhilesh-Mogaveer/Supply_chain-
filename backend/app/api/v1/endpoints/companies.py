"""Company directory and company detail endpoints."""

from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, Query

from app.core.dependencies import EngineRegistry, get_engine_registry
from app.schemas.common import ApiResponse
from app.schemas.company import CompanyDetailData, CompanySummaryItem
from app.services import company_service
from app.utils.response_utils import build_response

router = APIRouter(prefix="/companies", tags=["Companies"])


@router.get("", response_model=ApiResponse[List[CompanySummaryItem]])
def list_companies(
    search: Optional[str] = Query(default=None, description="Filter by company ID or name substring."),
    sector: Optional[str] = Query(default=None, description="Filter by exact sector."),
    country: Optional[str] = Query(default=None, description="Filter by exact country."),
    sort_by: str = Query(
        default="company_name",
        description="Sort field (company_name, company_id, in_degree, out_degree, total_degree, betweenness_centrality, supplier_criticality_score, structural_vulnerability_score).",
    ),
    sort_order: str = Query(default="asc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=250),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return a paginated, searchable, sortable company directory."""
    items, meta = company_service.list_companies(
        registry=registry,
        search=search,
        sector=sector,
        country=country,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )
    return build_response(
        message="Companies retrieved successfully",
        data=items,
        meta=meta,
    )


@router.get("/{company_id}", response_model=ApiResponse[CompanyDetailData])
def get_company_detail(
    company_id: str,
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return recorded suppliers, customers, network metrics, and risk profile for a company."""
    data = company_service.get_company_detail(registry, company_id)
    return build_response(
        message="Company details retrieved successfully",
        data=data,
    )
