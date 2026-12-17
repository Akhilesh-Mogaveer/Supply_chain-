"""Pydantic schemas for company directory and company detail endpoints."""

from __future__ import annotations

from typing import Optional, List

from pydantic import BaseModel, Field


class CompanySummaryItem(BaseModel):
    """Summary company record for paginated directory listings."""

    company_id: str
    company_name: str
    country: Optional[str] = None
    sector: Optional[str] = None
    segment: Optional[str] = None
    in_degree: int
    out_degree: int
    total_degree: int
    betweenness_centrality: Optional[float] = None
    structural_role: Optional[str] = None
    supplier_criticality_score: Optional[float] = None
    criticality_category: Optional[str] = None
    structural_vulnerability_score: Optional[float] = None
    vulnerability_category: Optional[str] = None


class RelatedCompanyItem(BaseModel):
    """Direct upstream supplier or downstream customer summary."""

    company_id: str
    company_name: str
    sector: Optional[str] = None
    country: Optional[str] = None
    segment: Optional[str] = None


class CompanyNetworkMetrics(BaseModel):
    """Structural graph metrics for a single company."""

    in_degree: int
    out_degree: int
    total_degree: int
    in_degree_centrality: Optional[float] = None
    out_degree_centrality: Optional[float] = None
    betweenness_centrality: Optional[float] = None
    is_source: bool
    is_sink: bool
    is_isolated: bool
    component_id: Optional[str] = None
    component_size: Optional[int] = None
    structural_role: Optional[str] = None


class CompanyRiskProfile(BaseModel):
    """Available criticality and structural vulnerability indices for a company."""

    supplier_criticality_score: Optional[float] = None
    criticality_rank: Optional[int] = None
    criticality_category: Optional[str] = None
    criticality_explanation: Optional[str] = None
    downstream_reachable_count: Optional[int] = None
    downstream_reachability_pct: Optional[float] = None
    max_cascade_depth: Optional[int] = None
    structural_vulnerability_score: Optional[float] = None
    vulnerability_rank: Optional[int] = None
    vulnerability_category: Optional[str] = None
    vulnerability_explanation: Optional[str] = None
    supplier_concentration_index: Optional[float] = None
    is_single_recorded_supplier: Optional[bool] = None
    upstream_exposure_count: Optional[int] = None
    unbuffered_exposure_count: Optional[int] = None


class CompanyDetailData(BaseModel):
    """Full company detail profile combining graph relationships, metrics, and risk scores."""

    company_id: str
    company_name: str
    country: Optional[str] = None
    sector: Optional[str] = None
    segment: Optional[str] = None
    recorded_suppliers_count: int
    recorded_customers_count: int
    recorded_suppliers: List[RelatedCompanyItem] = Field(default_factory=list)
    recorded_customers: List[RelatedCompanyItem] = Field(default_factory=list)
    network_metrics: CompanyNetworkMetrics
    risk_information: Optional[CompanyRiskProfile] = None
