"""Pure domain Pydantic v2 schemas for SCCS Phase O6 Combined Structural & Operational Intelligence."""

from __future__ import annotations

from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


MappingStatus = Literal["matched", "unmatched", "ambiguous", "requires_review"]
MappingConfidence = Literal["high", "medium", "low", "none"]

ComparisonClassification = Literal[
    "structural_and_operational_exposure",
    "structural_exposure_only",
    "operational_exposure_only",
    "insufficient_operational_evidence",
    "insufficient_structural_evidence",
    "no_detected_exposure_in_available_data",
]

EvidenceProvenanceTier = Literal["verified", "disclosed", "candidate", "none", "mixed"]

OperationalAvailabilityState = Literal[
    "known_available",
    "known_zero",
    "financial_disclosure_only_excluded",
    "unknown",
    "not_disclosed",
    "scenario_only_available",
    "not_in_operational_scope",
]


class StructuralSourceRecord(BaseModel):
    """Traceable reference to the structural graph and Phase 1-6 result sources."""

    model_config = ConfigDict(extra="forbid")

    dataset: str
    record_id: Optional[str] = None
    graph_snapshot: str = "master_graph (250 nodes, 445 edges, unweighted directed)"
    metric_source: str


class OperationalSourceRecord(BaseModel):
    """Traceable reference to operational datasets and evidence provenance."""

    model_config = ConfigDict(extra="forbid")

    table: str
    record_id: str
    evidence_status: str
    source_id: Optional[str] = None
    measurement_status: Optional[str] = None
    provenance_note: Optional[str] = None


class TraceabilityInfo(BaseModel):
    """Complete audit trail linking both engines back to raw/processed/scenario artifacts."""

    model_config = ConfigDict(extra="forbid")

    mapping_status: MappingStatus
    structural_source_records: List[StructuralSourceRecord] = Field(default_factory=list)
    operational_source_records: List[OperationalSourceRecord] = Field(default_factory=list)
    evidence_statuses_observed: List[str] = Field(default_factory=list)
    measurement_statuses_observed: List[str] = Field(default_factory=list)
    scenario_provenance_notes: List[str] = Field(default_factory=list)


class EntityMappingRecord(BaseModel):
    """Explicit reconciliation record between structural graph nodes and operational companies."""

    model_config = ConfigDict(extra="forbid")

    canonical_entity_id: str
    display_name: str
    structural_company_id: Optional[str] = None
    operational_company_id: Optional[str] = None
    structural_name: Optional[str] = None
    operational_name: Optional[str] = None
    structural_sector: Optional[str] = None
    operational_industry: Optional[str] = None
    country: Optional[str] = None
    mapping_status: MappingStatus
    mapping_confidence: MappingConfidence
    mapping_method: str
    evidence: str
    ambiguity_reason: Optional[str] = None
    candidate_structural_ids: List[str] = Field(default_factory=list)
    candidate_operational_ids: List[str] = Field(default_factory=list)
    source_provenance: List[str] = Field(default_factory=list)


class StructuralDisruptionImpactSummary(BaseModel):
    """Preserved Phase 3/5 downstream structural cascade summary for one node."""

    model_config = ConfigDict(extra="forbid")

    direct_customers_count: Optional[int] = None
    indirect_companies_count: Optional[int] = None
    downstream_reachable_count: Optional[int] = None
    downstream_reachability_pct: Optional[float] = None
    max_cascade_depth: Optional[int] = None
    companies_with_unaffected_suppliers: Optional[int] = None
    companies_without_unaffected_suppliers: Optional[int] = None
    structural_resilience_percentage: Optional[float] = None


class StructuralExposureRecord(BaseModel):
    """Structural graph exposure extracted directly from SCCS Phase 1-5 outputs without alteration."""

    model_config = ConfigDict(extra="forbid")

    company_id: str
    company_name: str
    sector: Optional[str] = None
    country: Optional[str] = None
    segment: Optional[str] = None
    in_degree: int
    out_degree: int
    total_degree: int
    betweenness_centrality: Optional[float] = None
    downstream_reachable_count: Optional[int] = None
    downstream_reachability_pct: Optional[float] = None
    upstream_exposure_count: Optional[int] = None
    unbuffered_exposure_count: Optional[int] = None
    structural_criticality_score: Optional[float] = None
    criticality_rank: Optional[int] = None
    criticality_category: Optional[str] = None
    structural_vulnerability_score: Optional[float] = None
    vulnerability_rank: Optional[int] = None
    vulnerability_category: Optional[str] = None
    component_id: Optional[str] = None
    component_size: Optional[int] = None
    structural_role: Optional[str] = None
    disruption_impact_summary: StructuralDisruptionImpactSummary
    has_structural_exposure: bool
    metrics_available: bool
    missing_metrics: List[str] = Field(default_factory=list)
    source_records: List[StructuralSourceRecord] = Field(default_factory=list)


