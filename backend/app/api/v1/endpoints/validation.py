"""Phase 6 validation report endpoints (`/api/v1/validation/*`)."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Query

from app.core.dependencies import EngineRegistry, get_engine_registry
from app.schemas.common import ApiResponse
from app.schemas.validation import (
    RankStabilityItem,
    SensitivitySchemeItem,
    ValidationSummaryData,
)
from app.services import validation_service
from app.utils.response_utils import build_response

router = APIRouter(prefix="/validation", tags=["Validation & Robustness"])


@router.get("/summary", response_model=ApiResponse[ValidationSummaryData])
def read_validation_summary(
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return Phase 6 validation findings loaded from verified reports."""
    data = validation_service.get_validation_summary(registry)
    return build_response(
        message="Phase 6 validation summary retrieved successfully",
        data=data,
    )


@router.get("/rank-stability", response_model=ApiResponse[List[RankStabilityItem]])
def read_rank_stability(
    search: Optional[str] = Query(default=None, description="Search by company ID or name."),
    consistently_top_10: Optional[bool] = Query(default=None),
    consistently_top_20: Optional[bool] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=250),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return paginated ranking stability results across criticality weighting configurations."""
    items, meta = validation_service.get_rank_stability(
        registry=registry,
        search=search,
        consistently_top_10=consistently_top_10,
        consistently_top_20=consistently_top_20,
        page=page,
        page_size=page_size,
    )
    return build_response(
        message="Criticality rank stability results retrieved successfully",
        data=items,
        meta=meta,
    )


@router.get("/sensitivity", response_model=ApiResponse[List[SensitivitySchemeItem]])
def read_sensitivity_results(
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return Phase 6 criticality weight sensitivity and risk category sensitivity results."""
    result = validation_service.get_sensitivity_results(registry)
    meta: Dict[str, Any] = {
        "risk_category_sensitivity": result["risk_category_sensitivity"],
    }
    return build_response(
        message="Criticality weight sensitivity results retrieved successfully",
        data=result["weight_sensitivity"],
        meta=meta,
    )
