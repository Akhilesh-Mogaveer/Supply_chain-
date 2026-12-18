/**
 * TypeScript contracts for SCCS Phase O6 Combined Intelligence API (`/api/v1/combined`).
 * Matches `backend/sccs_combined/schemas.py` and `backend/app/schemas/combined.py` verbatim.
 */

export type MappingStatus = "matched" | "unmatched" | "ambiguous" | "requires_review";
export type MappingConfidence = "high" | "medium" | "low" | "none";

export type ComparisonClassification =
  | "structural_and_operational_exposure"
  | "structural_exposure_only"
  | "operational_exposure_only"
  | "insufficient_operational_evidence"
  | "insufficient_structural_evidence"
  | "no_detected_exposure_in_available_data";

export type EvidenceProvenanceTier =
  | "verified"
  | "disclosed"
  | "candidate"
  | "none"
  | "mixed";

export type OperationalAvailabilityState =
  | "known_available"
  | "known_zero"
  | "financial_disclosure_only_excluded"
  | "unknown"
  | "not_disclosed"
  | "scenario_only_available"
  | "not_in_operational_scope";

export interface StructuralSourceRecord {
  dataset: string;
  record_id: string | null;
  graph_snapshot: string;
  metric_source: string;
}

export interface OperationalSourceRecord {
  table: string;
  record_id: string;
  evidence_status: string;
  source_id: string | null;
  measurement_status: string | null;
  provenance_note: string | null;
}

export interface TraceabilityInfo {
  mapping_status: MappingStatus;
  structural_source_records: StructuralSourceRecord[];
  operational_source_records: OperationalSourceRecord[];
  evidence_statuses_observed: string[];
  measurement_statuses_observed: string[];
  scenario_provenance_notes: string[];
}

export interface EntityMappingRecord {
  canonical_entity_id: string;
  display_name: string;
  structural_company_id: string | null;
  operational_company_id: string | null;
  structural_name: string | null;
  operational_name: string | null;
  structural_sector: string | null;
  operational_industry: string | null;
  country: string | null;
  mapping_status: MappingStatus;
  mapping_confidence: MappingConfidence;
  mapping_method: string;
  evidence: string;
  ambiguity_reason: string | null;
  candidate_structural_ids: string[];
  candidate_operational_ids: string[];
  source_provenance: string[];
}

export interface StructuralDisruptionImpactSummary {
  direct_customers_count: number | null;
  indirect_companies_count: number | null;
  downstream_reachable_count: number | null;
  downstream_reachability_pct: number | null;
  max_cascade_depth: number | null;
  companies_with_unaffected_suppliers: number | null;
  companies_without_unaffected_suppliers: number | null;
  structural_resilience_percentage: number | null;
}

export interface StructuralExposureRecord {
  company_id: string;
  company_name: string;
  sector: string | null;
  country: string | null;
  segment: string | null;
  in_degree: number;
  out_degree: number;
  total_degree: number;
  betweenness_centrality: number | null;
  downstream_reachable_count: number | null;
  downstream_reachability_pct: number | null;
  upstream_exposure_count: number | null;
  unbuffered_exposure_count: number | null;
  structural_criticality_score: number | null;
  criticality_rank: number | null;
  criticality_category: string | null;
  structural_vulnerability_score: number | null;
  vulnerability_rank: number | null;
  vulnerability_category: string | null;
  component_id: string | null;
  component_size: number | null;
  structural_role: string | null;
  disruption_impact_summary: StructuralDisruptionImpactSummary;
  has_structural_exposure: boolean;
  metrics_available: boolean;
  missing_metrics: string[];
  source_records: StructuralSourceRecord[];
}

export interface OperationalDependencyItem {
  relationship_id: string;
  direction: "upstream_supplier" | "downstream_customer";
  counterparty_id: string;
  counterparty_name: string;
  component_id: string | null;
  component_name: string | null;
  product_id: string | null;
  relationship_type: string;
  evidence_status: "verified" | "disclosed" | "candidate";
  evidence_url: string | null;
  evidence_date: string | null;
  source_id: string;
  provenance_note: string | null;
}

export interface OperationalAlternativeSummary {
  component_id: string;
  component_name: string;
  as_buyer_id: string;
  disrupted_supplier_id: string;
  eligible_qualified_count: number;
  conditionally_eligible_count: number;
  ineligible_or_unknown_count: number;
  has_known_capacity_alternative: boolean;
  limited_qualified_alternatives: boolean;
}

export interface OperationalScenarioOutcomeDetail {
  provenance_label: "SCENARIO_ONLY";
  role_in_scenario: "disrupted_supplier" | "affected_buyer";
  disrupted_supplier_id: string;
  buyer_company_id: string;
  component_id: string;
  period: string;
  demand_quantity: number | null;
  applied_inventory_quantity: number | null;
  alternative_allocated_quantity: number | null;
  residual_unmet_demand: number | null;
  unmet_demand_pct: number | null;
  unit: string | null;
  shortage_status: string;
  has_shortage: boolean;
}

export interface OperationalScenarioOutcomesSummary {
  provenance_label: "SCENARIO_ONLY";
  scenario_only_relationships_count: number;
  scenarios_evaluated: number;
  has_scenario_shortage: boolean;
  max_scenario_unmet_demand: number | null;
  details: OperationalScenarioOutcomeDetail[];
}