class OperationalDependencyItem(BaseModel):
    """Company-component-product dependency item from operational evidence (never scenario-only)."""

    model_config = ConfigDict(extra="forbid")

    relationship_id: str
    direction: Literal["upstream_supplier", "downstream_customer"]
    counterparty_id: str
    counterparty_name: str
    component_id: Optional[str] = None
    component_name: Optional[str] = None
    product_id: Optional[str] = None
    relationship_type: str
    evidence_status: Literal["verified", "disclosed", "candidate"]
    evidence_url: Optional[str] = None
    evidence_date: Optional[str] = None
    source_id: str
    provenance_note: Optional[str] = None


class OperationalAlternativeSummary(BaseModel):
    """Read-only summary of compatible alternatives evaluated without assuming unlimited capacity."""

    model_config = ConfigDict(extra="forbid")

    component_id: str
    component_name: str
    as_buyer_id: str
    disrupted_supplier_id: str
    eligible_qualified_count: int
    conditionally_eligible_count: int
    ineligible_or_unknown_count: int
    has_known_capacity_alternative: bool
    limited_qualified_alternatives: bool


class OperationalScenarioOutcomeDetail(BaseModel):
    """Single scenario stress-test outcome strictly tagged `SCENARIO_ONLY`."""

    model_config = ConfigDict(extra="forbid")

    provenance_label: Literal["SCENARIO_ONLY"] = "SCENARIO_ONLY"
    role_in_scenario: Literal["disrupted_supplier", "affected_buyer"]
    disrupted_supplier_id: str
    buyer_company_id: str
    component_id: str
    period: str
    demand_quantity: Optional[float] = None
    applied_inventory_quantity: Optional[float] = None
    alternative_allocated_quantity: Optional[float] = None
    residual_unmet_demand: Optional[float] = None
    unmet_demand_pct: Optional[float] = None
    unit: Optional[str] = None
    shortage_status: str
    has_shortage: bool


class OperationalScenarioOutcomesSummary(BaseModel):
    """Segregated scenario stress-test container, never merged into real evidence counts."""

    model_config = ConfigDict(extra="forbid")

    provenance_label: Literal["SCENARIO_ONLY"] = "SCENARIO_ONLY"
    scenario_only_relationships_count: int = 0
    scenarios_evaluated: int = 0
    has_scenario_shortage: bool = False
    max_scenario_unmet_demand: Optional[float] = None
    details: List[OperationalScenarioOutcomeDetail] = Field(default_factory=list)


class OperationalExposureRecord(BaseModel):
    """Operational dependency, capability, measurement availability, and scenario stress summary."""

    model_config = ConfigDict(extra="forbid")

    company_id: str
    official_name: str
    industry: str
    business_role: str
    country: str
    product_count: int = 0
    component_dependency_ids: List[str] = Field(default_factory=list)
    procurement_bom_count: int = 0
    formulation_bom_count: int = 0
    disclosed_or_verified_relationships_count: int = 0
    candidate_relationships_count: int = 0
    upstream_dependencies_count: int = 0
    downstream_dependencies_count: int = 0
    relationship_evidence_tier: EvidenceProvenanceTier = "none"
    disclosed_capabilities_count: int = 0
    manufacturing_facility_count: int = 0
    headquarters_facility_count: int = 0
    distribution_facility_count: int = 0
    has_manufacturing_evidence: bool = False
    physical_inventory_availability: OperationalAvailabilityState = "unknown"
    financial_usd_inventory_records_excluded: int = 0
    supplier_capacity_availability: OperationalAvailabilityState = "not_disclosed"
    buyer_demand_availability: OperationalAvailabilityState = "not_disclosed"
    has_real_operational_exposure: bool = False
    dependencies: List[OperationalDependencyItem] = Field(default_factory=list)
    alternative_summaries: List[OperationalAlternativeSummary] = Field(default_factory=list)
    scenario_outcomes: Optional[OperationalScenarioOutcomesSummary] = None
    source_records: List[OperationalSourceRecord] = Field(default_factory=list)


class CombinedQuestionFlags(BaseModel):
    """Explicit boolean flags answering the six core analytical comparison questions."""

    model_config = ConfigDict(extra="forbid")

    is_structurally_central_with_disclosed_deps: bool = False
    is_high_structural_insufficient_operational: bool = False
    has_operational_deps_low_structural_centrality: bool = False
    is_structural_chokepoint_with_scenario_shortage: bool = False
    has_insufficient_operational_impact_data: bool = True
    has_limited_qualified_alternatives: bool = False


