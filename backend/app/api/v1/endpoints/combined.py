"""Phase O6 Combined Structural & Operational Intelligence API endpoints (`/api/v1/combined`)."""

from __future__ import annotations

from typing import Any, Dict, Optional

import anyio
from fastapi import APIRouter, Depends, Query

from app.core.dependencies import EngineRegistry, get_engine_registry
from app.schemas.combined import (
    CombinedCompanyComparison,
    CombinedCompareApiRequest,
    CombinedCompareResponse,
    CombinedComponentListData,
    CombinedDataQualityReport,
    CombinedExposureListData,
    CombinedOverviewReport,
    ComparisonClassification,
    EvidenceProvenanceTier,
    MappingStatus,
)
from app.schemas.common import ApiResponse
from app.services import combined_service
from sccs_operational.schemas import IndustryType

router = APIRouter(prefix="/combined", tags=["Combined Intelligence"])


def _ok(message: str, data: Any, meta: Optional[Dict[str, Any]] = None) -> dict:
    return {
        "success": True,
        "message": message,
        "data": data,
        "meta": meta or {},
    }


_ERROR_RESPONSES = {
    400: {
        "description": "Invalid comparison request (e.g., duplicate company identifiers).",
        "content": {
            "application/json": {
                "example": {
                    "success": False,
                    "message": "Duplicate company target 'nvda' resolves to 'nvda'.",
                    "data": None,
                    "meta": {"error_code": "INVALID_SIMULATION_REQUEST"},
                }
            }
        },
    },
    404: {
        "description": "Requested company identifier was not found in structural or operational records.",
        "content": {
            "application/json": {
                "example": {
                    "success": False,
                    "message": "Company 'unknown_co' was not found in reconciled structural or operational records.",
                    "data": None,
                    "meta": {"error_code": "COMPANY_NOT_FOUND"},
                }
            }
        },
    },
    422: {
        "description": "Request field or query parameter validation failed.",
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
    response_model=ApiResponse[CombinedOverviewReport],
    summary="Combined Structural & Operational Overview",
    description=(
        "Returns unified coverage metrics, entity reconciliation breakdown, evidence-describing comparison "
        "classifications, and analytical question highlights across both engines without inventing any "
        "composite resilience score."
    ),
    responses={500: {"description": "Datasets unavailable or internal error."}},
)
async def read_combined_overview(
    include_scenario: bool = Query(
        default=False,
        description="Include segregated `SCENARIO_ONLY` stress-test highlights (`false` hides scenario stress runs).",
    ),
    refresh: bool = Query(
        default=False,
        description="Force reload of structural and operational datasets before reconciling.",
    ),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return Phase O6 combined intelligence overview."""
    data = await anyio.to_thread.run_sync(
        combined_service.get_overview,
        registry,
        include_scenario,
        refresh,
    )
    return _ok(
        "Combined structural and operational overview retrieved successfully",
        data,
        meta={"include_scenario": include_scenario},
    )


@router.get(
    "/company/{company_id}",
    response_model=ApiResponse[CombinedCompanyComparison],
    summary="Inspect Combined Company Structural & Operational Profile",
    description=(
        "Returns identity mapping status, preserved structural exposure metrics, operational component/supplier "
        "dependencies, availability gaps, source traceability, and optionally segregated scenario outcomes "
        "for one company."
    ),
    responses={404: _ERROR_RESPONSES[404], 422: _ERROR_RESPONSES[422]},
)
async def read_combined_company(
    company_id: str,
    include_scenario: bool = Query(
        default=False,
        description="Include segregated `SCENARIO_ONLY` stress-test details for this company.",
    ),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return combined structural & operational profile for one entity."""
    data = await anyio.to_thread.run_sync(
        combined_service.get_company,
        registry,
        company_id,
        include_scenario,
    )
    return _ok(
        "Combined company comparison retrieved successfully",
        data,
        meta={"include_scenario": include_scenario},
    )


@router.get(
    "/exposure",
    response_model=ApiResponse[CombinedExposureListData],
    summary="Filter & Paginate Combined Exposure Records",
    description=(
        "Lists reconciled entities filtered by operational industry, structural sector, comparison classification, "
        "mapping status, relationship evidence tier, or search query, keeping real evidence separated from "
        "optional `SCENARIO_ONLY` stress-test outcomes."
    ),
    responses={422: _ERROR_RESPONSES[422]},
)
async def read_combined_exposure(
    industry: Optional[IndustryType] = Query(default=None, description="Operational industry filter."),
    sector: Optional[str] = Query(default=None, description="Structural graph sector filter (e.g., 'ai', 'medicin')."),
    classification: Optional[ComparisonClassification] = Query(
        default=None,
        description="Combined exposure classification filter.",
    ),
    mapping_status: Optional[MappingStatus] = Query(
        default=None,
        description="Entity reconciliation status filter (`matched`, `unmatched`, `ambiguous`, `requires_review`).",
    ),
    evidence_tier: Optional[EvidenceProvenanceTier] = Query(
        default=None,
        description="Operational relationship provenance tier (`disclosed`, `candidate`, `mixed`, `none`).",
    ),
    include_scenario: bool = Query(
        default=False,
        description="Include segregated `SCENARIO_ONLY` outcomes in returned entity records.",
    ),
    search: Optional[str] = Query(default=None, description="Case-insensitive ID or name search."),
    limit: int = Query(default=50, ge=1, le=300, description="Maximum records per page."),
    offset: int = Query(default=0, ge=0, description="Zero-based offset for pagination."),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """List combined structural & operational comparisons with filtering and pagination."""
    data = await anyio.to_thread.run_sync(
        combined_service.get_exposure_list,
        registry,
        industry,
        sector,
        classification,
        mapping_status,
        evidence_tier,
        include_scenario,
        search,
        limit,
        offset,
    )
    return _ok(
        "Combined exposure list retrieved successfully",
        data,
        meta={"include_scenario": include_scenario},
    )


@router.get(
    "/components",
    response_model=ApiResponse[CombinedComponentListData],
    summary="Component-Level Alternative Scarcity & Structural Exposure",
    description=(
        "Evaluates operational components across suppliers, buyers, their linked structural graph positions, "
        "alternative supplier qualification counts, and optionally segregated `SCENARIO_ONLY` shortage indicators."
    ),
    responses={422: _ERROR_RESPONSES[422]},
)
async def read_combined_components(
    industry: Optional[IndustryType] = Query(default=None, description="Optional operational industry filter."),
    component_id: Optional[str] = Query(default=None, description="Optional exact component_id filter."),
    limited_alternatives_only: bool = Query(
        default=False,
        description="Filter to components with zero verified qualified alternative suppliers in real evidence.",
    ),
    include_scenario: bool = Query(
        default=False,
        description="Include segregated `SCENARIO_ONLY` shortage flags on component rows.",
    ),
    limit: int = Query(default=50, ge=1, le=200, description="Maximum component records per page."),
    offset: int = Query(default=0, ge=0, description="Zero-based pagination offset."),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return component-level combined exposure and alternative scarcity records."""
    data = await anyio.to_thread.run_sync(
        combined_service.get_components_list,
        registry,
        industry,
        component_id,
        limited_alternatives_only,
        include_scenario,
        limit,
        offset,
    )
    return _ok(
        "Combined component exposure retrieved successfully",
        data,
        meta={"include_scenario": include_scenario},
    )


@router.get(
    "/data-quality",
    response_model=ApiResponse[CombinedDataQualityReport],
    summary="Combined Identity Reconciliation & Evidence Gap Audit",
    description=(
        "Reports mapping status counts, ambiguous or unverified identity overlaps, missing structural metrics, "
        "operational inventory/capacity/demand availability, excluded USD financial balance-sheet records, and "
        "scenario pathway consistency status."
    ),
    responses={500: {"description": "Datasets unavailable or internal error."}},
)
async def read_combined_data_quality(
    refresh: bool = Query(default=False, description="Force dataset reload before auditing data quality."),
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Return Phase O6 data quality and reconciliation transparency report."""
    data = await anyio.to_thread.run_sync(combined_service.get_data_quality, registry, refresh)
    return _ok("Combined data quality report retrieved successfully", data)


@router.post(
    "/compare",
    response_model=ApiResponse[CombinedCompareResponse],
    summary="Side-by-Side Combined Multi-Entity Comparison",
    description=(
        "Compares multiple structural and/or operational companies side-by-side, surfacing classification "
        "breakdowns, shared operational components, direct structural/operational links among selected firms, "
        "and strict provenance separation."
    ),
    responses={400: _ERROR_RESPONSES[400], 404: _ERROR_RESPONSES[404], 422: _ERROR_RESPONSES[422]},
)
async def post_combined_compare(
    payload: CombinedCompareApiRequest,
    registry: EngineRegistry = Depends(get_engine_registry),
) -> dict:
    """Compare selected entities side-by-side across structural and operational dimensions."""
    data = await anyio.to_thread.run_sync(
        combined_service.compare_companies,
        registry,
        payload.company_ids,
        payload.include_scenario,
    )
    return _ok(
        "Combined multi-entity comparison completed successfully",
        data,
        meta={"include_scenario": payload.include_scenario},
    )
