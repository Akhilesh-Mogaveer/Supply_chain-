"""Strict Pydantic v2 request and response schemas for Phase O4 operational intelligence endpoints."""

from __future__ import annotations

from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from sccs_operational.schemas import (
    BomType,
    CompatibilityStatus,
    EvidenceStatus,
    IndustryType,
    MeasurementStatus,
)
from sccs_operational.simulator import SimulationMode


# ---------------------------------------------------------------------------
# Request schemas with whitespace stripping and OpenAPI Swagger examples
# ---------------------------------------------------------------------------


class OperationalSimulationApiRequest(BaseModel):
    """Request body for `POST /api/v1/operational/simulate`."""

    model_config = ConfigDict(
        str_strip_whitespace=True,
        json_schema_extra={
            "examples": [
                {
                    "industry": "electronics",
                    "disrupted_supplier_id": "tsm",
                    "component_id": "comp_semi_logic_wafer_euv",
                    "mode": "evidence_only",
                    "period": "2026",
                    "required_spec_keywords": ["EUV", "CoWoS"],
                    "include_candidate_relationships": True,
                    "allow_conditional_alternatives": False,
                },
                {
                    "industry": "electronics",
                    "disrupted_supplier_id": "tsm",
                    "component_id": "comp_semi_logic_wafer_euv",
                    "mode": "scenario_stress_test",
                    "period": "2026",
                    "required_spec_keywords": ["EUV", "CoWoS"],
                },
            ]
        },
    )

    industry: Optional[IndustryType] = Field(
        default=None,
        description="Optional industry guard ('electronics', 'automotive', 'pharmaceuticals', 'food_agriculture').",
    )
    disrupted_supplier_id: Optional[str] = Field(
        default=None,
        description="Pilot company ID of the disrupted supplier (e.g., 'tsm', 'mu', 'bwa').",
    )
    disrupted_facility_id: Optional[str] = Field(
        default=None,
        description="Optional facility ID to disrupt (resolves owning supplier company).",
    )
    component_id: Optional[str] = Field(
        default=None,
        description="Target component ID (e.g., 'comp_semi_logic_wafer_euv', 'comp_auto_inverter').",
    )
    product_id: Optional[str] = Field(
        default=None,
        description="Optional product ID if simulating from finished product or drug formulation.",
    )
    mode: SimulationMode = Field(
        default="evidence_only",
        description="'evidence_only' uses real records only; 'scenario_stress_test' injects scenario assumptions.",
    )
    period: Optional[str] = Field(
        default=None,
        description="Simulation time period (ISO year/quarter/date such as '2026'; defaults to '2026').",
    )
    required_spec_keywords: List[str] = Field(
        default_factory=list,
        description="Optional technical spec keywords required of alternative suppliers (e.g., ['EUV', 'CoWoS']).",
    )
    include_candidate_relationships: bool = Field(
        default=True,
        description="Include unverified structural candidate relationships with candidate provenance tags.",
    )
    allow_conditional_alternatives: bool = Field(
        default=False,
        description="Allow conditionally eligible (unqualified) compatible alternatives when explicitly stress-tested.",
    )

    @field_validator(
        "disrupted_supplier_id",
        "disrupted_facility_id",
        "component_id",
        "product_id",
        "period",
        mode="before",
    )
    @classmethod
    def _empty_str_to_none(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        return cleaned if cleaned else None


class OperationalCompatibilityApiRequest(BaseModel):
    """Request body for `POST /api/v1/operational/compatibility`."""

    model_config = ConfigDict(
        str_strip_whitespace=True,
        json_schema_extra={
            "examples": [
                {
                    "buyer_company_id": "nvda",
                    "component_id": "comp_semi_logic_wafer_euv",
                    "disrupted_supplier_id": "tsm",
                    "required_spec_keywords": ["EUV", "CoWoS"],
                    "include_scenario": False,
                }
            ]
        },
    )

    buyer_company_id: str = Field(..., min_length=1, description="Buyer pilot company ID (e.g., 'nvda', 'gm').")
    component_id: str = Field(..., min_length=1, description="Component ID needing alternative sourcing.")
    disrupted_supplier_id: Optional[str] = Field(
        default=None,
        description="Optional disrupted supplier ID to exclude from alternative candidates.",
    )
    required_spec_keywords: List[str] = Field(
        default_factory=list,
        description="Technical specification keywords that compatible suppliers must satisfy.",
    )
    include_scenario: bool = Field(
        default=False,
        description="Whether to evaluate scenario-only capabilities and scenario physical stock.",
    )

    @field_validator("disrupted_supplier_id", mode="before")
    @classmethod
    def _empty_sup_to_none(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        return cleaned if cleaned else None


# ---------------------------------------------------------------------------
# Reusable shared sub-models
# ---------------------------------------------------------------------------


class OperationalProductSummary(BaseModel):
    """Summary of an operational finished product."""

    product_id: str
    product_name: str
    code_system: str


class CatalogProductItem(BaseModel):
    """Detailed product catalog item with provenance."""

    product_id: str
    company_id: str
    product_name: str
    industry: IndustryType
    product_code: Optional[str] = None
    code_system: Optional[str] = None
    dosage_or_variant: Optional[str] = None
    unit_of_measure: str
    source_id: str
    retrieval_date: str
    evidence_status: EvidenceStatus


class CatalogComponentItem(BaseModel):
    """Detailed component or active ingredient catalog item."""

    component_id: str
    component_name: str
    component_category: str
    industry: IndustryType
    standard_code: Optional[str] = None
    technical_specs: Optional[str] = None
    unit_of_measure: str
    source_id: str
    retrieval_date: str
    evidence_status: EvidenceStatus


class CatalogBomMappingItem(BaseModel):
    """Product-to-component mapping explicitly distinguishing drug composition vs procurement BOMs."""

    bom_item_id: str
    product_id: str
    component_id: str
    company_id: str
    bom_type: BomType
    technical_spec: Optional[str] = None
    quantity_per_unit: Optional[float] = None
    quantity_unit: Optional[str] = None
    measurement_status: MeasurementStatus
    source_id: str
    retrieval_date: str
    evidence_status: EvidenceStatus
    is_procurement_contract: bool = Field(
        False,
        description="False for OpenFDA formulation_composition items; compositions never prove B2B procurement.",
    )


class ScenarioPathwayItem(BaseModel):
    """Validated simulation pathway across supplier, buyer, component, unit, and period."""

    component_id: str
    component_name: str
    industry: IndustryType
    unit: str
    period: str
    supplier_ids: List[str]
    buyer_ids: List[str]
    relationship_ids: List[str]
    capability_ids: List[str]
    inventory_ids: List[str]
    requirement_ids: List[str]
    provenance_label: str = "SCENARIO_ONLY"


# ---------------------------------------------------------------------------
# Endpoint 1: GET /api/v1/operational/overview
# ---------------------------------------------------------------------------


class IndustryCountSummary(BaseModel):
    """Target vs actual pilot companies per industry."""

    target: int
    actual: int


class ProductCoverageSummary(BaseModel):
    """Real processed product coverage metrics."""

    total_products: int
    by_industry: Dict[str, int]
    verified_count: int
    disclosed_count: int


class ComponentCoverageSummary(BaseModel):
    """Component and BOM type coverage distinguishing drug compositions from procurement."""

    total_components: int
    by_industry: Dict[str, int]
    verified_count: int
    disclosed_count: int
    bom_items_total: int
    formulation_composition_boms: int
    manufacturing_procurement_boms: int


class FacilityCoverageSummary(BaseModel):
    """Facility coverage separating headquarters from verified manufacturing sites."""

    total_facilities: int
    headquarters_legal_facilities: int
    manufacturing_or_processing_facilities: int
    distribution_facilities: int
    facilities_with_unknown_capacity: int


class RelationshipEvidenceSummary(BaseModel):
    """Supply relationship counts segregated strictly by provenance."""

    evidence_backed_total: int
    verified_count: int
    disclosed_count: int
    candidate_count: int
    scenario_only_count: int


class OperationalAvailabilityStatus(BaseModel):
    """Honest accounting of real operational measurements vs scenario assumptions."""

    availability_status: Literal["available", "unavailable_in_real_data", "partial"]
    real_usable_record_count: int
    real_non_physical_or_unknown_count: int
    scenario_only_record_count: int
    note: str


class OverviewScenarioValidationStatus(BaseModel):
    """High-level scenario consistency summary embedded in overview."""

    validation_status: Literal["valid", "invalid"]
    is_valid: bool
    valid_pathway_count: int
    invalid_pathway_count: int
    pathway_count: int
    error_count: int
    warning_count: int


class OverviewDataQualitySummary(BaseModel):
    """Aggregate dataset quality and non-sensitive warnings summary."""

    overall_status: str
    total_validation_errors: int
    total_duplicate_ids: int
    total_scenario_contamination_errors: int
    warnings: List[str] = Field(default_factory=list)


class OperationalDataCorrectionsSummary(BaseModel):
    """Phase O2 semantic correction counts preserved for backward compatibility."""

    total_facilities: int
    headquarters_legal_facilities: int
    manufacturing_or_processing_facilities: int
    distribution_facilities: int
    financial_balance_sheet_inventories: int
    usable_physical_inventories_real: int
    formulation_composition_boms: int
    manufacturing_procurement_boms: int
    disclosed_relationships: int
    candidate_relationships: int


class OperationalOverviewData(BaseModel):
    """Payload returned by `GET /api/v1/operational/overview`."""

    phase: str
    supported_industries: List[IndustryType]
    pilot_company_count: int
    target_pilot_company_count: int
    company_counts_by_industry: Dict[str, IndustryCountSummary]
    product_coverage: ProductCoverageSummary
    component_coverage: ComponentCoverageSummary
    facility_coverage: FacilityCoverageSummary
    relationship_evidence_counts: RelationshipEvidenceSummary
    physical_inventory_availability: OperationalAvailabilityStatus
    supplier_capacity_availability: OperationalAvailabilityStatus
    buyer_demand_availability: OperationalAvailabilityStatus
    scenario_consistency: OverviewScenarioValidationStatus
    data_quality: OverviewDataQualitySummary
    data_corrections: OperationalDataCorrectionsSummary


# ---------------------------------------------------------------------------
# Endpoint 2: GET /api/v1/operational/companies
# ---------------------------------------------------------------------------


class OperationalCompanyItem(BaseModel):
    """Operational pilot company summary with facility & relationship evidence counts."""

    company_id: str
    official_name: str
    industry: IndustryType
    business_role: str
    country: str
    structural_company_id: Optional[str] = None
    identity_match_status: str
    lei: Optional[str] = None
    cik: Optional[str] = None
    manufacturing_facility_count: int
    headquarters_facility_count: int
    distribution_facility_count: int
    verified_or_disclosed_outgoing_relationships: int
    disclosed_outgoing_relationships: int
    candidate_outgoing_relationships: int
    scenario_only_outgoing_relationships: int


class OperationalCompaniesData(BaseModel):
    """Paginated response returned by `GET /api/v1/operational/companies`."""

    total_count: int
    total_companies: int
    limit: int
    offset: int
    returned_count: int
    items: List[OperationalCompanyItem]


# ---------------------------------------------------------------------------
# Endpoint 3: GET /api/v1/operational/catalog
# ---------------------------------------------------------------------------


class OperationalCatalogData(BaseModel):
    """Response returned by `GET /api/v1/operational/catalog`."""

    industry_filter: Optional[IndustryType] = None
    product_filter: Optional[str] = None
    component_filter: Optional[str] = None
    include_scenario: bool = True
    product_count: int
    component_count: int
    bom_mapping_count: int
    formulation_composition_count: int
    manufacturing_procurement_bom_count: int
    scenario_pathway_count: int
    products: List[CatalogProductItem]
    components: List[CatalogComponentItem]
    product_component_links: List[CatalogBomMappingItem]
    scenario_pathways: List[ScenarioPathwayItem]


# ---------------------------------------------------------------------------
# Endpoint 4: GET /api/v1/operational/scenarios/validate
# ---------------------------------------------------------------------------


class OperationalScenarioValidationData(BaseModel):
    """Response returned by `GET /api/v1/operational/scenarios/validate`."""

    validation_status: Literal["valid", "invalid"]
    is_valid: bool
    valid_pathway_count: int
    invalid_pathway_count: int
    pathway_count: int
    error_count: int
    warning_count: int
    component_mismatch_count: int
    unit_mismatch_count: int
    period_mismatch_count: int
    missing_record_count: int
    component_mismatches: List[str]
    unit_mismatches: List[str]
    period_mismatches: List[str]
    missing_relationship_or_capability_records: List[str]
    errors: List[str]
    warnings: List[str]
    pathways: List[ScenarioPathwayItem]


# ---------------------------------------------------------------------------
# Endpoint 5: POST /api/v1/operational/compatibility
# ---------------------------------------------------------------------------


class CompatibilityProvenanceSummary(BaseModel):
    """Explicit evidence provenance metadata for one candidate assessment."""

    has_manufacturing_facility: bool
    headquarters_only: bool
    capability_evidence_status: str
    qualification_status: str
    capacity_availability: str
    capacity_unit: Optional[str] = None
    physical_inventory_status: str


class CompatibilityCandidateItem(BaseModel):
    """Multi-dimensional compatibility assessment for a candidate alternative supplier."""

    buyer_company_id: str
    candidate_supplier_id: str
    candidate_supplier_name: str
    component_id: str
    eligibility: CompatibilityStatus
    component_category_compatible: bool
    technical_spec_compatible: Optional[bool] = None
    manufacturer_capability_status: str
    qualification_status: str
    has_manufacturing_facility: bool
    manufacturing_facility_count: int
    headquarters_only: bool
    capacity_availability: str
    capacity_value: Optional[float] = None
    capacity_unit: Optional[str] = None
    physical_inventory_status: str
    reasons: List[str]
    evidence_provenance: Optional[CompatibilityProvenanceSummary] = None


class OperationalCompatibilityData(BaseModel):
    """Response returned by `POST /api/v1/operational/compatibility`."""

    buyer_company_id: str
    buyer_industry: IndustryType
    component_id: str
    component_industry: IndustryType
    disrupted_supplier_id: Optional[str] = None
    include_scenario: bool
    allocation_performed: bool = False
    capacity_allocated: float = 0.0
    total_candidates: int
    status_counts: Dict[str, int]
    candidates: List[CompatibilityCandidateItem]


# ---------------------------------------------------------------------------
# Endpoint 6: POST /api/v1/operational/simulate
# ---------------------------------------------------------------------------


class DisruptionTargetInfo(BaseModel):
    """Resolved target entity information for an operational simulation run."""

    industry: IndustryType
    disrupted_supplier_id: str
    disrupted_supplier_name: str
    disrupted_facility_id: Optional[str] = None
    disrupted_facility_role: Optional[str] = None
    disrupted_facility_manufacturing_capable: Optional[bool] = None
    component_id: str
    component_name: str
    unit: str
    product_id: Optional[str] = None
    product_name: Optional[str] = None
    required_spec_keywords: List[str]
    resolution_notes: List[str]


class SupplierBaselineInfo(BaseModel):
    """Real vs scenario baseline capacity & lead-time summary for the disrupted supplier."""

    real_disclosed_capacity: Optional[float] = None
    real_capacity_status: str
    scenario_assumed_capacity: Optional[float] = None
    scenario_assumed_lead_time_days: Optional[float] = None
    unit: str
    period: str


class ActualEvidenceTotals(BaseModel):
    """Strictly verified/disclosed/candidate counts (never polluted by scenario-only inputs)."""

    affected_buyer_count: int
    disclosed_or_verified_relationships: int
    candidate_relationships_unverified: int
    formulation_composition_references: int
    excluded_financial_balance_sheet_records: int
    verified_physical_inventory_quantity: Optional[float] = None
    verified_supplier_capacity_available: bool
    physical_shortage_calculable_from_real_data_only: bool


class ScenarioStressTestTotals(BaseModel):
    """Hypothetical scenario stress-test totals returned only in scenario_stress_test mode."""

    scenario_data_available_for_target: bool
    total_affected_buyers_including_scenario: int
    scenario_relationships_used: int
    buyers_with_scenario_demand: int
    buyers_with_unknown_demand: int
    total_scenario_demand: float
    total_scenario_inventory_applied: float
    total_alternative_capacity_allocated: float
    total_residual_unmet_demand: float
    unit: str
    period: str
    provenance_label: str


class DemandSummary(BaseModel):
    """Per-buyer component demand block with explicit provenance."""

    quantity: Optional[float] = None
    unit: Optional[str] = None
    period: Optional[str] = None
    provenance: str


class InventorySummary(BaseModel):
    """Per-buyer usable physical inventory block excluding USD balance sheets."""

    usable_physical_quantity: Optional[float] = None
    applied_quantity: Optional[float] = None
    unit: Optional[str] = None
    period: Optional[str] = None
    availability_status: str
    provenance: str
    excluded_financial_balance_sheet_records: int


class AlternativeAllocationItem(BaseModel):
    """Capacity allocation record assigned from an eligible alternative supplier."""

    alternative_supplier_id: str
    alternative_supplier_name: str
    eligibility: CompatibilityStatus
    qualification_status: str
    allocated_quantity: float
    unit: str
    period: str
    capacity_source_status: str
    capacity_provenance: str
    lead_time_days: Optional[float] = None
    remaining_pool_capacity: float


class AffectedBuyerImpact(BaseModel):
    """Disruption impact breakdown for one downstream buyer company."""

    buyer_company_id: str
    buyer_company_name: str
    buyer_industry: IndustryType
    relationship_id: str
    relationship_evidence_status: EvidenceStatus
    relationship_match_basis: str
    evidence_url: Optional[str] = None
    evidence_date: Optional[str] = None
    affected_products: List[OperationalProductSummary]
    demand: DemandSummary
    inventory: InventorySummary
    alternative_allocations: List[AlternativeAllocationItem]
    total_alternative_allocated: float
    residual_unmet_demand: Optional[float] = None
    unmet_demand_pct: Optional[float] = None
    shortage_status: str
    assessed_alternatives: List[CompatibilityCandidateItem]
    notes: List[str]


class FormulationDependencyItem(BaseModel):
    """OpenFDA NDC drug formulation composition reference (not procurement supply)."""

    bom_item_id: str
    product_id: str
    product_name: str
    company_id: str
    company_name: str
    component_id: str
    bom_type: BomType
    quantity_per_unit: Optional[float] = None
    quantity_unit: Optional[str] = None
    measurement_status: MeasurementStatus
    evidence_status: EvidenceStatus
    provenance_note: str


class AssessedAlternativePoolItem(BaseModel):
    """Aggregated alternative supplier summary across impacted buyers."""

    buyer_company_id: str
    candidate_supplier_id: str
    candidate_supplier_name: str
    eligibility: CompatibilityStatus
    component_category_compatible: bool
    technical_spec_compatible: Optional[bool] = None
    manufacturer_capability_status: str
    qualification_status: str
    has_manufacturing_facility: bool
    headquarters_only: bool
    capacity_availability: str
    capacity_value: Optional[float] = None
    capacity_unit: Optional[str] = None
    remaining_pool_capacity: float
    reasons: List[str]


class OperationalSimulationData(BaseModel):
    """Response returned by `POST /api/v1/operational/simulate`."""

    phase: str
    mode: SimulationMode
    period: str
    scenario_consistency_valid: bool
    disruption_target: DisruptionTargetInfo
    disrupted_supplier_baseline: SupplierBaselineInfo
    totals_actual_evidence: ActualEvidenceTotals
    totals_scenario_stress_test: Optional[ScenarioStressTestTotals] = None
    affected_buyers: List[AffectedBuyerImpact]
    formulation_dependencies: List[FormulationDependencyItem]
    alternative_suppliers_assessed: List[AssessedAlternativePoolItem]
    scientific_constraints_enforced: List[str]
