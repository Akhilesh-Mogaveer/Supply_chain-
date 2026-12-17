"""Pydantic schemas for Phase 5 scenario recommendations and risk comparison."""

from __future__ import annotations

from pydantic import BaseModel


class RecommendedScenarioItem(BaseModel):
    """Recommended multi-supplier disruption scenario from Phase 5."""

    recommendation_rank: int
    scenario_id: str
    selection_strategy: str
    target_supplier_ids: str
    target_supplier_names: str
    num_targets: int
    mean_target_criticality: float
    total_unique_exposed: int
    overlapping_exposed_count: int
    maximum_cascade_depth: int
    structural_resilience_pct: float
    recommendation_reason: str


class ScenarioRiskComparisonItem(BaseModel):
    """Scenario comparison metric row from Phase 5 (consistent definitions and denominators)."""

    scenario_id: str
    scenario_type: str
    target_supplier_ids: str
    target_supplier_names: str
    num_targets: int
    mean_target_criticality: float
    unique_exposed_companies: int
    direct_exposed_companies: int
    indirect_exposed_companies: int
    overlapping_exposed_companies: int
    sum_of_individual_exposures: int
    double_counting_avoided: int
    max_min_cascade_depth: int
    network_exposure_pct: float
    companies_with_unaffected_suppliers: int
    companies_without_unaffected_suppliers: int
    structural_resilience_pct: float
    max_vulnerability_among_exposed: float
