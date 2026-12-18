/**
 * TypeScript contracts for SCCS Operational Intelligence API (`/api/v1/operational`).
 * Matches `backend/app/schemas/operational.py` and `docs/OPERATIONAL_API_CONTRACT.md`.
 */

export type IndustryType =
  | "electronics"
  | "automotive"
  | "pharmaceuticals"
  | "food_agriculture";

export type EvidenceStatus =
  | "verified"
  | "disclosed"
  | "candidate"
  | "scenario-only";

export type MeasurementStatus =
  | "verified"
  | "disclosed"
  | "scenario"
  | "unknown";

export type CompatibilityStatus =
  | "eligible"
  | "conditionally_eligible"
  | "ineligible"
  | "unknown";

export type BomType =
  | "formulation_composition"
  | "manufacturing_procurement_bom";

export type SimulationMode = "evidence_only" | "scenario_stress_test";

export interface IndustryCountSummary {
  target: number;
  actual: number;
}

export interface ProductCoverageSummary {
  total_products: number;
  by_industry: Record<string, number>;
  verified_count: number;
  disclosed_count: number;
}

export interface ComponentCoverageSummary {
  total_components: number;
  by_industry: Record<string, number>;
  verified_count: number;
  disclosed_count: number;
  bom_items_total: number;
  formulation_composition_boms: number;
  manufacturing_procurement_boms: number;
}

export interface FacilityCoverageSummary {
  total_facilities: number;
  headquarters_legal_facilities: number;
  manufacturing_or_processing_facilities: number;
  distribution_facilities: number;
  facilities_with_unknown_capacity: number;
}

export interface RelationshipEvidenceSummary {
  evidence_backed_total: number;
  verified_count: number;
  disclosed_count: number;
  candidate_count: number;
  scenario_only_count: number;
}

export interface OperationalAvailabilityStatus {
  availability_status: "available" | "unavailable_in_real_data" | "partial";
  real_usable_record_count: number;
  real_non_physical_or_unknown_count: number;
  scenario_only_record_count: number;
  note: string;
}

export interface OverviewScenarioValidationStatus {
  validation_status: "valid" | "invalid";
  is_valid: boolean;
  valid_pathway_count: number;
  invalid_pathway_count: number;
  pathway_count: number;
  error_count: number;
  warning_count: number;
}

export interface OverviewDataQualitySummary {
  overall_status: string;
  total_validation_errors: number;
  total_duplicate_ids: number;
  total_scenario_contamination_errors: number;
  warnings: string[];
}

export interface OperationalDataCorrectionsSummary {
  total_facilities: number;
  headquarters_legal_facilities: number;
  manufacturing_or_processing_facilities: number;
  distribution_facilities: number;
  financial_balance_sheet_inventories: number;
  usable_physical_inventories_real: number;
  formulation_composition_boms: number;
  manufacturing_procurement_boms: number;
  disclosed_relationships: number;
  candidate_relationships: number;
}

export interface OperationalOverviewData {
  phase: string;
  supported_industries: IndustryType[];
  pilot_company_count: number;
  target_pilot_company_count: number;
  company_counts_by_industry: Record<string, IndustryCountSummary>;
  product_coverage: ProductCoverageSummary;
  component_coverage: ComponentCoverageSummary;
  facility_coverage: FacilityCoverageSummary;
  relationship_evidence_counts: RelationshipEvidenceSummary;
  physical_inventory_availability: OperationalAvailabilityStatus;
  supplier_capacity_availability: OperationalAvailabilityStatus;
  buyer_demand_availability: OperationalAvailabilityStatus;
  scenario_consistency: OverviewScenarioValidationStatus;
  data_quality: OverviewDataQualitySummary;
  data_corrections: OperationalDataCorrectionsSummary;
}

export interface OperationalCompanyItem {
  company_id: string;
  official_name: string;
  industry: IndustryType;
  business_role: string;
  country: string;
  structural_company_id: string | null;
  identity_match_status: string;
  lei: string | null;
  cik: string | null;
  manufacturing_facility_count: number;
  headquarters_facility_count: number;
  distribution_facility_count: number;
  verified_or_disclosed_outgoing_relationships: number;
  disclosed_outgoing_relationships: number;
  candidate_outgoing_relationships: number;
  scenario_only_outgoing_relationships: number;
}

export interface OperationalCompaniesData {
  total_count: number;
  total_companies: number;
  limit: number;
  offset: number;
  returned_count: number;
  items: OperationalCompanyItem[];
}

