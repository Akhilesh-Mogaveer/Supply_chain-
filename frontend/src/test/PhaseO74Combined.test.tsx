import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import type { CombinedCompanyComparison } from "../types/combined";

function envelope<T>(data: T, meta: Record<string, unknown> = {}) {
  return { success: true, message: "ok", data, meta };
}

const NVDA_FIXTURE: CombinedCompanyComparison = {
  canonical_entity_id: "nvda",
  display_name: "Nvidia",
  entity_mapping: {
    canonical_entity_id: "nvda",
    display_name: "Nvidia",
    structural_company_id: "nvda",
    operational_company_id: "nvda",
    structural_name: "Nvidia",
    operational_name: "NVIDIA CORP",
    structural_sector: "ai",
    operational_industry: "electronics",
    country: "USA",
    mapping_status: "matched",
    mapping_confidence: "high",
    mapping_method: "verified_curated_link",
    evidence: "GLEIF LEI 549300S4KLFTLO7GSQ80; SEC CIK 0001045810",
    ambiguity_reason: null,
    candidate_structural_ids: ["nvda"],
    candidate_operational_ids: ["nvda"],
    source_provenance: ["src_gleif_api"],
  },
  structural_exposure: {
    company_id: "nvda",
    company_name: "Nvidia",
    sector: "ai",
    country: "USA",
    segment: "Chips & accelerators",
    in_degree: 6,
    out_degree: 15,
    total_degree: 21,
    betweenness_centrality: 0.0047,
    downstream_reachable_count: 59,
    downstream_reachability_pct: 23.6,
    upstream_exposure_count: 11,
    unbuffered_exposure_count: 0,
    structural_criticality_score: 78.87,
    criticality_rank: 1,
    criticality_category: "Critical",
    structural_vulnerability_score: 23.73,
    vulnerability_rank: 78,
    vulnerability_category: "Moderate",
    component_id: "WCC-1",
    component_size: 184,
    structural_role: "Critical Intermediary Chokepoint",
    disruption_impact_summary: {
      direct_customers_count: 15,
      indirect_companies_count: 44,
      downstream_reachable_count: 59,
      downstream_reachability_pct: 23.6,
      max_cascade_depth: 4,
      companies_with_unaffected_suppliers: 26,
      companies_without_unaffected_suppliers: 33,
      structural_resilience_percentage: 44.07,
    },
    has_structural_exposure: true,
    metrics_available: true,
    missing_metrics: [],
    source_records: [
      {
        dataset: "results/risk_intelligence/supplier_criticality_ranking.csv",
        record_id: "nvda",
        graph_snapshot: "master_graph (250 nodes, 445 edges)",
        metric_source: "supplier_criticality",
      },
    ],
  },
  operational_exposure: {
    company_id: "nvda",
    official_name: "NVIDIA CORP",
    industry: "electronics",
    business_role: "Fabless GPU Designer",
    country: "USA",
    product_count: 1,
    component_dependency_ids: ["comp_semi_logic_wafer_euv"],
    procurement_bom_count: 2,
    formulation_bom_count: 0,
    disclosed_or_verified_relationships_count: 2,
    candidate_relationships_count: 1,
    upstream_dependencies_count: 2,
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
        source_id: "src_sec_edgar",
        provenance_note: "NVDA Form 10-K disclosure",
      },
    ],
    alternative_summaries: [
      {
        component_id: "comp_semi_logic_wafer_euv",
        component_name: "Leading-Edge Foundry Logic Silicon Wafer (EUV / CoWoS)",
        as_buyer_id: "nvda",
        disrupted_supplier_id: "tsm",
        eligible_qualified_count: 0,
        conditionally_eligible_count: 1,
        ineligible_or_unknown_count: 1,
        has_known_capacity_alternative: false,
        limited_qualified_alternatives: true,
      },
    ],
    scenario_outcomes: {
      provenance_label: "SCENARIO_ONLY",
      scenario_only_relationships_count: 0,
      scenarios_evaluated: 1,
      has_scenario_shortage: true,
      max_scenario_unmet_demand: 75000,
      details: [
        {
          provenance_label: "SCENARIO_ONLY",
          role_in_scenario: "affected_buyer",
          disrupted_supplier_id: "tsm",
          buyer_company_id: "nvda",
          component_id: "comp_semi_logic_wafer_euv",
          period: "2026",
          demand_quantity: 90000,
          applied_inventory_quantity: 15000,
          alternative_allocated_quantity: 0,
          residual_unmet_demand: 75000,
          unmet_demand_pct: 83.33,
          unit: "wafer_300mm",
          shortage_status: "scenario_shortage",
          has_shortage: true,
        },
      ],
    },
    source_records: [
      {
        table: "supply_relationships.csv",
        record_id: "rel_disc_tsm_nvda",
        evidence_status: "disclosed",
        source_id: "src_sec_edgar",
        measurement_status: null,
        provenance_note: "SEC EDGAR NVDA 10-K",
      },
    ],
  },
  comparison_classification: "structural_and_operational_exposure",
  classification_rationale:
    "Entity is present in structural topology AND has operational supply dependencies.",
  question_flags: {
    is_structurally_central_with_disclosed_deps: true,
    is_high_structural_insufficient_operational: false,
    has_operational_deps_low_structural_centrality: false,
    is_structural_chokepoint_with_scenario_shortage: true,
    has_insufficient_operational_impact_data: true,
    has_limited_qualified_alternatives: true,
  },
  risk_signals: ["Critical intermediary chokepoint with zero qualified EUV alternatives."],
  limitations: ["Physical inventory USD disclosure excluded from unit calculations."],
  traceability: {
    mapping_status: "matched",
    structural_source_records: [
      {
        dataset: "results/risk_intelligence/supplier_criticality_ranking.csv",
        record_id: "nvda",
        graph_snapshot: "master_graph",
        metric_source: "supplier_criticality",
      },
    ],
    operational_source_records: [
      {
        table: "supply_relationships.csv",
        record_id: "rel_disc_tsm_nvda",
        evidence_status: "disclosed",
        source_id: "src_sec_edgar",
        measurement_status: null,
        provenance_note: "SEC EDGAR NVDA 10-K",
      },
    ],
    evidence_statuses_observed: ["disclosed", "verified"],
    measurement_statuses_observed: ["unknown"],
    scenario_provenance_notes: ["SCENARIO_ONLY stress outcomes isolated."],
  },
};

