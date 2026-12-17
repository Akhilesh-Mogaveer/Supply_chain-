"""Pydantic schemas for single- and multi-supplier disruption simulations."""

from __future__ import annotations

from typing import Dict, List, Optional

from pydantic import BaseModel, Field, field_validator


class SingleSimulationRequest(BaseModel):
    """Request body for `POST /api/v1/simulations/single`."""

    target_company_id: str = Field(
        ...,
        min_length=1,
        max_length=120,
        description="Canonical company ID (or unambiguous company name) to disrupt.",
    )
    scenario_id: Optional[str] = Field(
        default=None,
        max_length=120,
        description="Optional caller-assigned scenario identifier.",
    )

    @field_validator("target_company_id")
    @classmethod
    def _strip_target(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("target_company_id must not be blank.")
        return cleaned

    @field_validator("scenario_id")
    @classmethod
    def _strip_scenario_id(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class MultiSimulationRequest(BaseModel):
    """Request body for `POST /api/v1/simulations/multiple`."""

    target_company_ids: List[str] = Field(
        ...,
        min_length=1,
        description="List of distinct supplier company IDs (or unambiguous names) to disrupt simultaneously.",
    )
    scenario_id: Optional[str] = Field(
        default=None,
        max_length=160,
        description="Optional caller-assigned scenario identifier.",
    )

    @field_validator("scenario_id")
    @classmethod
    def _strip_scenario_id(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ExposedCompanyItem(BaseModel):
    """Per-company structural exposure & resilience record for single disruption."""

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


class MultiExposedCompanyItem(BaseModel):
    """Per-company exposure, source attribution, and resilience record for multi disruption."""

    scenario_id: str
    company_id: str
    company_name: str
    sector: str
    country: str
    min_cascade_depth: int
    exposure_type: str
    is_direct_customer: bool
    disrupting_sources_count: int
    is_overlapping_exposure: bool
    disrupting_sources_ids: str
    disrupting_sources_list: str
    closest_disrupted_supplier: str
    per_source_depths: str
    shortest_propagation_path: str
    total_recorded_suppliers: int
    suppliers_in_affected_set_count: int
    unaffected_suppliers_count: int
    has_unaffected_recorded_supplier: bool
    resilience_classification: str
    suppliers_in_affected_set_list: str
    unaffected_suppliers_list: str


class SingleSimulationData(BaseModel):
    """Response payload for `POST /api/v1/simulations/single`."""

    scenario_id: str
    target_company_id: str
    target_company_name: str
    target_sector: str
    target_country: str
    scenario_graph_removed_target: bool
    total_direct_customers: int
    total_indirect_companies: int
    total_downstream_reachable: int
    maximum_cascade_depth: int
    percentage_of_network_exposed: float
    tier_distribution: Dict[str, int]
    companies_with_unaffected_suppliers: int
    companies_without_unaffected_suppliers: int
    structural_resilience_percentage: float
    tier_with_unaffected_distribution: Dict[str, int]
    tier_without_unaffected_distribution: Dict[str, int]
    direct_customers_list: List[str]
    directly_exposed_companies: List[ExposedCompanyItem]
    indirectly_exposed_companies: List[ExposedCompanyItem]
    master_graph_nodes_after: int
    master_graph_edges_after: int
    assumptions: Dict[str, str]


class MultiSimulationData(BaseModel):
    """Response payload for `POST /api/v1/simulations/multiple`."""

    scenario_id: str
    target_company_ids: List[str]
    target_company_names: List[str]
    num_disrupted_suppliers: int
    scenario_graph_removed_all_targets: bool
    total_unique_exposed: int
    total_direct_customers: int
    total_indirect_companies: int
    maximum_cascade_depth: int
    percentage_of_network_exposed: float
    tier_distribution: Dict[str, int]
    sum_of_individual_exposures: int
    double_counting_avoided: int
    overlapping_exposed_companies_count: int
    unique_source_exposed_companies_count: int
    overlap_percentage_of_exposed: float
    overlap_multiplicity_distribution: Dict[str, int]
    disrupted_targets_also_downstream: List[str]
    disrupted_targets_also_downstream_count: int
    companies_with_unaffected_suppliers: int
    companies_without_unaffected_suppliers: int
    structural_resilience_percentage: float
    tier_with_unaffected_distribution: Dict[str, int]
    tier_without_unaffected_distribution: Dict[str, int]
    individual_scenario_summaries: Dict[str, Dict[str, object]]
    direct_exposed_companies: List[MultiExposedCompanyItem]
    indirect_exposed_companies: List[MultiExposedCompanyItem]
    master_graph_nodes_after: int
    master_graph_edges_after: int
    assumptions: Dict[str, str]
