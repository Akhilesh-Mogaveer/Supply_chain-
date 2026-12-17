"""Pydantic schemas for Phase 6 validation endpoints."""

from __future__ import annotations

from typing import Any, Dict, List

from pydantic import BaseModel, Field


class SensitivitySchemeItem(BaseModel):
    """Criticality weighting sensitivity comparison row."""

    weighting_scheme: str
    w_downstream_reach: float
    w_unbuffered_downstream: float
    w_reverse_pagerank: float
    w_betweenness: float
    w_cascade_depth: float
    spearman_rho_all_nodes: float
    spearman_rho_active_suppliers: float
    top_10_overlap_count: int
    top_10_overlap_pct: float
    top_20_overlap_count: int
    top_20_overlap_pct: float
    mean_abs_rank_shift_all: float
    max_abs_rank_shift_all: int
    category_changes_vs_baseline: int
    active_score_mean: float
    active_score_median: float
    active_score_std: float
    active_score_max: float


class RankStabilityItem(BaseModel):
    """Per-company rank movement across all six criticality weighting configurations."""

    company_id: str
    company_name: str
    out_degree: int
    in_degree: int
    downstream_reachable_count: int
    non_resilient_downstream_count: int
    max_cascade_depth: int
    betweenness_centrality: float
    pagerank_upstream_influence: float
    baseline_rank: int
    equal_rank: int
    reach_heavy_rank: int
    unbuffered_heavy_rank: int
    centrality_heavy_rank: int
    depth_heavy_rank: int
    min_rank: int
    max_rank: int
    rank_range: int
    baseline_score: float
    min_score: float
    max_score: float
    distinct_categories_assigned: int
    consistently_top_10: bool
    consistently_top_20: bool
    rank_shift_explanation: str


class ValidationSummaryData(BaseModel):
    """Phase 6 validation findings payload."""

    metadata: Dict[str, Any] = Field(default_factory=dict)
    criticality_sensitivity_summary: List[Dict[str, Any]] = Field(default_factory=list)
    ranking_stability_highlights: Dict[str, Any] = Field(default_factory=dict)
    concentration_metric_validation: Dict[str, Any] = Field(default_factory=dict)
    vulnerability_validation: Dict[str, Any] = Field(default_factory=dict)
    scenario_recommendation_validation: Dict[str, Any] = Field(default_factory=dict)
    synthetic_robustness_summary: Dict[str, Any] = Field(default_factory=dict)