const TSM_FIXTURE: CombinedCompanyComparison = {
  ...NVDA_FIXTURE,
  canonical_entity_id: "tsm",
  display_name: "TAIWAN SEMICONDUCTOR MANUFACTURING CO LTD",
  entity_mapping: {
    canonical_entity_id: "tsm",
    display_name: "TAIWAN SEMICONDUCTOR MANUFACTURING CO LTD",
    structural_company_id: null,
    operational_company_id: "tsm",
    structural_name: null,
    operational_name: "TSMC",
    structural_sector: null,
    operational_industry: "electronics",
    country: "Taiwan",
    mapping_status: "unmatched",
    mapping_confidence: "none",
    mapping_method: "operational_only",
    evidence: "New operational foundry supplier not present in 250-company graph",
    ambiguity_reason: null,
    candidate_structural_ids: [],
    candidate_operational_ids: ["tsm"],
    source_provenance: ["companies_master.csv"],
  },
  structural_exposure: null,
  comparison_classification: "operational_exposure_only",
  classification_rationale: "Active operational foundry outside the 250-node structural graph.",
  limitations: ["Entity sits outside 250-company structural topology."],
};

function buildCombinedMockFetch(options?: { failCompare?: boolean; failCompany404?: boolean }) {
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

    if (url.includes("/api/v1/combined/overview")) {
      const includeScenario = url.includes("include_scenario=true");
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              phase: "O6",
              structural_network_nodes: 250,
              structural_network_edges: 445,
              operational_pilot_companies: 30,
              total_reconciled_entities: 265,
              mapping_status_counts: { matched: 15, unmatched: 250, ambiguous: 0, requires_review: 0 },
              comparison_classification_counts: {
                structural_and_operational_exposure: 10,
                structural_exposure_only: 0,
                operational_exposure_only: 15,
                insufficient_operational_evidence: 229,
                insufficient_structural_evidence: 5,
                no_detected_exposure_in_available_data: 6,
              },
              industry_counts: { electronics: 8, automotive: 8, pharmaceuticals: 7, food_agriculture: 7 },
              components_total: 46,
              components_with_limited_qualified_alternatives: 7,
              scenario_consistency_valid: true,
              question_highlights: [
                {
                  question_id: "Q1",
                  question: "Structurally central nodes with disclosed operational dependencies?",
                  count: 2,
                  sample_entity_ids: ["nvda", "mu"],
                  notes: "Verified cross-engine nodes.",
                },
                {
                  question_id: "Q5",
                  question: "Structural chokepoints showing SCENARIO_ONLY unmet demand?",
                  count: includeScenario ? 1 : 0,
                  sample_entity_ids: includeScenario ? ["nvda"] : [],
                  notes: "Scenario only.",
                },
              ],
              scientific_disclaimer: "Combined engine preserves independent evidence tiers.",
              assumptions_and_limitations: [
                "235 of 250 structural nodes sit outside the 30-company pilot.",
              ],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/combined/company/")) {
      const includeScen = url.includes("include_scenario=true");
      if (options?.failCompany404 || url.includes("/combined/company/unknown_999")) {
        return Promise.resolve(
          new Response(JSON.stringify({ detail: "Company 'unknown_999' not found." }), { status: 404 })
        );
      }
      const target = url.includes("/combined/company/tsm") ? TSM_FIXTURE : NVDA_FIXTURE;
      const sanitized: CombinedCompanyComparison = {
        ...target,
        operational_exposure: target.operational_exposure
          ? {
              ...target.operational_exposure,
              scenario_outcomes: includeScen ? target.operational_exposure.scenario_outcomes : null,
            }
          : null,
      };
      return Promise.resolve(new Response(JSON.stringify(envelope(sanitized)), { status: 200 }));
    }

    if (url.includes("/api/v1/combined/exposure")) {
      const includeScen = url.includes("include_scenario=true");
      const items = [NVDA_FIXTURE, TSM_FIXTURE].map((item) => ({
        ...item,
        operational_exposure: item.operational_exposure
          ? {
              ...item.operational_exposure,
              scenario_outcomes: includeScen ? item.operational_exposure.scenario_outcomes : null,
            }
          : null,
      }));
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              total_count: items.length,
              limit: 50,
              offset: 0,
              include_scenario: includeScen,
              items,
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/combined/components")) {
      const includeScen = url.includes("include_scenario=true");
      const limOnly = url.includes("limited_alternatives_only=true");
      const wafer = {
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
        candidate_relationships_count: 0,
        scenario_only_relationships_count: 0,
        suppliers: [
          {
            canonical_entity_id: "tsm",
            operational_company_id: "tsm",
            official_name: "TSMC",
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
            structural_company_id: "nvda",
            mapping_status: "matched",
            structural_criticality_score: 78.87,
            criticality_category: "Critical",
            structural_vulnerability_score: 23.73,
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
        scenario_shortage_observed: includeScen ? true : null,
        scenario_max_unmet_demand: includeScen ? 75000 : null,
        scenario_provenance_note: includeScen ? "SCENARIO_ONLY" : null,
      };
      const apiItem = {
        component_id: "comp_api_tirzepatide",
        component_name: "Tirzepatide",
        component_category: "Active Pharmaceutical Ingredient",
        industry: "pharmaceuticals",
        unit_of_measure: "mg",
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
        alternative_scarcity_reason: "Formulation ingredient without commercial procurement disclosure.",
        scenario_shortage_observed: null,
        scenario_max_unmet_demand: null,
        scenario_provenance_note: null,
      };
      const all = limOnly ? [wafer] : [wafer, apiItem];
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              total_count: all.length,
              limit: 200,
              offset: 0,
              include_scenario: includeScen,
              items: all,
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
                "235 of 250 structural companies lie outside the 30-company Phase O1-O5 pilot.",
              ],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.endsWith("/api/v1/combined/compare")) {
      if (options?.failCompare) {
        return Promise.resolve(
          new Response(JSON.stringify({ detail: "Invalid company ID in comparison request" }), { status: 400 })
        );
      }
      const body = init?.body ? (JSON.parse(String(init.body)) as { include_scenario?: boolean }) : {};
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              compared_entities: [NVDA_FIXTURE, TSM_FIXTURE],
              classification_breakdown: {
                structural_and_operational_exposure: 1,
                operational_exposure_only: 1,
              },
              mapping_status_breakdown: { matched: 1, unmatched: 1 },
              shared_operational_components: ["comp_semi_logic_wafer_euv"],
              direct_structural_edges_between_selected: [],
              direct_operational_relationships_between_selected: [
                {
                  supplier_id: "tsm",
                  customer_id: "nvda",
                  component_id: "comp_semi_logic_wafer_euv",
                  evidence_status: "disclosed",
                },
              ],
              include_scenario: Boolean(body.include_scenario),
              comparison_notes: ["Structural and operational dimensions preserved independently."],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/companies")) {
      return Promise.resolve(new Response(JSON.stringify(envelope([])), { status: 200 }));
    }

    return Promise.resolve(new Response(JSON.stringify(envelope({})), { status: 200 }));
  });
}

