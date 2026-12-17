"""FastAPI application entrypoint for the Supply Chain Cascade Simulator (SCCS) backend."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_v1_router
from app.core.config import Settings, get_settings
from app.core.dependencies import EngineRegistry
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    """Application factory creating a configured FastAPI instance with read-only SCCS engine registry."""
    settings = custom_settings if custom_settings is not None else get_settings()
    logger = configure_logging(settings.LOG_LEVEL)

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        registry = EngineRegistry(settings)
        application.state.registry = registry
        try:
            graph = registry.get_master_graph()
            logger.info(
                "Initialized SCCS master graph: %d nodes, %d edges",
                graph.number_of_nodes(),
                graph.number_of_edges(),
            )
        except Exception as exc:
            logger.warning("Master graph deferred initialization warning: %s", exc.__class__.__name__)
        yield
        registry.clear_cache()

    application = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description=(
            "REST API exposing the Supply Chain Cascade Simulator (SCCS) Python engine: "
            "network topology, single/multi-supplier BFS cascade simulation, structural resilience, "
            "criticality/vulnerability intelligence, and Phase 6 validation metrics."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    application.state.settings = settings
    application.state.registry = EngineRegistry(settings)

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=settings.effective_cors_allow_credentials,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "Accept"],
    )

    register_exception_handlers(application)
    application.include_router(api_v1_router, prefix=settings.API_V1_PREFIX)
    return application


app = create_app()
