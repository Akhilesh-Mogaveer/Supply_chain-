"""Scenario recommendation and risk comparison endpoints."""

from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, Query

from app.core.dependencies import EngineRegistry, get_engine_registry
from app.schemas.common import ApiResponse
from app.schemas.scenario import RecommendedScenarioItem, ScenarioRiskComparisonItem
from app.services import scenario_service
from app.utils.response_utils import build_response

router = APIRouter(prefix="/scenarios", tags=["Scenario Intelligence"])


def _flatten_scenario_ids(raw_values: Optional[List[str]]) -> Optional[List[str]]:
    if not raw_values:
        return None
    flattened: List[str] = []
    for item in raw_values:
        for part in item.split(","):
            cleaned = part.strip()
            if cleaned:
                flattened.append(cleaned)
    return flattened or None


@router.get("/recommended", response_model=ApiResponse[List[RecommendedScenarioItem]])
def get_recommended_scenarios(
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return curated Phase 5 recommended multi-supplier disruption scenarios."""
    items = scenario_service.get_recommended_scenarios(registry)
    return build_response(
        message="Recommended disruption scenarios retrieved successfully",
        data=items,
        meta={"count": len(items)},
    )


@router.get("/compare", response_model=ApiResponse[List[ScenarioRiskComparisonItem]])
def compare_scenarios(
    scenario_ids: Optional[List[str]] = Query(
        default=None,
        description="Scenario IDs to compare (repeat param or pass comma-separated IDs).",
    ),
    scenario_type: Optional[str] = Query(
        default=None,
        pattern="^(single|multi)$",
        description="Filter by scenario_type ('single' or 'multi').",
    ),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Compare risk metrics across single and multi-supplier scenarios with consistent denominators."""
    parsed_ids = _flatten_scenario_ids(scenario_ids)
    result = scenario_service.compare_scenarios(
        registry=registry,
        scenario_ids=parsed_ids,
        scenario_type=scenario_type,
    )
    return build_response(
        message="Scenario risk comparison retrieved successfully",
        data=result["scenarios"],
        meta={
            "count": len(result["scenarios"]),
            "available_scenario_ids": result["available_scenario_ids"],
        },
    )
