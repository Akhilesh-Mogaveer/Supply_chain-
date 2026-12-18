/**
 * TypeScript domain contracts matching FastAPI `/api/v1` schemas verbatim.
 * Never invents empirical flows, capacities, or financial losses.
 */

export interface PaginationMeta {
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface ApiMeta {
  pagination?: PaginationMeta;
  weights?: Record<string, number>;
  scientific_note?: string;
  count?: number;
  available_scenario_ids?: string[];
  risk_category_sensitivity?: Array<Record<string, unknown>>;
  error_code?: string;
  details?: unknown;
  [key: string]: unknown;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
  meta: ApiMeta;
}

export interface HealthData {
  status: string;
  app_name: string;
  app_version: string;
  environment: string;
  engine_available: boolean;
  datasets_available: boolean;
  master_graph_nodes: number | null;
  master_graph_edges: number | null;
}

export interface NetworkSummaryData {
  total_nodes: number;
  total_edges: number;
  is_directed: boolean;
  relationship_direction: string;
  network_density: number;
  average_in_degree: number;
  average_out_degree: number;
  is_dag: boolean;
  number_of_weakly_connected_components: number;
  number_of_strongly_connected_components: number;
  size_of_largest_weakly_connected_component: number;
  number_of_isolated_companies: number;
  number_of_source_nodes: number;
  number_of_sink_nodes: number;
  weakly_connected_component_size_distribution: Record<string, number>;
  top_10_betweenness_centrality: Array<Record<string, unknown>>;
  top_10_out_degree: Array<Record<string, unknown>>;
  top_10_in_degree: Array<Record<string, unknown>>;
}

export interface GraphNodeItem {
  company_id: string;
  company_name: string;
  country: string | null;
  sector: string | null;
  segment: string | null;
  in_degree: number;
  out_degree: number;
  total_degree: number;
  betweenness_centrality: number | null;
  criticality_score: number | null;
  criticality_category: string | null;
  vulnerability_score: number | null;
  vulnerability_category: string | null;
}

export interface GraphEdgeItem {
  source_company_id: string;
  target_company_id: string;
  relationship_direction: string;
}

export interface NetworkGraphData {
  nodes: GraphNodeItem[];
  edges: GraphEdgeItem[];
  total_graph_nodes: number;
  total_graph_edges: number;
  returned_nodes: number;
  returned_edges: number;
}

export interface CompanySummaryItem {
  company_id: string;
  company_name: string;
  country: string | null;
  sector: string | null;
  segment: string | null;
  in_degree: number;
  out_degree: number;
  total_degree: number;
  betweenness_centrality: number | null;
  structural_role: string | null;
  supplier_criticality_score: number | null;
  criticality_category: string | null;
  structural_vulnerability_score: number | null;
  vulnerability_category: string | null;
}

export interface RelatedCompanyItem {
  company_id: string;
  company_name: string;
  sector: string | null;
  country: string | null;
  segment: string | null;
}

export interface CompanyNetworkMetrics {
  in_degree: number;
  out_degree: number;
  total_degree: number;
  in_degree_centrality: number | null;
  out_degree_centrality: number | null;
  betweenness_centrality: number | null;
  is_source: boolean;
  is_sink: boolean;
  is_isolated: boolean;
  component_id: string | null;
  component_size: number | null;
  structural_role: string | null;
}

export interface CompanyRiskProfile {
  supplier_criticality_score: number | null;
  criticality_rank: number | null;
  criticality_category: string | null;
  criticality_explanation: string | null;
  downstream_reachable_count: number | null;
  downstream_reachability_pct: number | null;
  max_cascade_depth: number | null;
  structural_vulnerability_score: number | null;
  vulnerability_rank: number | null;
  vulnerability_category: string | null;
  vulnerability_explanation: string | null;
  supplier_concentration_index: number | null;
  is_single_recorded_supplier: boolean | null;
  upstream_exposure_count: number | null;
  unbuffered_exposure_count: number | null;
}

export interface CompanyDetailData {
  company_id: string;
  company_name: string;
  country: string | null;
  sector: string | null;
  segment: string | null;
  recorded_suppliers_count: number;
  recorded_customers_count: number;
  recorded_suppliers: RelatedCompanyItem[];
  recorded_customers: RelatedCompanyItem[];
  network_metrics: CompanyNetworkMetrics;
  risk_information: CompanyRiskProfile | null;
}

export interface CriticalityItem {
  criticality_rank: number;
  company_id: string;
  company_name: string;
  sector: string | null;
  country: string | null;
  out_degree: number;
  in_degree: number;
  betweenness_centrality: number;
  pagerank_upstream_influence: number;
  pagerank_downstream_dependency: number;
  downstream_reachable_count: number;
  downstream_reachability_pct: number;
  max_cascade_depth: number;
  non_resilient_downstream_count: number;
  resilient_downstream_count: number;
  downstream_resilience_pct: number;
  supplier_criticality_score: number;
  criticality_category: string;
  criticality_explanation: string;
}

export interface CriticalityDetailData extends CriticalityItem {
  downstream_reach_norm: number;
  non_resilient_downstream_norm: number;
  reverse_pagerank_norm: number;
  betweenness_norm: number;
  max_cascade_depth_norm: number;
  contrib_downstream_reach: number;
  contrib_non_resilient_downstream: number;
  contrib_reverse_pagerank: number;
  contrib_betweenness: number;
  contrib_cascade_depth: number;
  weights_used: Record<string, number>;
}

export interface VulnerabilityItem {
  vulnerability_rank: number;
  company_id: string;
  company_name: string;
  sector: string | null;
  country: string | null;
  in_degree: number;
  out_degree: number;
  supplier_concentration_index: number;
  is_single_recorded_supplier: boolean;
  upstream_exposure_count: number;
  unbuffered_exposure_count: number;
  downstream_reachable_count: number;
  downstream_resilience_pct: number;
  supplier_criticality_score: number;
  criticality_category: string;
  structural_vulnerability_score: number;
  vulnerability_category: string;
  vulnerability_explanation: string;
}

export interface VulnerabilityDetailData extends VulnerabilityItem {
  contrib_unbuffered_exposure: number;
  contrib_supplier_concentration: number;
  contrib_upstream_exposure: number;
  contrib_criticality_spillover: number;
  recorded_suppliers: RelatedCompanyItem[];
  weights_used: Record<string, number>;
}

export interface ExposedCompanyItem {
  company_id: string;
  company_name: string;
  sector: string;
  country: string;
  cascade_depth: number;
  exposure_type: string;
  is_direct_customer: boolean;
  total_recorded_suppliers: number;
  suppliers_in_affected_set_count: number;
  unaffected_suppliers_count: number;
  has_unaffected_recorded_supplier: boolean;
  resilience_classification: string;
  immediate_supplier_in_cascade: string;
  propagation_path: string;
  suppliers_in_affected_set_list: string;
  unaffected_suppliers_list: string;
}

export interface MultiExposedCompanyItem {
  scenario_id: string;
  company_id: string;
  company_name: string;
  sector: string;
  country: string;
  min_cascade_depth: number;
  exposure_type: string;
  is_direct_customer: boolean;
  disrupting_sources_count: number;
  is_overlapping_exposure: boolean;
  disrupting_sources_ids: string;
  disrupting_sources_list: string;
  closest_disrupted_supplier: string;
  per_source_depths: string;
  shortest_propagation_path: string;
  total_recorded_suppliers: number;
  suppliers_in_affected_set_count: number;
  unaffected_suppliers_count: number;
  has_unaffected_recorded_supplier: boolean;
  resilience_classification: string;
  suppliers_in_affected_set_list: string;
  unaffected_suppliers_list: string;
}

export interface SingleSimulationData {
  scenario_id: string;
  target_company_id: string;
  target_company_name: string;
  target_sector: string;
  target_country: string;
  scenario_graph_removed_target: boolean;
  total_direct_customers: number;
  total_indirect_companies: number;
  total_downstream_reachable: number;
  maximum_cascade_depth: number;
  percentage_of_network_exposed: number;
  tier_distribution: Record<string, number>;
  companies_with_unaffected_suppliers: number;
  companies_without_unaffected_suppliers: number;
  structural_resilience_percentage: number;
  tier_with_unaffected_distribution: Record<string, number>;
  tier_without_unaffected_distribution: Record<string, number>;
  direct_customers_list: string[];
  directly_exposed_companies: ExposedCompanyItem[];
  indirectly_exposed_companies: ExposedCompanyItem[];
  master_graph_nodes_after: number;
  master_graph_edges_after: number;
  assumptions: Record<string, string>;
}

export interface MultiSimulationData {
  scenario_id: string;
  target_company_ids: string[];
  target_company_names: string[];
  num_disrupted_suppliers: number;
  scenario_graph_removed_all_targets: boolean;
  total_unique_exposed: number;
  total_direct_customers: number;
  total_indirect_companies: number;
  maximum_cascade_depth: number;
  percentage_of_network_exposed: number;
  tier_distribution: Record<string, number>;
  sum_of_individual_exposures: number;
  double_counting_avoided: number;
  overlapping_exposed_companies_count: number;
  unique_source_exposed_companies_count: number;
  overlap_percentage_of_exposed: number;
  overlap_multiplicity_distribution: Record<string, number>;
  disrupted_targets_also_downstream: string[];
  disrupted_targets_also_downstream_count: number;
  companies_with_unaffected_suppliers: number;
  companies_without_unaffected_suppliers: number;
  structural_resilience_percentage: number;
  tier_with_unaffected_distribution: Record<string, number>;
  tier_without_unaffected_distribution: Record<string, number>;
  individual_scenario_summaries: Record<string, Record<string, unknown>>;
  direct_exposed_companies: MultiExposedCompanyItem[];
  indirect_exposed_companies: MultiExposedCompanyItem[];
  master_graph_nodes_after: number;
  master_graph_edges_after: number;
  assumptions: Record<string, string>;
}

export interface RecommendedScenarioItem {
  recommendation_rank: number;
  scenario_id: string;
  selection_strategy: string;
  target_supplier_ids: string;
  target_supplier_names: string;
  num_targets: number;
  mean_target_criticality: number;
  total_unique_exposed: number;
  overlapping_exposed_count: number;
  maximum_cascade_depth: number;
  structural_resilience_pct: number;
  recommendation_reason: string;
}

export interface ScenarioRiskComparisonItem {
  scenario_id: string;
  scenario_type: string;
  target_supplier_ids: string;
  target_supplier_names: string;
  num_targets: number;
  mean_target_criticality: number;
  unique_exposed_companies: number;
  direct_exposed_companies: number;
  indirect_exposed_companies: number;
  overlapping_exposed_companies: number;
  sum_of_individual_exposures: number;
  double_counting_avoided: number;
  max_min_cascade_depth: number;
  network_exposure_pct: number;
  companies_with_unaffected_suppliers: number;
  companies_without_unaffected_suppliers: number;
  structural_resilience_pct: number;
  max_vulnerability_among_exposed: number;
}

export interface ResilienceSummaryData {
  target_id: string;
  target_name: string;
  sector: string | null;
  country: string | null;
  source_mode: string;
  total_direct_customers: number;
  total_indirect_companies: number;
  total_downstream_reachable: number;
  maximum_cascade_depth: number;
  pct_network_exposed: number;
  companies_with_unaffected_suppliers: number;
  companies_without_unaffected_suppliers: number;
  structural_resilience_percentage: number;
  tier_distribution: Record<string, number>;
  tier_with_unaffected_distribution: Record<string, number>;
  tier_without_unaffected_distribution: Record<string, number>;
  exposed_companies: ExposedCompanyItem[];
  assumptions: Record<string, string>;
}

export interface SensitivitySchemeItem {
  weighting_scheme: string;
  w_downstream_reach: number;
  w_unbuffered_downstream: number;
  w_reverse_pagerank: number;
  w_betweenness: number;
  w_cascade_depth: number;
  spearman_rho_all_nodes: number;
  spearman_rho_active_suppliers: number;
  top_10_overlap_count: number;
  top_10_overlap_pct: number;
  top_20_overlap_count: number;
  top_20_overlap_pct: number;
  mean_abs_rank_shift_all: number;
  max_abs_rank_shift_all: number;
  category_changes_vs_baseline: number;
  active_score_mean: number;
  active_score_median: number;
  active_score_std: number;
  active_score_max: number;
}

export interface RankStabilityItem {
  company_id: string;
  company_name: string;
  out_degree: number;
  in_degree: number;
  downstream_reachable_count: number;
  non_resilient_downstream_count: number;
  max_cascade_depth: number;
  betweenness_centrality: number;
  pagerank_upstream_influence: number;
  baseline_rank: number;
  equal_rank: number;
  reach_heavy_rank: number;
  unbuffered_heavy_rank: number;
  centrality_heavy_rank: number;
  depth_heavy_rank: number;
  min_rank: number;
  max_rank: number;
  rank_range: number;
  baseline_score: number;
  min_score: number;
  max_score: number;
  distinct_categories_assigned: number;
  consistently_top_10: boolean;
  consistently_top_20: boolean;
  rank_shift_explanation: string;
}

export interface ValidationSummaryData {
  metadata: Record<string, unknown>;
  criticality_sensitivity_summary: Array<Record<string, unknown>>;
  ranking_stability_highlights: Record<string, unknown>;
  concentration_metric_validation: Record<string, unknown>;
  vulnerability_validation: Record<string, unknown>;
  scenario_recommendation_validation: Record<string, unknown>;
  synthetic_robustness_summary: Record<string, unknown>;
}

export type AppMode = "landing" | "console";

export type IntelligenceSection = "structural" | "operational" | "combined";

export type StructuralTab =
  | "executive"
  | "network"
  | "simulator"
  | "risk"
  | "scenarios"
  | "resilience"
  | "validation"
  | "company";

export type OperationalTab =
  | "op_overview"
  | "op_industries"
  | "op_companies"
  | "op_catalog"
  | "op_relationships"
  | "op_alternatives"
  | "op_simulation"
  | "op_impact"
  | "op_quality";

export type CombinedTab =
  | "comb_overview"
  | "comb_exposure"
  | "comb_compare"
  | "comb_components"
  | "comb_mapping"
  | "comb_traceability";

export type ConsoleTab = StructuralTab | OperationalTab | CombinedTab;

export type HubTab =
  | "hub_structural"
  | "hub_operational"
  | "hub_combined"
  | "hub_search"
  | "hub_data_evidence";

export type ActiveTab = ConsoleTab | HubTab;

export type SidebarDestinationId =
  | "nav_executive"
  | "nav_structural"
  | "nav_operational"
  | "nav_combined"
  | "nav_search"
  | "nav_data_evidence"
  | "nav_validation";