export interface CatalogProductItem {
  product_id: string;
  company_id: string;
  product_name: string;
  industry: IndustryType;
  product_code: string | null;
  code_system: string | null;
  dosage_or_variant: string | null;
  unit_of_measure: string;
  source_id: string;
  retrieval_date: string;
  evidence_status: EvidenceStatus;
}

export interface CatalogComponentItem {
  component_id: string;
  component_name: string;
  component_category: string;
  industry: IndustryType;
  standard_code: string | null;
  technical_specs: string | null;
  unit_of_measure: string;
  source_id: string;
  retrieval_date: string;
  evidence_status: EvidenceStatus;
}

export interface CatalogBomMappingItem {
  bom_item_id: string;
  product_id: string;
  component_id: string;
  company_id: string;
  bom_type: BomType;
  technical_spec: string | null;
  quantity_per_unit: number | null;
  quantity_unit: string | null;
  measurement_status: MeasurementStatus;
  source_id: string;
  retrieval_date: string;
  evidence_status: EvidenceStatus;
  is_procurement_contract: boolean;
}

export interface ScenarioPathwayItem {
  component_id: string;
  component_name: string;
  industry: IndustryType;
  unit: string;
  period: string;
  supplier_ids: string[];
  buyer_ids: string[];
  relationship_ids: string[];
  capability_ids: string[];
  inventory_ids: string[];
  requirement_ids: string[];
  provenance_label: string;
}

export interface OperationalCatalogData {
  industry_filter: IndustryType | null;
  product_filter: string | null;
  component_filter: string | null;
  include_scenario: boolean;
  product_count: number;
  component_count: number;
  bom_mapping_count: number;
  formulation_composition_count: number;
  manufacturing_procurement_bom_count: number;
  scenario_pathway_count: number;
  products: CatalogProductItem[];
  components: CatalogComponentItem[];
  product_component_links: CatalogBomMappingItem[];
  scenario_pathways: ScenarioPathwayItem[];
}

export interface OperationalScenarioValidationData {
  validation_status: "valid" | "invalid";
  is_valid: boolean;
  valid_pathway_count: number;
  invalid_pathway_count: number;
  pathway_count: number;
  error_count: number;
  warning_count: number;
  component_mismatch_count: number;
  unit_mismatch_count: number;
  period_mismatch_count: number;
  missing_record_count: number;
  component_mismatches: string[];
  unit_mismatches: string[];
  period_mismatches: string[];
  missing_relationship_or_capability_records: string[];
  errors: string[];
  warnings: string[];
  pathways: ScenarioPathwayItem[];
}

export interface OperationalCompatibilityRequest {
  buyer_company_id: string;
  component_id: string;
  disrupted_supplier_id?: string | null;
  required_spec_keywords?: string[];
  include_scenario?: boolean;
}

export interface CompatibilityProvenanceSummary {
  has_manufacturing_facility: boolean;
  headquarters_only: boolean;
  capability_evidence_status: string;
  qualification_status: string;
  capacity_availability: string;
  capacity_unit: string | null;
  physical_inventory_status: string;
}

export interface CompatibilityCandidateItem {
  buyer_company_id: string;
  candidate_supplier_id: string;
  candidate_supplier_name: string;
  component_id: string;
  eligibility: CompatibilityStatus;
  component_category_compatible: boolean;
  technical_spec_compatible: boolean | null;
  manufacturer_capability_status: string;
  qualification_status: string;
  has_manufacturing_facility: boolean;
  manufacturing_facility_count: number;
  headquarters_only: boolean;
  capacity_availability: string;
  capacity_value: number | null;
  capacity_unit: string | null;
  physical_inventory_status: string;
  reasons: string[];
  evidence_provenance: CompatibilityProvenanceSummary | null;
}

export interface OperationalCompatibilityData {
  buyer_company_id: string;
  buyer_industry: IndustryType;
  component_id: string;
  component_industry: IndustryType;
  disrupted_supplier_id: string | null;
  include_scenario: boolean;
  allocation_performed: boolean;
  capacity_allocated: number;
  total_candidates: number;
  status_counts: Record<string, number>;
  candidates: CompatibilityCandidateItem[];
}

export interface OperationalSimulationRequest {
  industry?: IndustryType | null;
  disrupted_supplier_id?: string | null;
  disrupted_facility_id?: string | null;
  component_id?: string | null;
  product_id?: string | null;
  mode?: SimulationMode;
  period?: string | null;
  required_spec_keywords?: string[];
  include_candidate_relationships?: boolean;
  allow_conditional_alternatives?: boolean;
}

export interface OperationalProductSummary {
  product_id: string;
  product_name: string;
  code_system: string;
}