describe("Phase O7.4 — Combined Intelligence Frontend Modules", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("1 & 4. Combined Overview renders compact executive reconciliation summary without Q1-Q6, boundary panels, or bottom workspace links", async () => {
    vi.stubGlobal("fetch", buildCombinedMockFetch());
    window.location.hash = "#/combined/overview";
    render(<App />);

    await screen.findByText(/Structural vs\. Operational Exposure Classifications/i);
    expect(screen.getByText("Classification Count Distribution")).toBeInTheDocument();
    expect(screen.queryByText(/Six Cross-Engine Analytical Highlights/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Data Sufficiency & Scientific Boundaries/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Combined Analysis Workspaces/i)).not.toBeInTheDocument();
  });

  it("2. Structural vs Operational Exposure Explorer uses 10-per-page pagination, filters, inspects, and queues into Compare", async () => {
    const fetchMock = buildCombinedMockFetch();
    vi.stubGlobal("fetch", fetchMock);
    window.location.hash = "#/combined/exposure";
    render(<App />);

    await screen.findByRole("heading", { name: /Reconciled Entities \(2\)/i });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("limit=10"),
      expect.anything()
    );
    expect(screen.getByText(/Showing 1–2 of 2 entities/i)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /^Inspect$/i })[0]);
    await screen.findByRole("region", { name: /Combined Company Inspector: Nvidia/i });

    const compareBtns = screen.getAllByRole("button", { name: /^Compare$/i });
    fireEvent.click(compareBtns[0]);
    fireEvent.click(screen.getByRole("button", { name: /Compare 1 Queued/i }));

    expect(window.location.hash).toBe("#/combined/compare");
    await screen.findByRole("heading", { name: /Multi-Company Comparison Builder/i });
  });

  it("3. Multi-Company Comparison Builder runs POST /compare, shows links, and handles validation/API errors", async () => {
    vi.stubGlobal("fetch", buildCombinedMockFetch());
    window.location.hash = "#/combined/compare";
    render(<App />);

    await screen.findByRole("heading", { name: /Multi-Company Comparison Builder/i });
    await screen.findByText(/comp_semi_logic_wafer_euv/i);
    expect(screen.getByText(/tsm → nvda/i)).toBeInTheDocument();

    // Remove all chips and verify empty state + disabled button guard
    fireEvent.click(screen.getByRole("button", { name: /Remove nvda from comparison/i }));
    fireEvent.click(screen.getByRole("button", { name: /Remove tsm from comparison/i }));
    fireEvent.click(screen.getByRole("button", { name: /Remove mu from comparison/i }));
    expect(screen.getByText(/No companies selected\. Pick at least one company above\./i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Compare Selected Companies/i })).toBeDisabled();

    // Re-run via preset
    fireEvent.click(screen.getByRole("button", { name: /NVIDIA · TSMC · Micron/i }));
    await screen.findByRole("heading", { name: /Side-by-Side Structural & Operational Comparison \(2\)/i });

    // Trigger error path cleanly
    vi.stubGlobal("fetch", buildCombinedMockFetch({ failCompare: true }));
    fireEvent.click(screen.getByRole("button", { name: /Compare Selected Companies/i }));
    await screen.findByText(/Company comparison failed/i);
  });

  it("4b. Company Detail Inspector shows unmatched 'Not in Structural Graph' cleanly and handles 404", async () => {
    vi.stubGlobal("fetch", buildCombinedMockFetch());
    window.location.hash = "#/combined/exposure";
    render(<App />);

    await screen.findByRole("heading", { name: /Reconciled Entities \(2\)/i });
    // Inspect TSMC (unmatched operational-only firm)
    const inspectBtns = screen.getAllByRole("button", { name: /^Inspect$/i });
    fireEvent.click(inspectBtns[1]);

    await screen.findByText(/This company is part of the operational pilot and is not represented in the 250-company structural topology graph/i);

    // Quick lookup an unknown company ID -> 404 ErrorState
    fireEvent.change(screen.getByLabelText(/Inspect company ID/i), { target: { value: "unknown_999" } });
    fireEvent.click(screen.getByRole("button", { name: /Load ID/i }));
    await screen.findByText(/Combined company lookup failed/i);
  });

  it("5. Component Alternative Scarcity Explorer defaults to Electronics without All option, distinguishes Formulation vs Procurement, and opens linked company", async () => {
    vi.stubGlobal("fetch", buildCombinedMockFetch());
    window.location.hash = "#/combined/components";
    render(<App />);

    await screen.findByRole("heading", {
      level: 2,
      name: /Component Alternative Scarcity & Structural Exposure/i,
    });
    const industrySelect = screen.getByLabelText(/Industry Filter/i) as HTMLSelectElement;
    expect(industrySelect.value).toBe("electronics");
    expect(within(industrySelect).queryByRole("option", { name: /All/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Formulation Ingredient Distinction/i)).toBeInTheDocument();
    expect(screen.getByText(/Formulation \(1\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Zero qualified direct wafer alternatives disclosed/i).length).toBeGreaterThanOrEqual(1);

    // Open NVIDIA profile from component buyers table
    const profileBtns = screen.getAllByRole("button", { name: /Profile/i });
    fireEvent.click(profileBtns[profileBtns.length - 1]);
    await screen.findByRole("region", { name: /Combined Company Inspector: Nvidia/i });
  });

  it("6. Entity Mapping Explorer keeps lightweight matching table, drops duplicated KPIs/charts, and preserves evidence inspection", async () => {
    vi.stubGlobal("fetch", buildCombinedMockFetch());
    window.location.hash = "#/combined/mapping";
    render(<App />);

    await screen.findByRole("heading", { name: /Reconciled Entities \(2\)/i });
    expect(screen.getByText(/^Nvidia$/i)).toBeInTheDocument();
    expect(screen.getByText(/Showing 1–2 of 2 entities/i)).toBeInTheDocument();
    expect(screen.queryByText(/Excluded USD Balances/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Operational Evidence & Measurement Gaps/i)).not.toBeInTheDocument();

    // Evidence inspection action opens Combined Company Inspector with full traceability details
    fireEvent.click(screen.getAllByRole("button", { name: /^Inspect$/i })[0]);
    await screen.findByRole("region", { name: /Combined Company Inspector: Nvidia/i });
    expect(screen.getByText(/Evidence Traceability Summary/i)).toBeInTheDocument();
  });
});