export interface OperationalExposureRecord {
  company_id: string;
  official_name: string;
  industry: string;
  business_role: string;
  country: string;
  product_count: number;
  component_dependency_ids: string[];
  procurement_bom_count: number;
  formulation_bom_count: number;
  disclosed_or_verified_relationships_count: number;
  candidate_relationships_count: number;
  upstream_dependencies_count: number;
  downstream_dependencies_count: number;
  relationship_evidence_tier: EvidenceProvenanceTier;
  disclosed_capabilities_count: number;
  manufacturing_facility_count: number;
  headquarters_facility_count: number;
  distribution_facility_count: number;
  has_manufacturing_evidence: boolean;
  physical_inventory_availability: OperationalAvailabilityState;
  financial_usd_inventory_records_excluded: number;
  supplier_capacity_availability: OperationalAvailabilityState;
  buyer_demand_availability: OperationalAvailabilityState;
  has_real_operational_exposure: boolean;
  dependencies: OperationalDependencyItem[];
  alternative_summaries: OperationalAlternativeSummary[];
  scenario_outcomes: OperationalScenarioOutcomesSummary | null;
  source_records: OperationalSourceRecord[];
}

export interface CombinedQuestionFlags {
  is_structurally_central_with_disclosed_deps: boolean;
  is_high_structural_insufficient_operational: boolean;
  has_operational_deps_low_structural_centrality: boolean;
  is_structural_chokepoint_with_scenario_shortage: boolean;
  has_insufficient_operational_impact_data: boolean;
  has_limited_qualified_alternatives: boolean;
}

export interface CombinedCompanyComparison {
  canonical_entity_id: string;
  display_name: string;
  entity_mapping: EntityMappingRecord;
  structural_exposure: StructuralExposureRecord | null;
  operational_exposure: OperationalExposureRecord | null;
  comparison_classification: ComparisonClassification;
  classification_rationale: string;
  question_flags: CombinedQuestionFlags;
  risk_signals: string[];
  limitations: string[];
  traceability: TraceabilityInfo;
}

export interface ComponentLinkedCompany {
  canonical_entity_id: string;
  operational_company_id: string;
  official_name: string;
  structural_company_id: string | null;
  mapping_status: MappingStatus;
  structural_criticality_score: number | null;
  criticality_category: string | null;
  structural_vulnerability_score: number | null;
  vulnerability_category: string | null;
  evidence_status: string;
}

export interface ComponentCombinedExposureItem {
  component_id: string;
  component_name: string;
  component_category: string;
  industry: string;
  unit_of_measure: string | null;
  evidence_status: string;
  is_formulation_ingredient_only: boolean;
  procurement_bom_count: number;
  formulation_bom_count: number;
  disclosed_or_verified_relationships_count: number;
  candidate_relationships_count: number;
  scenario_only_relationships_count: number;
  suppliers: ComponentLinkedCompany[];
  buyers: ComponentLinkedCompany[];
  capable_manufacturers_count: number;
  eligible_qualified_alternatives_count: number;
  conditionally_eligible_alternatives_count: number;
  ineligible_or_unknown_alternatives_count: number;
  has_limited_qualified_alternatives: boolean;
  alternative_scarcity_reason: string;
  scenario_shortage_observed: boolean | null;
  scenario_max_unmet_demand: number | null;
  scenario_provenance_note: string | null;
}

export interface CombinedQuestionSummary {
  question_id: string;
  question: string;
  count: number;
  sample_entity_ids: string[];
  notes: string;
}

export interface CombinedOverviewReport {
  phase: string;
  structural_network_nodes: number;
  structural_network_edges: number;
  operational_pilot_companies: number;
  total_reconciled_entities: number;
  mapping_status_counts: Record<string, number>;
  comparison_classification_counts: Record<string, number>;
  industry_counts: Record<string, number>;
  components_total: number;
  components_with_limited_qualified_alternatives: number;
  scenario_consistency_valid: boolean;
  question_highlights: CombinedQuestionSummary[];
  scientific_disclaimer: string;
  assumptions_and_limitations: string[];
}

export interface CombinedDataQualityReport {
  total_structural_nodes: number;
  total_operational_companies: number;
  total_reconciled_entities: number;
  mapping_status_counts: Record<string, number>;
  ambiguous_entity_ids: string[];
  requires_review_entity_ids: string[];
  structural_nodes_with_missing_metrics: string[];
  operational_inventory_availability_counts: Record<string, number>;
  operational_capacity_availability_counts: Record<string, number>;
  operational_demand_availability_counts: Record<string, number>;
  financial_usd_inventory_records_excluded: number;
  candidate_only_entities_count: number;
  scenario_consistency_status: string;
  valid_scenario_pathways: number;
  invalid_scenario_pathways: number;
  limitations: string[];
}

export interface CombinedExposureListData {
  total_count: number;
  limit: number;
  offset: number;
  include_scenario: boolean;
  items: CombinedCompanyComparison[];
}

export interface CombinedComponentListData {
  total_count: number;
  limit: number;
  offset: number;
  include_scenario: boolean;
  items: ComponentCombinedExposureItem[];
}

export interface CombinedCompareRequest {
  company_ids: string[];
  include_scenario?: boolean;
}

export interface CombinedCompareResponse {
  compared_entities: CombinedCompanyComparison[];
  classification_breakdown: Record<string, number>;
  mapping_status_breakdown: Record<string, number>;
  shared_operational_components: string[];
  direct_structural_edges_between_selected: Array<{
    source_company_id: string;
    target_company_id: string;
  }>;
  direct_operational_relationships_between_selected: Array<{
    supplier_id: string;
    customer_id: string;
    component_id: string;
    evidence_status: string;
  }>;
  include_scenario: boolean;
  comparison_notes: string[];
}
