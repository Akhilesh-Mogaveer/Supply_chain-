"""Pydantic schemas for criticality, structural vulnerability, and resilience endpoints."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class CriticalityItem(BaseModel):
    """Row from Phase 5 supplier criticality ranking."""

    criticality_rank: int
    company_id: str
    company_name: str
    sector: Optional[str] = None
    country: Optional[str] = None
    out_degree: int
    in_degree: int
    betweenness_centrality: float
    pagerank_upstream_influence: float
    pagerank_downstream_dependency: float
    downstream_reachable_count: int
    downstream_reachability_pct: float
    max_cascade_depth: int
    non_resilient_downstream_count: int
    resilient_downstream_count: int
    downstream_resilience_pct: float
    supplier_criticality_score: float
    criticality_category: str
    criticality_explanation: str


class CriticalityDetailData(CriticalityItem):
    """Detailed criticality metrics including normalized components and weighted contributions."""

    downstream_reach_norm: float
    non_resilient_downstream_norm: float
    reverse_pagerank_norm: float
    betweenness_norm: float
    max_cascade_depth_norm: float
    contrib_downstream_reach: float
    contrib_non_resilient_downstream: float
    contrib_reverse_pagerank: float
    contrib_betweenness: float
    contrib_cascade_depth: float
    weights_used: Dict[str, float] = Field(default_factory=dict)


class VulnerabilityItem(BaseModel):
    """Row from Phase 5 structural vulnerability ranking."""

    vulnerability_rank: int
    company_id: str
    company_name: str
    sector: Optional[str] = None
    country: Optional[str] = None
    in_degree: int
    out_degree: int
    supplier_concentration_index: float
    is_single_recorded_supplier: bool
    upstream_exposure_count: int
    unbuffered_exposure_count: int
    downstream_reachable_count: int
    downstream_resilience_pct: float
    supplier_criticality_score: float
    criticality_category: str
    structural_vulnerability_score: float
    vulnerability_category: str
    vulnerability_explanation: str


class VulnerabilityDetailData(VulnerabilityItem):
    """Detailed vulnerability decomposition with weighted contributions and recorded suppliers."""

    contrib_unbuffered_exposure: float
    contrib_supplier_concentration: float
    contrib_upstream_exposure: float
    contrib_criticality_spillover: float
    recorded_suppliers: List[Dict[str, Any]] = Field(default_factory=list)
    weights_used: Dict[str, float] = Field(default_factory=dict)


class ResilienceExposedCompanyItem(BaseModel):
    """Phase 3 per-company structural resilience breakdown."""

    company_id: str
    company_name: str
    sector: str
    country: str
    cascade_depth: int
    exposure_type: str
    is_direct_customer: bool
    total_recorded_suppliers: int
    suppliers_in_affected_set_count: int
    unaffected_suppliers_count: int
    has_unaffected_recorded_supplier: bool
    resilience_classification: str
    immediate_supplier_in_cascade: str
    propagation_path: str
    suppliers_in_affected_set_list: str
    unaffected_suppliers_list: str


class ResilienceSummaryData(BaseModel):
    """Phase 3 structural resilience payload for `GET /api/v1/resilience/{company_id}`."""

    target_id: str
    target_name: str
    sector: Optional[str] = None
    country: Optional[str] = None
    source_mode: str
    total_direct_customers: int
    total_indirect_companies: int
    total_downstream_reachable: int
    maximum_cascade_depth: int
    pct_network_exposed: float
    companies_with_unaffected_suppliers: int
    companies_without_unaffected_suppliers: int
    structural_resilience_percentage: float
    tier_distribution: Dict[str, int] = Field(default_factory=dict)
    tier_with_unaffected_distribution: Dict[str, int] = Field(default_factory=dict)
    tier_without_unaffected_distribution: Dict[str, int] = Field(default_factory=dict)
    exposed_companies: List[ResilienceExposedCompanyItem] = Field(default_factory=list)
    assumptions: Dict[str, str] = Field(default_factory=dict)
