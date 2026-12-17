"""Single- and multi-supplier disruption simulation endpoints."""

from __future__ import annotations

import anyio
from fastapi import APIRouter, Depends

from app.core.dependencies import EngineRegistry, get_engine_registry
from app.schemas.common import ApiResponse
from app.schemas.simulation import (
    MultiSimulationData,
    MultiSimulationRequest,
    SingleSimulationData,
    SingleSimulationRequest,
)
from app.services import simulation_service
from app.utils.response_utils import build_response

router = APIRouter(prefix="/simulations", tags=["Disruption Simulations"])


@router.post("/single", response_model=ApiResponse[SingleSimulationData])
async def run_single_simulation(
    payload: SingleSimulationRequest,
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Simulate disruption of a single target supplier using the Phase 3 SCCS BFS engine."""
    data = await anyio.to_thread.run_sync(
        simulation_service.execute_single_simulation,
        registry,
        payload.target_company_id,
        payload.scenario_id,
    )
    return build_response(
        message="Single-supplier disruption simulation completed successfully",
        data=data,
    )


@router.post("/multiple", response_model=ApiResponse[MultiSimulationData])
async def run_multi_simulation(
    payload: MultiSimulationRequest,
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Simulate simultaneous disruption of multiple suppliers using the Phase 4 union-reachability engine."""
    data = await anyio.to_thread.run_sync(
        simulation_service.execute_multi_simulation,
        registry,
        payload.target_company_ids,
        payload.scenario_id,
    )
    return build_response(
        message="Multiple-supplier disruption simulation completed successfully",
        data=data,
    )
