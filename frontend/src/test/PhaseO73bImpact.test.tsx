import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";

function envelope<T>(data: T, meta: Record<string, unknown> = {}) {
  return { success: true, message: "ok", data, meta };
}

function buildImpactMockFetch(options?: { failOverview?: boolean }) {
  return vi.fn((urlInput: RequestInfo | URL, init?: RequestInit) => {
    const url = String(urlInput);

    if (url.endsWith("/api/v1/health")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              status: "healthy",
              app_name: "SCCS API",
              app_version: "0.7.0",
              environment: "test",
              engine_available: true,
              datasets_available: true,
              master_graph_nodes: 250,
              master_graph_edges: 445,
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.endsWith("/api/v1/network/summary")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              total_nodes: 250,
              total_edges: 445,
              is_directed: true,
              relationship_direction: "supplier_id -> customer_id",
              network_density: 0.007,
              average_in_degree: 1.78,
              average_out_degree: 1.78,
              is_dag: true,
              number_of_weakly_connected_components: 16,
              number_of_strongly_connected_components: 250,
              size_of_largest_weakly_connected_component: 184,
              number_of_isolated_companies: 11,
              number_of_source_nodes: 104,
              number_of_sink_nodes: 89,
              weakly_connected_component_size_distribution: {},
              top_10_betweenness_centrality: [],
              top_10_out_degree: [],
              top_10_in_degree: [],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/operational/overview")) {
      if (options?.failOverview) {
        return Promise.resolve(
          new Response(JSON.stringify({ detail: "Overview service failure" }), { status: 500 })
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              phase: "O4",
              supported_industries: [
                "electronics",
                "automotive",
                "pharmaceuticals",
                "food_agriculture",
              ],
              pilot_company_count: 30,
              target_pilot_company_count: 30,
              company_counts_by_industry: {
                electronics: { target: 8, actual: 8 },
                automotive: { target: 8, actual: 8 },
                pharmaceuticals: { target: 7, actual: 7 },
                food_agriculture: { target: 7, actual: 7 },
              },
              product_coverage: {
                total_products: 46,
                by_industry: {
                  electronics: 2,
                  automotive: 8,
                  pharmaceuticals: 33,
                  food_agriculture: 3,
                },
                verified_count: 39,
                disclosed_count: 7,
              },
              component_coverage: {
                total_components: 46,
                by_industry: {
                  electronics: 3,
                  automotive: 5,
                  pharmaceuticals: 34,
                  food_agriculture: 4,
                },
                verified_count: 38,
                disclosed_count: 8,
                bom_items_total: 52,
                formulation_composition_boms: 48,
                manufacturing_procurement_boms: 4,
              },
              facility_coverage: {
                total_facilities: 52,
                headquarters_legal_facilities: 30,
                manufacturing_or_processing_facilities: 21,
                distribution_facilities: 1,
                facilities_with_unknown_capacity: 52,
              },
              relationship_evidence_counts: {
                evidence_backed_total: 25,
                verified_count: 0,
                disclosed_count: 7,
                candidate_count: 18,
                scenario_only_count: 1,
              },
              physical_inventory_availability: {
                availability_status: "unavailable_in_real_data",
                real_usable_record_count: 0,
                real_non_physical_or_unknown_count: 30,
                scenario_only_record_count: 6,
                note: "Corporate SEC XBRL USD inventory balances are strictly excluded from physical unit calculations.",
              },
              supplier_capacity_availability: {
                availability_status: "unavailable_in_real_data",
                real_usable_record_count: 0,
                real_non_physical_or_unknown_count: 7,
                scenario_only_record_count: 5,
                note: "Unknown supplier capacities are treated as 0 allocatable units, never unlimited.",
              },
              buyer_demand_availability: {
                availability_status: "unavailable_in_real_data",
                real_usable_record_count: 0,
                real_non_physical_or_unknown_count: 0,
                scenario_only_record_count: 6,
                note: "No public per-component unit buyer demand schedules exist; only scenario-labelled stress inputs provide demand.",
              },
              scenario_consistency: {
                validation_status: "valid",
                is_valid: true,
                valid_pathway_count: 5,
                invalid_pathway_count: 0,
                pathway_count: 5,
                error_count: 0,
                warning_count: 1,
              },
              data_quality: {
                overall_status: "passed",
                total_validation_errors: 0,
                total_duplicate_ids: 0,
                total_scenario_contamination_errors: 0,
                warnings: [
                  "No real physical unit inventories recorded (29 financial USD balance-sheet disclosures excluded).",
                ],
              },
              data_corrections: {
                total_facilities: 52,
                headquarters_legal_facilities: 30,
                manufacturing_or_processing_facilities: 21,
                distribution_facilities: 1,
                financial_balance_sheet_inventories: 29,
                usable_physical_inventories_real: 0,
                formulation_composition_boms: 48,
                manufacturing_procurement_boms: 4,
                disclosed_relationships: 7,
                candidate_relationships: 18,
              },
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/operational/companies")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              total_count: 4,
              total_companies: 30,
              limit: 250,
              offset: 0,
              returned_count: 4,
              items: [
                {
                  company_id: "tsm",
                  official_name: "TAIWAN SEMICONDUCTOR MANUFACTURING CO LTD",
                  industry: "electronics",
                  business_role: "Foundry",
                  country: "Taiwan",
                  structural_company_id: null,
                  identity_match_status: "new_operational_entity",
                  lei: null,
                  cik: null,
                  manufacturing_facility_count: 3,
                  headquarters_facility_count: 1,
                  distribution_facility_count: 0,
                  verified_or_disclosed_outgoing_relationships: 2,
                  disclosed_outgoing_relationships: 2,
                  candidate_outgoing_relationships: 0,
                  scenario_only_outgoing_relationships: 0,
                },
                {
                  company_id: "nvda",
                  official_name: "NVIDIA CORP",
                  industry: "electronics",
                  business_role: "GPU",
                  country: "USA",
                  structural_company_id: "NVDA",
                  identity_match_status: "matched",
                  lei: null,
                  cik: null,
                  manufacturing_facility_count: 0,
                  headquarters_facility_count: 1,
                  distribution_facility_count: 0,
                  verified_or_disclosed_outgoing_relationships: 0,
                  disclosed_outgoing_relationships: 0,
                  candidate_outgoing_relationships: 1,
                  scenario_only_outgoing_relationships: 0,
                },
                {
                  company_id: "bwa",
                  official_name: "BORGWARNER INC",
                  industry: "automotive",
                  business_role: "Tier-1",
                  country: "USA",
                  structural_company_id: null,
                  identity_match_status: "new_operational_entity",
                  lei: null,
                  cik: null,
                  manufacturing_facility_count: 1,
                  headquarters_facility_count: 1,
                  distribution_facility_count: 0,
                  verified_or_disclosed_outgoing_relationships: 2,
                  disclosed_outgoing_relationships: 2,
                  candidate_outgoing_relationships: 0,
                  scenario_only_outgoing_relationships: 0,
                },
                {
                  company_id: "lly",
                  official_name: "ELI LILLY & CO",
                  industry: "pharmaceuticals",
                  business_role: "Pharma",
                  country: "USA",
                  structural_company_id: "LLY",
                  identity_match_status: "matched",
                  lei: null,
                  cik: null,
                  manufacturing_facility_count: 1,
                  headquarters_facility_count: 1,
                  distribution_facility_count: 0,
                  verified_or_disclosed_outgoing_relationships: 0,
                  disclosed_outgoing_relationships: 0,
                  candidate_outgoing_relationships: 0,
                  scenario_only_outgoing_relationships: 0,
                },
              ],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/operational/catalog")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              industry_filter: null,
              product_filter: null,
              component_filter: null,
              include_scenario: true,
              product_count: 2,
              component_count: 3,
              bom_mapping_count: 2,
              formulation_composition_count: 1,
              manufacturing_procurement_bom_count: 1,
              scenario_pathway_count: 1,
              products: [
                {
                  product_id: "prod_nvda_gpu",
                  company_id: "nvda",
                  product_name: "Blackwell B200 GPU",
                  industry: "electronics",
                  product_code: "B200",
                  code_system: "internal",
                  dosage_or_variant: null,
                  unit_of_measure: "gpu_unit",
                  source_id: "src_1",
                  retrieval_date: "2026-01-01",
                  evidence_status: "disclosed",
                },
                {
                  product_id: "prod_lly_mounjaro",
                  company_id: "lly",
                  product_name: "Mounjaro",
                  industry: "pharmaceuticals",
                  product_code: "NDC-1",
                  code_system: "NDC",
                  dosage_or_variant: "5mg",
                  unit_of_measure: "pen",
                  source_id: "src_fda",
                  retrieval_date: "2026-01-01",
                  evidence_status: "verified",
                },
              ],
              components: [
                {
                  component_id: "comp_semi_logic_wafer_euv",
                  component_name: "Leading-Edge Foundry Logic Silicon Wafer (EUV / CoWoS)",
                  component_category: "semiconductor_wafer",
                  industry: "electronics",
                  standard_code: null,
                  technical_specs: "3nm EUV",
                  unit_of_measure: "wafer_300mm",
                  source_id: "src_1",
                  retrieval_date: "2026-01-01",
                  evidence_status: "disclosed",
                },
                {
                  component_id: "comp_auto_inverter",
                  component_name: "Automotive High-Voltage Power Electronics Inverter",
                  component_category: "power_electronics",
                  industry: "automotive",
                  standard_code: null,
                  technical_specs: "800V SiC",
                  unit_of_measure: "inverter_unit",
                  source_id: "src_2",
                  retrieval_date: "2026-01-01",
                  evidence_status: "disclosed",
                },
                {
                  component_id: "comp_api_tirzepatide",
                  component_name: "Tirzepatide",
                  component_category: "Active Pharmaceutical Ingredient",
                  industry: "pharmaceuticals",
                  standard_code: null,
                  technical_specs: null,
                  unit_of_measure: "mg_or_mL_dosage_strength",
                  source_id: "src_fda",
                  retrieval_date: "2026-01-01",
                  evidence_status: "verified",
                },
              ],
              product_component_links: [
                {
                  bom_item_id: "bom_1",
                  product_id: "prod_nvda_gpu",
                  component_id: "comp_semi_logic_wafer_euv",
                  company_id: "nvda",
                  bom_type: "manufacturing_procurement_bom",
                  technical_spec: "EUV",
                  quantity_per_unit: null,
                  quantity_unit: null,
                  measurement_status: "disclosed",
                  source_id: "src_1",
                  retrieval_date: "2026-01-01",
                  evidence_status: "disclosed",
                  is_procurement_contract: true,
                },
                {
                  bom_item_id: "bom_2",
                  product_id: "prod_lly_mounjaro",
                  component_id: "comp_api_tirzepatide",
                  company_id: "lly",
                  bom_type: "formulation_composition",
                  technical_spec: null,
                  quantity_per_unit: null,
                  quantity_unit: null,
                  measurement_status: "verified",
                  source_id: "src_fda",
                  retrieval_date: "2026-01-01",
                  evidence_status: "verified",
                  is_procurement_contract: false,
                },
              ],
              scenario_pathways: [
                {
                  component_id: "comp_food_raw_oilseed_grain",
                  component_name: "Raw Corn & Soybean Oilseed Agricultural Input",
                  industry: "food_agriculture",
                  unit: "bushel",
                  period: "2026",
                  supplier_ids: ["bg"],
                  buyer_ids: ["adm"],
                  relationship_ids: ["scen_rel_bg_adm_grain"],
                  capability_ids: ["scen_cap_bg_grain"],
                  inventory_ids: ["scen_inv_adm_grain"],
                  requirement_ids: ["scen_req_adm_grain"],
                  provenance_label: "SCENARIO_ONLY",
                },
              ],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/operational/scenarios/validate")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              validation_status: "valid",
              is_valid: true,
              valid_pathway_count: 1,
              invalid_pathway_count: 0,
              pathway_count: 1,
              error_count: 0,
              warning_count: 0,
              component_mismatch_count: 0,
              unit_mismatch_count: 0,
              period_mismatch_count: 0,
              missing_record_count: 0,
              component_mismatches: [],
              unit_mismatches: [],
              period_mismatches: [],
              missing_relationship_or_capability_records: [],
              errors: [],
              warnings: [],
              pathways: [
                {
                  component_id: "comp_auto_inverter",
                  component_name: "Automotive High-Voltage Power Electronics Inverter",
                  industry: "automotive",
                  unit: "inverter_unit",
                  period: "2026",
                  supplier_ids: ["bwa"],
                  buyer_ids: ["gm"],
                  relationship_ids: ["rel_disc_bwa_gm"],
                  capability_ids: ["scen_cap_bwa_inverter"],
                  inventory_ids: ["scen_inv_gm_inverter"],
                  requirement_ids: ["scen_req_gm_inverter"],
                  provenance_label: "SCENARIO_ONLY",
                },
              ],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/combined/exposure")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              total_count: 1,
              limit: 250,
              offset: 0,
              include_scenario: true,
              items: [
                {
                  canonical_entity_id: "nvda",
                  display_name: "NVIDIA CORP",
                  entity_mapping: {
                    canonical_entity_id: "nvda",
                    display_name: "NVIDIA CORP",
                    structural_company_id: "NVDA",
                    operational_company_id: "nvda",
                    structural_name: "NVIDIA",
                    operational_name: "NVIDIA CORP",
                    structural_sector: "Semiconductors",
                    operational_industry: "electronics",
                    country: "USA",
                    mapping_status: "matched",
                    mapping_confidence: "high",
                    mapping_method: "verified",
                    evidence: "SEC",
                    ambiguity_reason: null,
                    candidate_structural_ids: ["NVDA"],
                    candidate_operational_ids: ["nvda"],
                    source_provenance: ["src_sec"],
                  },
                  structural_exposure: null,
                  operational_exposure: {
                    company_id: "nvda",
                    official_name: "NVIDIA CORP",
                    industry: "electronics",
                    business_role: "GPU",
                    country: "USA",
                    product_count: 1,
                    component_dependency_ids: ["comp_semi_logic_wafer_euv"],
                    procurement_bom_count: 1,
                    formulation_bom_count: 0,
                    disclosed_or_verified_relationships_count: 1,
                    candidate_relationships_count: 1,
                    upstream_dependencies_count: 1,
                    downstream_dependencies_count: 1,
                    relationship_evidence_tier: "mixed",
                    disclosed_capabilities_count: 0,
                    manufacturing_facility_count: 0,
                    headquarters_facility_count: 1,
                    distribution_facility_count: 0,
                    has_manufacturing_evidence: false,
                    physical_inventory_availability: "financial_disclosure_only_excluded",
                    financial_usd_inventory_records_excluded: 1,
                    supplier_capacity_availability: "not_disclosed",
                    buyer_demand_availability: "not_disclosed",
                    has_real_operational_exposure: true,
                    dependencies: [
                      {
                        relationship_id: "rel_disc_tsm_nvda",
                        direction: "upstream_supplier",
                        counterparty_id: "tsm",
                        counterparty_name: "TAIWAN SEMICONDUCTOR MANUFACTURING CO LTD",
                        component_id: "comp_semi_logic_wafer_euv",
                        component_name: "Leading-Edge Foundry Logic Silicon Wafer (EUV / CoWoS)",
                        product_id: "prod_nvda_gpu",
                        relationship_type: "foundry_manufacturing",
                        evidence_status: "disclosed",
                        evidence_url: "https://www.sec.gov/nvda-10k.htm",
                        evidence_date: "2026-02-25",
                        source_id: "src_sec",
                        provenance_note: "NVDA SEC 10-K foundry disclosure",
                      },
                      {
                        relationship_id: "rel_sec_nvda_dell",
                        direction: "downstream_customer",
                        counterparty_id: "dell",
                        counterparty_name: "Dell Technologies Inc.",
                        component_id: null,
                        component_name: null,
                        product_id: null,
                        relationship_type: "structural_candidate",
                        evidence_status: "candidate",
                        evidence_url: null,
                        evidence_date: null,
                        source_id: "src_structural",
                        provenance_note: "Structural candidate link (unverified)",
                      },
                    ],
                    alternative_summaries: [],
                    scenario_outcomes: null,
                    source_records: [],
                  },
                  comparison_classification: "structural_and_operational_exposure",
                  classification_rationale: "Both active",
                  question_flags: {
                    is_structurally_central_with_disclosed_deps: true,
                    is_high_structural_insufficient_operational: false,
                    has_operational_deps_low_structural_centrality: false,
                    is_structural_chokepoint_with_scenario_shortage: false,
                    has_insufficient_operational_impact_data: true,
                    has_limited_qualified_alternatives: true,
                  },
                  risk_signals: [],
                  limitations: [],
                  traceability: {
                    mapping_status: "matched",
                    structural_source_records: [],
                    operational_source_records: [],
                    evidence_statuses_observed: ["disclosed", "candidate"],
                    measurement_statuses_observed: ["unknown"],
                    scenario_provenance_notes: [],
                  },
                },
              ],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/combined/components")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              total_count: 3,
              limit: 250,
              offset: 0,
              include_scenario: true,
              items: [
                {
                  component_id: "comp_semi_logic_wafer_euv",
                  component_name: "Leading-Edge Foundry Logic Silicon Wafer (EUV / CoWoS)",
                  component_category: "semiconductor_wafer",
                  industry: "electronics",
                  unit_of_measure: "wafer_300mm",
                  evidence_status: "disclosed",
                  is_formulation_ingredient_only: false,
                  procurement_bom_count: 1,
                  formulation_bom_count: 0,
                  disclosed_or_verified_relationships_count: 2,
                  candidate_relationships_count: 1,
                  scenario_only_relationships_count: 0,
                  suppliers: [
                    {
                      canonical_entity_id: "tsm",
                      operational_company_id: "tsm",
                      official_name: "TAIWAN SEMICONDUCTOR MANUFACTURING CO LTD",
                      structural_company_id: null,
                      mapping_status: "unmatched",
                      structural_criticality_score: null,
                      criticality_category: null,
                      structural_vulnerability_score: null,
                      vulnerability_category: null,
                      evidence_status: "disclosed",
                    },
                  ],
                  buyers: [
                    {
                      canonical_entity_id: "nvda",
                      operational_company_id: "nvda",
                      official_name: "NVIDIA CORP",
                      structural_company_id: "NVDA",
                      mapping_status: "matched",
                      structural_criticality_score: 70,
                      criticality_category: "High",
                      structural_vulnerability_score: 40,
                      vulnerability_category: "Moderate",
                      evidence_status: "disclosed",
                    },
                  ],
                  capable_manufacturers_count: 2,
                  eligible_qualified_alternatives_count: 0,
                  conditionally_eligible_alternatives_count: 1,
                  ineligible_or_unknown_alternatives_count: 1,
                  has_limited_qualified_alternatives: true,
                  alternative_scarcity_reason: "Zero qualified direct wafer alternatives disclosed.",
                  scenario_shortage_observed: true,
                  scenario_max_unmet_demand: 75000,
                  scenario_provenance_note: "SCENARIO_ONLY",
                },
                {
                  component_id: "comp_api_tirzepatide",
                  component_name: "Tirzepatide",
                  component_category: "Active Pharmaceutical Ingredient",
                  industry: "pharmaceuticals",
                  unit_of_measure: "mg_or_mL_dosage_strength",
                  evidence_status: "verified",
                  is_formulation_ingredient_only: true,
                  procurement_bom_count: 0,
                  formulation_bom_count: 1,
                  disclosed_or_verified_relationships_count: 0,
                  candidate_relationships_count: 0,
                  scenario_only_relationships_count: 0,
                  suppliers: [],
                  buyers: [],
                  capable_manufacturers_count: 0,
                  eligible_qualified_alternatives_count: 0,
                  conditionally_eligible_alternatives_count: 0,
                  ineligible_or_unknown_alternatives_count: 0,
                  has_limited_qualified_alternatives: false,
                  alternative_scarcity_reason:
                    "Formulation ingredient without commercial procurement disclosures.",
                  scenario_shortage_observed: null,
                  scenario_max_unmet_demand: null,
                  scenario_provenance_note: null,
                },
              ],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/combined/data-quality")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              total_structural_nodes: 250,
              total_operational_companies: 30,
              total_reconciled_entities: 265,
              mapping_status_counts: { matched: 15, unmatched: 250, ambiguous: 0, requires_review: 0 },
              ambiguous_entity_ids: [],
              requires_review_entity_ids: [],
              structural_nodes_with_missing_metrics: [],
              operational_inventory_availability_counts: {
                financial_disclosure_only_excluded: 29,
                unknown: 1,
              },
              operational_capacity_availability_counts: { not_disclosed: 23, unknown: 7 },
              operational_demand_availability_counts: { not_disclosed: 30 },
              financial_usd_inventory_records_excluded: 29,
              candidate_only_entities_count: 11,
              scenario_consistency_status: "valid",
              valid_scenario_pathways: 5,
              invalid_scenario_pathways: 0,
              limitations: [
                "235 of 250 structural companies lie outside the 30-company Phase O1-O5 operational pilot.",
              ],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.endsWith("/api/v1/operational/simulate")) {
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              phase: "O3",
              mode: body.mode ?? "scenario_stress_test",
              period: "2026",
              scenario_consistency_valid: true,
              disruption_target: {
                industry: "automotive",
                disrupted_supplier_id: "bwa",
                disrupted_supplier_name: "BORGWARNER INC",
                disrupted_facility_id: null,
                disrupted_facility_role: null,
                disrupted_facility_manufacturing_capable: null,
                component_id: "comp_auto_inverter",
                component_name: "Automotive High-Voltage Power Electronics Inverter",
                unit: "inverter_unit",
                product_id: null,
                product_name: null,
                required_spec_keywords: [],
                resolution_notes: [],
              },
              disrupted_supplier_baseline: {
                real_disclosed_capacity: null,
                real_capacity_status: "unavailable_in_real_data",
                scenario_assumed_capacity: 450000,
                scenario_assumed_lead_time_days: 42,
                unit: "inverter_unit",
                period: "2026",
              },
              totals_actual_evidence: {
                affected_buyer_count: 2,
                disclosed_or_verified_relationships: 2,
                candidate_relationships_unverified: 0,
                formulation_composition_references: 0,
                excluded_financial_balance_sheet_records: 2,
                verified_physical_inventory_quantity: null,
                verified_supplier_capacity_available: false,
                physical_shortage_calculable_from_real_data_only: false,
              },
              totals_scenario_stress_test: {
                scenario_data_available_for_target: true,
                total_affected_buyers_including_scenario: 2,
                scenario_relationships_used: 0,
                buyers_with_scenario_demand: 2,
                buyers_with_unknown_demand: 0,
                total_scenario_demand: 300000,
                total_scenario_inventory_applied: 32500,
                total_alternative_capacity_allocated: 0,
                total_residual_unmet_demand: 267500,
                unit: "inverter_unit",
                period: "2026",
                provenance_label: "SCENARIO_STRESS_TEST_HYPOTHETICAL_ASSUMPTIONS",
              },
              affected_buyers: [],
              formulation_dependencies: [],
              alternative_suppliers_assessed: [],
              scientific_constraints_enforced: ["Financial USD inventory excluded."],
            })
          ),
          { status: 200 }
        )
      );
    }

    return Promise.resolve(new Response(JSON.stringify(envelope({})), { status: 200 }));
  });
}

