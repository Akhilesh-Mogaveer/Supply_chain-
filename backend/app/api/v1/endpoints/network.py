"""Network topology summary and visualization graph endpoints."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.core.dependencies import EngineRegistry, get_engine_registry
from app.schemas.common import ApiResponse
from app.schemas.network import NetworkGraphData, NetworkSummaryData
from app.services import network_service
from app.utils.response_utils import build_response

router = APIRouter(prefix="/network", tags=["Network"])


@router.get("/summary", response_model=ApiResponse[NetworkSummaryData])
def read_network_summary(
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return global topological properties of the directed supply-chain graph."""
    data = network_service.get_network_summary(registry)
    return build_response(
        message="Network summary retrieved successfully",
        data=data,
    )


@router.get("/graph", response_model=ApiResponse[NetworkGraphData])
def read_network_graph(
    limit: Optional[int] = Query(default=None, ge=1, le=250, description="Optional node count limit."),
    offset: int = Query(default=0, ge=0, description="Zero-based offset for node slicing."),
    sector: Optional[str] = Query(default=None, description="Optional exact sector filter."),
    search: Optional[str] = Query(default=None, description="Optional case-insensitive ID or name search."),
    include_scores: bool = Query(default=True, description="Include Phase 5 criticality & vulnerability scores."),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return JSON-serialized nodes and directed edges for graph visualization."""
    data = network_service.get_network_graph(
        registry=registry,
        limit=limit,
        offset=offset,
        sector=sector,
        search=search,
        include_scores=include_scores,
    )
    return build_response(
        message="Network graph retrieved successfully",
        data=data,
        meta={
            "scientific_note": (
                "Edges represent unweighted binary recorded supplier-to-customer relationships "
                "(no transaction volumes or capacities)."
            )
        },
    )
