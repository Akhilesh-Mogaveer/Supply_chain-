"""Hardened Operational Intelligence API endpoints (`/api/v1/operational`)."""

from __future__ import annotations

from typing import Any, Dict, Optional

import anyio
from fastapi import APIRouter, Depends, Query

from app.core.dependencies import EngineRegistry, get_engine_registry
from app.schemas.common import ApiResponse
from app.schemas.operational import (
    OperationalCatalogData,
    OperationalCompaniesData,
    OperationalCompatibilityApiRequest,
    OperationalCompatibilityData,
    OperationalOverviewData,
    OperationalScenarioValidationData,
    OperationalSimulationApiRequest,
    OperationalSimulationData,
)
from app.services import operational_service
from sccs_operational.schemas import IndustryType
from sccs_operational.simulator import OperationalSimulationRequest

router = APIRouter(prefix="/operational", tags=["Operational Intelligence"])


def _ok(message: str, data: Any, meta: Optional[Dict[str, Any]] = None) -> dict:
    """Fast uniform API envelope for already JSON-safe operational payloads."""
    return {
        "success": True,
        "message": message,
        "data": data,
        "meta": meta or {},
    }

_ERROR_RESPONSES = {
    400: {
        "description": "Invalid business rule, unit/period mismatch, or incompatible supplier-component pair.",
        "content": {
            "application/json": {
                "example": {
                    "success": False,
                    "message": "Supplier 'bwa' (automotive) is incompatible with component 'comp_semi_logic_wafer_euv' (electronics).",
                    "data": None,
                    "meta": {"error_code": "INVALID_SIMULATION_REQUEST"},
                }
            }
        },
    },
    404: {
        "description": "Requested pilot company, facility, component, or product ID was not found.",
        "content": {
            "application/json": {
                "example": {
                    "success": False,
                    "message": "Unknown disrupted_supplier_id 'unknown_co'.",
                    "data": None,
                    "meta": {"error_code": "RESOURCE_NOT_FOUND"},
                }
            }
        },
    },
    422: {
        "description": "Request field or schema validation error.",
        "content": {
            "application/json": {
                "example": {
                    "success": False,
                    "message": "Request validation failed",
                    "data": None,
                    "meta": {"error_code": "VALIDATION_ERROR", "details": []},
                }
            }
        },
    },
}


