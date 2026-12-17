"""Phase 3 structural resilience endpoint (`GET /api/v1/resilience/{company_id}`)."""

from __future__ import annotations

import anyio
from fastapi import APIRouter, Depends

from app.core.dependencies import EngineRegistry, get_engine_registry
from app.schemas.common import ApiResponse
from app.schemas.risk import ResilienceSummaryData
from app.services import resilience_service
from app.utils.response_utils import build_response

router = APIRouter(prefix="/resilience", tags=["Structural Resilience"])


@router.get("/{company_id}", response_model=ApiResponse[ResilienceSummaryData])
async def get_company_resilience(
    company_id: str,
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return Phase 3 structural supplier redundancy breakdown for a disrupted target company."""
    data = await anyio.to_thread.run_sync(
        resilience_service.get_company_resilience,
        registry,
        company_id,
    )
    return build_response(
        message="Structural resilience analysis retrieved successfully",
        data=data,
    )
