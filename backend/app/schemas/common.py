"""Shared response envelope, pagination, and health schemas."""

from __future__ import annotations

from typing import Any, Dict, Generic, Optional, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class PaginationMeta(BaseModel):
    """Pagination metadata returned in `meta.pagination`."""

    page: int
    page_size: int
    total_items: int
    total_pages: int
    has_next: bool
    has_prev: bool


class ApiResponse(BaseModel, Generic[T]):
    """Consistent SCCS REST API response envelope."""

    success: bool = True
    message: str
    data: Optional[T] = None
    meta: Dict[str, Any] = Field(default_factory=dict)


class HealthData(BaseModel):
    """Payload returned by `GET /api/v1/health`."""

    status: str
    app_name: str
    app_version: str
    environment: str
    engine_available: bool
    datasets_available: bool
    master_graph_nodes: Optional[int] = None
    master_graph_edges: Optional[int] = None