@router.get(
    "/overview",
    response_model=ApiResponse[OperationalOverviewData],
    summary="Operational Dataset Overview & Evidence Availability",
    description=(
        "Returns multi-industry operational coverage across the 30 pilot companies, product/component/"
        "facility counts, strict provenance breakdown (verified/disclosed vs. candidate vs. scenario-only), "
        "real-data availability status for inventory/capacity/demand, and scenario consistency status."
    ),
    responses={500: {"description": "Operational datasets unavailable or internal error."}},
)
def read_operational_overview(
    refresh: bool = Query(
        default=False,
        description="Set true to force reload of operational CSV files from disk.",
    ),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return Phase O4 operational coverage, availability statuses, and scenario consistency."""
    data = operational_service.get_operational_overview(registry, refresh=refresh)
    return _ok("Operational overview retrieved successfully", data)


@router.get(
    "/companies",
    response_model=ApiResponse[OperationalCompaniesData],
    summary="List Operational Pilot Companies",
    description=(
        "Returns paginated pilot company profiles with explicit separation between manufacturing/processing "
        "sites and non-manufacturing headquarters/legal addresses, plus verified/disclosed vs. candidate "
        "relationship counts."
    ),
    responses={422: _ERROR_RESPONSES[422]},
)
def read_operational_companies(
    industry: Optional[IndustryType] = Query(default=None, description="Optional industry filter."),
    company_id: Optional[str] = Query(default=None, description="Optional exact pilot company ID filter."),
    search: Optional[str] = Query(default=None, description="Optional case-insensitive ID or name search."),
    limit: int = Query(default=50, ge=1, le=250, description="Maximum number of companies to return."),
    offset: int = Query(default=0, ge=0, description="Zero-based offset for pagination."),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """List operational pilot companies with filtering and limit/offset pagination."""
    data = operational_service.list_operational_companies(
        registry,
        industry=industry,
        company_id=company_id,
        search=search,
        limit=limit,
        offset=offset,
    )
    return _ok("Operational companies retrieved successfully", data)


@router.get(
    "/catalog",
    response_model=ApiResponse[OperationalCatalogData],
    summary="Product, Component & BOM Catalog",
    description=(
        "Returns registered products, components, product-to-component BOM mappings (explicitly distinguishing "
        "`formulation_composition` drug labels from `manufacturing_procurement_bom` records), and optionally "
        "segregated `scenario-only` pathways."
    ),
    responses={422: _ERROR_RESPONSES[422]},
)
def read_operational_catalog(
    industry: Optional[IndustryType] = Query(default=None, description="Optional industry filter."),
    product_id: Optional[str] = Query(default=None, description="Optional exact product ID filter."),
    component_id: Optional[str] = Query(default=None, description="Optional exact component ID filter."),
    include_scenario: bool = Query(
        default=True,
        description="Include segregated scenario-only pathways (`false` hides all scenario pathways).",
    ),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return products, components, BOM type mappings, and scenario pathways."""
    data = operational_service.get_operational_catalog(
        registry,
        industry=industry,
        product_id=product_id,
        component_id=component_id,
        include_scenario=include_scenario,
    )
    return _ok("Operational catalog retrieved successfully", data)


@router.get(
    "/scenarios/validate",
    response_model=ApiResponse[OperationalScenarioValidationData],
    summary="Validate Scenario Pathway Consistency",
    description=(
        "Audits scenario relationships, capabilities, inventories, and buyer requirements for component, "
        "unit, period, and pathway coherence without modifying or auto-repairing source CSV files."
    ),
    responses={500: {"description": "Operational datasets unavailable or internal error."}},
)
def read_scenario_validation(
    refresh: bool = Query(
        default=False,
        description="Set true to force reload of operational CSV files before validating.",
    ),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Validate unit, component, period, and pathway consistency across scenario datasets."""
    data = operational_service.validate_operational_scenarios(registry, refresh=refresh)
    return _ok("Scenario consistency validation completed", data)


@router.post(
    "/compatibility",
    response_model=ApiResponse[OperationalCompatibilityData],
    summary="Evaluate Alternative Supplier Compatibility",
    description=(
        "Evaluates candidate alternative suppliers for a buyer + component pair across manufacturing facility "
        "readiness, category/spec matching, buyer qualification, and capacity availability. Performs read-only "
        "assessment (`allocation_performed=false`) and returns explicit statuses: `eligible`, "
        "`conditionally_eligible`, `ineligible`, or `unknown`."
    ),
    responses={400: _ERROR_RESPONSES[400], 404: _ERROR_RESPONSES[404], 422: _ERROR_RESPONSES[422]},
)
async def evaluate_operational_compatibility(
    payload: OperationalCompatibilityApiRequest,
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Assess compatible alternative suppliers without allocating capacity."""
    data = await anyio.to_thread.run_sync(
        operational_service.evaluate_compatibility,
        registry,
        payload.buyer_company_id,
        payload.component_id,
        payload.disrupted_supplier_id,
        tuple(payload.required_spec_keywords),
        payload.include_scenario,
    )
    return _ok(
        "Alternative supplier compatibility evaluation completed",
        data,
        meta={
            "include_scenario": payload.include_scenario,
            "allocation_performed": False,
        },
    )


@router.post(
    "/simulate",
    response_model=ApiResponse[OperationalSimulationData],
    summary="Run Product-Aware Operational Disruption Simulation",
    description=(
        "Simulates supplier or facility disruption along company-component-product pathways under two modes: "
        "`evidence_only` (real disclosed/candidate records only; excludes USD financial inventory, rejects HQ-only "
        "manufacturing, keeps unknown capacities non-allocatable, and refuses unsupported shortages) vs. "
        "`scenario_stress_test` (enforces unit/period consistency and evaluates scenario buffers and pooled "
        "alternative allocations with explicit scenario provenance labels)."
    ),
    responses={400: _ERROR_RESPONSES[400], 404: _ERROR_RESPONSES[404], 422: _ERROR_RESPONSES[422]},
)
async def run_operational_disruption_simulation(
    payload: OperationalSimulationApiRequest,
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Run Phase O3/O4 product-aware operational disruption simulation."""
    sim_req = OperationalSimulationRequest(
        industry=payload.industry,
        disrupted_supplier_id=payload.disrupted_supplier_id,
        disrupted_facility_id=payload.disrupted_facility_id,
        component_id=payload.component_id,
        product_id=payload.product_id,
        mode=payload.mode,
        period=payload.period,
        required_spec_keywords=tuple(payload.required_spec_keywords),
        include_candidate_relationships=payload.include_candidate_relationships,
        allow_conditional_alternatives=payload.allow_conditional_alternatives,
    )
    data = await anyio.to_thread.run_sync(
        operational_service.execute_operational_simulation,
        registry,
        sim_req,
    )
    return _ok(
        "Operational disruption simulation completed successfully",
        data,
        meta={
            "mode": payload.mode,
            "scientific_disclaimer": (
                "Scenario stress-test figures carry explicit provenance labels and do not represent real-world predictions."
                if payload.mode == "scenario_stress_test"
                else "Evidence-only mode excludes scenario assumptions and unknown capacities remain non-allocatable."
            ),
        },
    )
