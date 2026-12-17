"""Health check endpoint (`GET /api/v1/health`)."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.config import Settings
from app.core.dependencies import EngineRegistry, get_app_settings, get_engine_registry
from app.schemas.common import ApiResponse, HealthData
from app.utils.path_utils import (
    resolve_processed_dataset_paths,
    resolve_raw_dataset_paths,
)
from app.utils.response_utils import build_response

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=ApiResponse[HealthData])
def health_check(
    settings: Settings = Depends(get_app_settings),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Verify API readiness, SCCS engine availability, and dataset presence."""
    datasets_ok = False
    engine_ok = False
    nodes = None
    edges = None

    try:
        resolve_processed_dataset_paths(settings)
        resolve_raw_dataset_paths(settings)
        datasets_ok = True
    except Exception:
        datasets_ok = False

    if datasets_ok:
        try:
            graph = registry.get_master_graph()
            nodes = graph.number_of_nodes()
            edges = graph.number_of_edges()
            engine_ok = nodes > 0
        except Exception:
            engine_ok = False

    status_label = "healthy" if (datasets_ok and engine_ok) else "degraded"
    payload = {
        "status": status_label,
        "app_name": settings.APP_NAME,
        "app_version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT,
        "engine_available": engine_ok,
        "datasets_available": datasets_ok,
        "master_graph_nodes": nodes,
        "master_graph_edges": edges,
    }
    return build_response(
        message="SCCS backend health status retrieved successfully",
        data=payload,
    )
