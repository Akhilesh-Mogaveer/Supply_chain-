"""Pydantic v2 request and response schemas for Phase O6 Combined Intelligence endpoints."""

from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from sccs_combined.schemas import (
    CombinedCompanyComparison,
    CombinedCompareResponse,
    CombinedDataQualityReport,
    CombinedOverviewReport,
    ComparisonClassification,
    ComponentCombinedExposureItem,
    EvidenceProvenanceTier,
    MappingStatus,
)


class CombinedCompareApiRequest(BaseModel):
    """Request body for `POST /api/v1/combined/compare`."""

    model_config = ConfigDict(
        str_strip_whitespace=True,
        json_schema_extra={
            "examples": [
                {
                    "company_ids": ["nvda", "mu", "tsm", "amzn"],
                    "include_scenario": True,
                },
                {
                    "company_ids": ["nvda", "amd", "intc"],
                    "include_scenario": False,
                },
            ]
        },
    )

    company_ids: List[str] = Field(
        ...,
        min_length=1,
        max_length=25,
        description="List of canonical, structural, or operational company IDs to compare side-by-side.",
    )
    include_scenario: bool = Field(
        default=False,
        description="Include segregated `SCENARIO_ONLY` stress-test outcomes (`false` returns real evidence only).",
    )

    @field_validator("company_ids", mode="before")
    @classmethod
    def _clean_ids(cls, value: object) -> List[str]:
        if not isinstance(value, (list, tuple)):
            raise ValueError("company_ids must be a list of non-empty company identifier strings.")
        cleaned: List[str] = []
        for item in value:
            s = str(item or "").strip()
            if not s:
                raise ValueError("company_ids must not contain empty strings.")
            cleaned.append(s)
        if not cleaned:
            raise ValueError("At least one company_id is required.")
        return cleaned


class CombinedExposureListData(BaseModel):
    """Paginated combined company exposure comparison response payload."""

    model_config = ConfigDict(extra="forbid")

    total_count: int
    limit: int
    offset: int
    include_scenario: bool
    items: List[CombinedCompanyComparison]


class CombinedComponentListData(BaseModel):
    """Paginated component-level combined exposure & alternative scarcity payload."""

    model_config = ConfigDict(extra="forbid")

    total_count: int
    limit: int
    offset: int
    include_scenario: bool
    items: List[ComponentCombinedExposureItem]


__all__ = [
    "CombinedCompanyComparison",
    "CombinedCompareApiRequest",
    "CombinedCompareResponse",
    "CombinedComponentListData",
    "CombinedDataQualityReport",
    "CombinedExposureListData",
    "CombinedOverviewReport",
    "ComparisonClassification",
    "ComponentCombinedExposureItem",
    "EvidenceProvenanceTier",
    "MappingStatus",
]