export interface DisruptionTargetInfo {
  industry: IndustryType;
  disrupted_supplier_id: string;
  disrupted_supplier_name: string;
  disrupted_facility_id: string | null;
  disrupted_facility_role: string | null;
  disrupted_facility_manufacturing_capable: boolean | null;
  component_id: string;
  component_name: string;
  unit: string;
  product_id: string | null;
  product_name: string | null;
  required_spec_keywords: string[];
  resolution_notes: string[];
}

export interface SupplierBaselineInfo {
  real_disclosed_capacity: number | null;
  real_capacity_status: string;
  scenario_assumed_capacity: number | null;
  scenario_assumed_lead_time_days: number | null;
  unit: string;
  period: string;
}

export interface ActualEvidenceTotals {
  affected_buyer_count: number;
  disclosed_or_verified_relationships: number;
  candidate_relationships_unverified: number;
  formulation_composition_references: number;
  excluded_financial_balance_sheet_records: number;
  verified_physical_inventory_quantity: number | null;
  verified_supplier_capacity_available: boolean;
  physical_shortage_calculable_from_real_data_only: boolean;
}

export interface ScenarioStressTestTotals {
  scenario_data_available_for_target: boolean;
  total_affected_buyers_including_scenario: number;
  scenario_relationships_used: number;
  buyers_with_scenario_demand: number;
  buyers_with_unknown_demand: number;
  total_scenario_demand: number;
  total_scenario_inventory_applied: number;
  total_alternative_capacity_allocated: number;
  total_residual_unmet_demand: number;
  unit: string;
  period: string;
  provenance_label: string;
}

export interface DemandSummary {
  quantity: number | null;
  unit: string | null;
  period: string | null;
  provenance: string;
}

export interface InventorySummary {
  usable_physical_quantity: number | null;
  applied_quantity: number | null;
  unit: string | null;
  period: string | null;
  availability_status: string;
  provenance: string;
  excluded_financial_balance_sheet_records: number;
}

export interface AlternativeAllocationItem {
  alternative_supplier_id: string;
  alternative_supplier_name: string;
  eligibility: CompatibilityStatus;
  qualification_status: string;
  allocated_quantity: number;
  unit: string;
  period: string;
  capacity_source_status: string;
  capacity_provenance: string;
  lead_time_days: number | null;
  remaining_pool_capacity: number;
}

export interface AffectedBuyerImpact {
  buyer_company_id: string;
  buyer_company_name: string;
  buyer_industry: IndustryType;
  relationship_id: string;
  relationship_evidence_status: EvidenceStatus;
  relationship_match_basis: string;
  evidence_url: string | null;
  evidence_date: string | null;
  affected_products: OperationalProductSummary[];
  demand: DemandSummary;
  inventory: InventorySummary;
  alternative_allocations: AlternativeAllocationItem[];
  total_alternative_allocated: number;
  residual_unmet_demand: number | null;
  unmet_demand_pct: number | null;
  shortage_status: string;
  assessed_alternatives: CompatibilityCandidateItem[];
  notes: string[];
}

export interface FormulationDependencyItem {
  bom_item_id: string;
  product_id: string;
  product_name: string;
  company_id: string;
  company_name: string;
  component_id: string;
  bom_type: BomType;
  quantity_per_unit: number | null;
  quantity_unit: string | null;
  measurement_status: MeasurementStatus;
  evidence_status: EvidenceStatus;
  provenance_note: string;
}

export interface AssessedAlternativePoolItem {
  buyer_company_id: string;
  candidate_supplier_id: string;
  candidate_supplier_name: string;
  eligibility: CompatibilityStatus;
  component_category_compatible: boolean;
  technical_spec_compatible: boolean | null;
  manufacturer_capability_status: string;
  qualification_status: string;
  has_manufacturing_facility: boolean;
  headquarters_only: boolean;
  capacity_availability: string;
  capacity_value: number | null;
  capacity_unit: string | null;
  remaining_pool_capacity: number;
  reasons: string[];
}

export interface OperationalSimulationData {
  phase: string;
  mode: SimulationMode;
  period: string;
  scenario_consistency_valid: boolean;
  disruption_target: DisruptionTargetInfo;
  disrupted_supplier_baseline: SupplierBaselineInfo;
  totals_actual_evidence: ActualEvidenceTotals;
  totals_scenario_stress_test: ScenarioStressTestTotals | null;
  affected_buyers: AffectedBuyerImpact[];
  formulation_dependencies: FormulationDependencyItem[];
  alternative_suppliers_assessed: AssessedAlternativePoolItem[];
  scientific_constraints_enforced: string[];
}