class CombinedCompanyComparison(BaseModel):
    """Unified read-only comparison of structural and operational exposure for one entity."""

    model_config = ConfigDict(extra="forbid")

    canonical_entity_id: str
    display_name: str
    entity_mapping: EntityMappingRecord
    structural_exposure: Optional[StructuralExposureRecord] = None
    operational_exposure: Optional[OperationalExposureRecord] = None
    comparison_classification: ComparisonClassification
    classification_rationale: str
    question_flags: CombinedQuestionFlags
    risk_signals: List[str] = Field(default_factory=list)
    limitations: List[str] = Field(default_factory=list)
    traceability: TraceabilityInfo


class ComponentLinkedCompany(BaseModel):
    """Company participating in a component's supply chain paired with its structural status."""

    model_config = ConfigDict(extra="forbid")

    canonical_entity_id: str
    operational_company_id: str
    official_name: str
    structural_company_id: Optional[str] = None
    mapping_status: MappingStatus
    structural_criticality_score: Optional[float] = None
    criticality_category: Optional[str] = None
    structural_vulnerability_score: Optional[float] = None
    vulnerability_category: Optional[str] = None
    evidence_status: str


class ComponentCombinedExposureItem(BaseModel):
    """Component-level view combining operational alternative scarcity and structural exposure."""

    model_config = ConfigDict(extra="forbid")

    component_id: str
    component_name: str
    component_category: str
    industry: str
    unit_of_measure: Optional[str] = None
    evidence_status: str
    is_formulation_ingredient_only: bool = False
    procurement_bom_count: int = 0
    formulation_bom_count: int = 0
    disclosed_or_verified_relationships_count: int = 0
    candidate_relationships_count: int = 0
    scenario_only_relationships_count: int = 0
    suppliers: List[ComponentLinkedCompany] = Field(default_factory=list)
    buyers: List[ComponentLinkedCompany] = Field(default_factory=list)
    capable_manufacturers_count: int = 0
    eligible_qualified_alternatives_count: int = 0
    conditionally_eligible_alternatives_count: int = 0
    ineligible_or_unknown_alternatives_count: int = 0
    has_limited_qualified_alternatives: bool = False
    alternative_scarcity_reason: str
    scenario_shortage_observed: Optional[bool] = None
    scenario_max_unmet_demand: Optional[float] = None
    scenario_provenance_note: Optional[str] = None


class CombinedQuestionSummary(BaseModel):
    """Highlighted companies/components answering the six Phase O6 intelligence questions."""

    model_config = ConfigDict(extra="forbid")

    question_id: str
    question: str
    count: int
    sample_entity_ids: List[str] = Field(default_factory=list)
    notes: str


class CombinedOverviewReport(BaseModel):
    """High-level overview across both SCCS engines without inventing any composite score."""

    model_config = ConfigDict(extra="forbid")

    phase: str = "O6"
    structural_network_nodes: int
    structural_network_edges: int
    operational_pilot_companies: int
    total_reconciled_entities: int
    mapping_status_counts: Dict[str, int]
    comparison_classification_counts: Dict[str, int]
    industry_counts: Dict[str, int]
    components_total: int
    components_with_limited_qualified_alternatives: int
    scenario_consistency_valid: bool
    question_highlights: List[CombinedQuestionSummary] = Field(default_factory=list)
    scientific_disclaimer: str
    assumptions_and_limitations: List[str] = Field(default_factory=list)


class CombinedDataQualityReport(BaseModel):
    """Transparent audit of mapping confidence, missing structural metrics, and operational gaps."""

    model_config = ConfigDict(extra="forbid")

    total_structural_nodes: int
    total_operational_companies: int
    total_reconciled_entities: int
    mapping_status_counts: Dict[str, int]
    ambiguous_entity_ids: List[str] = Field(default_factory=list)
    requires_review_entity_ids: List[str] = Field(default_factory=list)
    structural_nodes_with_missing_metrics: List[str] = Field(default_factory=list)
    operational_inventory_availability_counts: Dict[str, int]
    operational_capacity_availability_counts: Dict[str, int]
    operational_demand_availability_counts: Dict[str, int]
    financial_usd_inventory_records_excluded: int
    candidate_only_entities_count: int
    scenario_consistency_status: str
    valid_scenario_pathways: int
    invalid_scenario_pathways: int
    limitations: List[str] = Field(default_factory=list)


class CombinedCompareResponse(BaseModel):
    """Deterministic multi-entity comparison response without fabricated aggregate scores."""

    model_config = ConfigDict(extra="forbid")

    compared_entities: List[CombinedCompanyComparison]
    classification_breakdown: Dict[str, int]
    mapping_status_breakdown: Dict[str, int]
    shared_operational_components: List[str] = Field(default_factory=list)
    direct_structural_edges_between_selected: List[Dict[str, str]] = Field(default_factory=list)
    direct_operational_relationships_between_selected: List[Dict[str, str]] = Field(default_factory=list)
    include_scenario: bool
    comparison_notes: List[str] = Field(default_factory=list)
