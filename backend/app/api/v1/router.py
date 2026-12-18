"""API v1 router aggregating all SCCS domain endpoints."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1.endpoints import (
    combined,
    companies,
    criticality,
    health,
    network,
    operational,
    resilience,
    scenarios,
    simulations,
    validation,
    vulnerability,
)

api_v1_router = APIRouter()
api_v1_router.include_router(health.router)
api_v1_router.include_router(network.router)
api_v1_router.include_router(companies.router)
api_v1_router.include_router(criticality.router)
api_v1_router.include_router(vulnerability.router)
api_v1_router.include_router(simulations.router)
api_v1_router.include_router(scenarios.router)
api_v1_router.include_router(resilience.router)
api_v1_router.include_router(validation.router)
api_v1_router.include_router(operational.router)
api_v1_router.include_router(combined.router)