async function openImpactDashboard() {
  window.location.hash = "#/operational/impact";
  render(<App />);
  await screen.findByRole("heading", {
    name: /Operational Impact & Dependency Coverage Dashboard/i,
  });
}

describe("Phase O7.3B — Operational Impact Dashboard", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("1, 3, 4 & 7. Loads overview, separates candidate vs disclosed links, and keeps unknown physical data unknown", async () => {
    vi.stubGlobal("fetch", buildImpactMockFetch());
    await openImpactDashboard();

    expect(screen.getByText("30 / 30")).toBeInTheDocument();
    expect(screen.getByText("46 / 46")).toBeInTheDocument();
    expect(screen.getByText(/Real Evidence Default \(Scenario Excluded\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Candidate Relationship Notice/i)).toBeInTheDocument();
    expect(screen.getByText(/NVDA SEC 10-K foundry disclosure/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Unknown \/ Unavailable/i).length).toBeGreaterThanOrEqual(3);
  });

  it("2. Filters dependencies and components cleanly by industry and resets filters", async () => {
    vi.stubGlobal("fetch", buildImpactMockFetch());
    await openImpactDashboard();

    const indSelect = screen.getByLabelText(/Industry Filter/i) as HTMLSelectElement;
    fireEvent.change(indSelect, { target: { value: "pharmaceuticals" } });

    expect(screen.getByText(/Supplier Dependency Overview \(0 relationships\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Product & Component Exposure \(1 components\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Reset filters/i }));
    expect(screen.getByText(/Supplier Dependency Overview \(2 relationships\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Product & Component Exposure \(2 components\)/i)).toBeInTheDocument();
  });

  it("5 & 6. Displays Product & Component exposure with explicit Formulation BOM warning", async () => {
    vi.stubGlobal("fetch", buildImpactMockFetch());
    await openImpactDashboard();

    expect(screen.getByText(/Formulation Composition vs\. Procurement BOM Boundary/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Leading-Edge Foundry Logic Silicon Wafer/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Tirzepatide/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Limited Alternatives/i)).toBeInTheDocument();
    expect(screen.getByText(/Formulation BOM \(1\)/i)).toBeInTheDocument();
  });

  it("8 & 9. Shows session empty state first, then displays shared session simulation after O7.3A run", async () => {
    vi.stubGlobal("fetch", buildImpactMockFetch());
    await openImpactDashboard();

    expect(screen.getByText(/No simulation executed in this browser session/i)).toBeInTheDocument();

    // Navigate via button to Simulation Workbench, run scenario stress test, then navigate back to Impact
    fireEvent.click(screen.getByRole("button", { name: /Launch Operational Simulation Workbench/i }));
    await screen.findByRole("heading", {
      name: /Product-Aware Operational Disruption Simulation Workbench/i,
    });

    fireEvent.click(screen.getByDisplayValue("scenario_stress_test"));
    fireEvent.click(screen.getByRole("button", { name: /BWA → Automotive High-Voltage/i }));
    fireEvent.click(screen.getByRole("button", { name: /Run Scenario Stress Test/i }));
    await screen.findByText(/MODE: SCENARIO STRESS TEST/i);

    fireEvent.click(screen.getAllByRole("button", { name: /Operational Intelligence/i })[0]);
    fireEvent.click(screen.getByRole("button", { name: /^Open Operational Impact Dashboard$/i }));
    await screen.findByText(/Session Simulation Fulfillment Breakdown/i);
    expect(screen.getAllByText(/300,000 inverter_unit/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/267,500 inverter_unit/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Accounting Balanced/i)).toBeInTheDocument();
  });

  it("10. Navigates cleanly to existing workbenches via drill-down buttons", async () => {
    vi.stubGlobal("fetch", buildImpactMockFetch());
    await openImpactDashboard();

    fireEvent.click(screen.getByRole("button", { name: /Explore in Relationship Explorer/i }));
    expect(window.location.hash).toBe("#/operational/relationships");
    await screen.findByText(/Include scenario-only/i);
  });

  it("11. Handles API errors cleanly via ErrorState", async () => {
    vi.stubGlobal("fetch", buildImpactMockFetch({ failOverview: true }));
    window.location.hash = "#/operational/impact";
    render(<App />);

    await screen.findByText(/Operational Impact Dashboard unavailable/i);
  });

  it("12. Keeps scenario-only records separated unless explicitly toggled on", async () => {
    vi.stubGlobal("fetch", buildImpactMockFetch());
    await openImpactDashboard();

    expect(screen.queryByText(/Scenario Overlay Active/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/scen_rel_bg_adm_grain/i)).not.toBeInTheDocument();

    const scenarioCheckbox = screen.getByLabelText(
      /Include segregated scenario-only pathways/i
    ) as HTMLInputElement;
    fireEvent.click(scenarioCheckbox);

    expect(screen.getByText(/Scenario Overlay Active/i)).toBeInTheDocument();
    expect(screen.getByText(/SCENARIO_ONLY Unmet: 75,000 wafer_300mm/i)).toBeInTheDocument();
  });
});
