import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConsolePageHeader } from "../components/navigation/ConsolePageHeader";
import { OverviewView } from "../components/views/OverviewView";

function envelope<T>(data: T) {
  return { success: true, message: "ok", data, meta: {} };
}

function makeFullMockFetch() {
  return vi.fn((urlInput: RequestInfo | URL) => {
    const url = String(urlInput);

    if (url.endsWith("/api/v1/health")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              status: "healthy",
              app_name: "SCCS",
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
              network_density: 0.00715,
              average_in_degree: 1.78,
              average_out_degree: 1.78,
              is_dag: true,
              number_of_weakly_connected_components: 16,
              number_of_strongly_connected_components: 250,
              size_of_largest_weakly_connected_component: 184,
              number_of_isolated_companies: 11,
              number_of_source_nodes: 104,
              number_of_sink_nodes: 89,
              weakly_connected_component_size_distribution: { "184": 1 },
              top_10_betweenness_centrality: [
                { company_id: "amzn", company_name: "Amazon", betweenness_centrality: 0.012413 },
                { company_id: "msft", company_name: "Microsoft", betweenness_centrality: 0.007149 },
                { company_id: "nvda", company_name: "Nvidia", betweenness_centrality: 0.004745 },
              ],
              top_10_out_degree: [],
              top_10_in_degree: [],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/companies")) {
      const roles = [
        "Dual Hub & Intermediary",
        "Critical Intermediary Chokepoint",
        "Major Upstream Source Hub",
        "Major Downstream Sink Hub",
        "Major Supplier / Distributor",
        "Major Consumer / Integrator",
        "Upstream Vendor",
        "Downstream Customer",
        "Balanced Node",
        "Isolated Firm",
      ];
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope(
              roles.map((role, idx) => ({
                company_id: `co_${idx}`,
                company_name: `Company ${idx}`,
                country: "USA",
                sector: "ai",
                segment: "Tech",
                in_degree: 1,
                out_degree: 1,
                total_degree: 2,
                betweenness_centrality: 0.001,
                structural_role: role,
                supplier_criticality_score: 10,
                criticality_category: "Low",
                structural_vulnerability_score: 10,
                vulnerability_category: "Low",
              }))
            )
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/network/graph")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              nodes: [
                {
                  company_id: "nvda",
                  company_name: "Nvidia",
                  country: "USA",
                  sector: "ai",
                  segment: "Semiconductors",
                  in_degree: 3,
                  out_degree: 15,
                  total_degree: 18,
                  betweenness_centrality: 0.012,
                  criticality_score: 74.2,
                  criticality_category: "Critical",
                  vulnerability_score: 38.0,
                  vulnerability_category: "Moderate",
                },
                {
                  company_id: "tsm",
                  company_name: "TSMC",
                  country: "Taiwan",
                  sector: "semis",
                  segment: "Foundry",
                  in_degree: 1,
                  out_degree: 10,
                  total_degree: 11,
                  betweenness_centrality: 0.02,
                  criticality_score: 68.5,
                  criticality_category: "Critical",
                  vulnerability_score: 21.0,
                  vulnerability_category: "Moderate",
                },
              ],
              edges: [
                {
                  source_company_id: "tsm",
                  target_company_id: "nvda",
                  relationship_direction: "supplier_id -> customer_id",
                },
              ],
              total_graph_nodes: 250,
              total_graph_edges: 445,
              returned_nodes: 2,
              returned_edges: 1,
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/risks/criticality")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope([
              {
                criticality_rank: 1,
                company_id: "nvda",
                company_name: "Nvidia",
                sector: "ai",
                country: "USA",
                out_degree: 15,
                in_degree: 3,
                betweenness_centrality: 0.012,
                pagerank_upstream_influence: 0.025,
                pagerank_downstream_dependency: 0.004,
                downstream_reachable_count: 59,
                downstream_reachability_pct: 23.6,
                max_cascade_depth: 4,
                non_resilient_downstream_count: 33,
                resilient_downstream_count: 26,
                downstream_resilience_pct: 44.07,
                supplier_criticality_score: 74.2,
                criticality_category: "Critical",
                criticality_explanation: "Supplies 15 direct customers.",
              },
              {
                criticality_rank: 2,
                company_id: "tsm",
                company_name: "TSMC",
                sector: "semis",
                country: "Taiwan",
                out_degree: 10,
                in_degree: 1,
                betweenness_centrality: 0.02,
                pagerank_upstream_influence: 0.015,
                pagerank_downstream_dependency: 0.002,
                downstream_reachable_count: 42,
                downstream_reachability_pct: 16.8,
                max_cascade_depth: 3,
                non_resilient_downstream_count: 20,
                resilient_downstream_count: 22,
                downstream_resilience_pct: 52.38,
                supplier_criticality_score: 68.5,
                criticality_category: "Critical",
                criticality_explanation: "Foundry chokepoint.",
              },
              {
                criticality_rank: 3,
                company_id: "cdns",
                company_name: "Cadence Design Systems",
                sector: "ai",
                country: "USA",
                out_degree: 12,
                in_degree: 2,
                betweenness_centrality: 0.011,
                pagerank_upstream_influence: 0.014,
                pagerank_downstream_dependency: 0.003,
                downstream_reachable_count: 35,
                downstream_reachability_pct: 14.0,
                max_cascade_depth: 3,
                non_resilient_downstream_count: 15,
                resilient_downstream_count: 20,
                downstream_resilience_pct: 57.14,
                supplier_criticality_score: 65.1,
                criticality_category: "Critical",
                criticality_explanation: "EDA supplier.",
              },
              {
                criticality_rank: 4,
                company_id: "mu",
                company_name: "Micron",
                sector: "ai",
                country: "USA",
                out_degree: 8,
                in_degree: 2,
                betweenness_centrality: 0.009,
                pagerank_upstream_influence: 0.01,
                pagerank_downstream_dependency: 0.002,
                downstream_reachable_count: 28,
                downstream_reachability_pct: 11.2,
                max_cascade_depth: 2,
                non_resilient_downstream_count: 11,
                resilient_downstream_count: 17,
                downstream_resilience_pct: 60.71,
                supplier_criticality_score: 59.0,
                criticality_category: "High",
                criticality_explanation: "Memory supplier.",
              },
            ])
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/risks/vulnerability")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope([
              {
                vulnerability_rank: 1,
                company_id: "adbe",
                company_name: "Adobe",
                sector: "software",
                country: "USA",
                in_degree: 1,
                out_degree: 0,
                supplier_concentration_index: 1.0,
                is_single_recorded_supplier: true,
                upstream_exposure_count: 14,
                unbuffered_exposure_count: 14,
                downstream_reachable_count: 0,
                downstream_resilience_pct: 0,
                supplier_criticality_score: 0,
                criticality_category: "Minimal",
                structural_vulnerability_score: 77.93,
                vulnerability_category: "Critical",
                vulnerability_explanation: "Single recorded direct supplier.",
              },
            ])
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/scenarios/recommended")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope([
              {
                recommendation_rank: 1,
                scenario_id: "amzn_msft",
                selection_strategy: "Benchmark Pair",
                target_supplier_ids: "amzn; msft",
                target_supplier_names: "Amazon; Microsoft",
                num_targets: 2,
                mean_target_criticality: 65.0,
                total_unique_exposed: 28,
                overlapping_exposed_count: 3,
                maximum_cascade_depth: 4,
                structural_resilience_pct: 42.86,
                recommendation_reason: "Benchmark cloud infrastructure overlap.",
              },
            ])
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/resilience/")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              target_id: "nvda",
              target_name: "Nvidia",
              sector: "ai",
              country: "USA",
              source_mode: "verified_report",
              total_direct_customers: 15,
              total_indirect_companies: 44,
              total_downstream_reachable: 59,
              maximum_cascade_depth: 4,
              pct_network_exposed: 23.6,
              companies_with_unaffected_suppliers: 26,
              companies_without_unaffected_suppliers: 33,
              structural_resilience_percentage: 44.07,
              tier_distribution: { "1": 15, "2": 33 },
              tier_with_unaffected_distribution: { "1": 9, "2": 8 },
              tier_without_unaffected_distribution: { "1": 6, "2": 25 },
              exposed_companies: [],
              assumptions: {},
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/operational/overview")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              phase: "O4",
              supported_industries: ["electronics", "automotive", "pharmaceuticals", "food_agriculture"],
              pilot_company_count: 30,
              target_pilot_company_count: 30,
              company_counts_by_industry: {},
              product_coverage: { total_products: 46, by_industry: {}, verified_count: 44, disclosed_count: 2 },
              component_coverage: {
                total_components: 46,
                by_industry: {},
                verified_count: 39,
                disclosed_count: 7,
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
                note: "USD excluded.",
              },
              supplier_capacity_availability: {
                availability_status: "unavailable_in_real_data",
                real_usable_record_count: 0,
                real_non_physical_or_unknown_count: 7,
                scenario_only_record_count: 5,
                note: "Unknown capacity.",
              },
              buyer_demand_availability: {
                availability_status: "unavailable_in_real_data",
                real_usable_record_count: 0,
                real_non_physical_or_unknown_count: 0,
                scenario_only_record_count: 6,
                note: "No real demand.",
              },
              scenario_consistency: {
                validation_status: "valid",
                is_valid: true,
                valid_pathway_count: 5,
                invalid_pathway_count: 0,
                pathway_count: 5,
                error_count: 0,
                warning_count: 0,
              },
              data_quality: {
                overall_status: "clean",
                total_validation_errors: 0,
                total_duplicate_ids: 0,
                total_scenario_contamination_errors: 0,
                warnings: [],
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

    if (url.includes("/api/v1/combined/overview")) {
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
                structural_and_operational_exposure: 14,
                structural_exposure_only: 1,
                operational_exposure_only: 6,
                insufficient_operational_evidence: 224,
                insufficient_structural_evidence: 9,
                no_detected_exposure_in_available_data: 11,
              },
              industry_counts: {},
              components_total: 46,
              components_with_limited_qualified_alternatives: 7,
              scenario_consistency_valid: true,
              question_highlights: [],
              scientific_disclaimer: "Combined preserves independence.",
              assumptions_and_limitations: [],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.endsWith("/api/v1/validation/summary")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              metadata: {},
              criticality_sensitivity_summary: [],
              ranking_stability_highlights: {},
              concentration_metric_validation: {},
              vulnerability_validation: {},
              scenario_recommendation_validation: {},
              synthetic_robustness_summary: { total_cases: 10, passed_cases: 10, all_passed: true },
            })
          ),
          { status: 200 }
        )
      );
    }

    return Promise.reject(new Error(`Unhandled fetch: ${url}`));
  });
}

describe("Executive Intelligence Command Center Dashboard (Module 1)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders simplified Executive header without dataset/timestamp metadata while preserving Quick Search + Ctrl+K", () => {
    const onSearch = vi.fn();
    render(
      <ConsolePageHeader
        title="Executive Intelligence"
        subtitle="Global network topology, critical dependencies and disruption risk"
        onOpenQuickSearch={onSearch}
        variant="executive"
        serifTitle={true}
        lastUpdated={new Date("2026-12-19T22:52:17")}
        onRefresh={vi.fn()}
        showTelemetryMeta={false}
      />
    );

    expect(screen.getByRole("heading", { name: "Executive Intelligence" })).toBeInTheDocument();
    expect(screen.queryByText(/Dataset:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sectivia Supply Chain/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Updated/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Refresh dashboard data/i })).not.toBeInTheDocument();

    const searchBtn = screen.getByRole("button", { name: /Open global command search \(Ctrl\+K\)/i });
    expect(searchBtn).toBeInTheDocument();
    expect(within(searchBtn).getByText("Ctrl+K")).toBeInTheDocument();
    fireEvent.click(searchBtn);
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  it("renders 5 KPIs, Global Structural Supply Network with background artwork, Structural Exposure with fitted image, Risk Landscape, and omits the 5 removed sections", async () => {
    vi.stubGlobal("fetch", makeFullMockFetch());
    const onNavigateTab = vi.fn();
    const onInspectCompany = vi.fn();
    const onRunRecommendedScenario = vi.fn();

    render(
      <OverviewView
        onNavigateTab={onNavigateTab}
        onInspectCompany={onInspectCompany}
        onRunRecommendedScenario={onRunRecommendedScenario}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole("region", { name: "Master Network KPIs" })).toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Global Structural Supply Network" })).toBeInTheDocument();
      expect(screen.getByText(/250 companies · 445 directed links/i)).toBeInTheDocument();
    });

    // Five KPI cards from real backend summary
    const kpiSection = screen.getByRole("region", { name: "Master Network KPIs" });
    expect(within(kpiSection).getByText("Total Companies")).toBeInTheDocument();
    expect(within(kpiSection).getByText("Directed Connections")).toBeInTheDocument();
    expect(within(kpiSection).getByText("Network Density")).toBeInTheDocument();
    expect(within(kpiSection).getByText("0.007150")).toBeInTheDocument();
    expect(within(kpiSection).getByText("Weakly Connected Components")).toBeInTheDocument();
    expect(within(kpiSection).getByText("Largest Component Size")).toBeInTheDocument();

    // Global Structural Supply Network full-panel decorative background image + controls + modal
    const networkBg = screen.getByTestId("global-network-panel-bg");
    expect(networkBg).toHaveStyle({
      backgroundSize: "cover",
      backgroundPosition: "center center",
    });

    const searchInput = screen.getByPlaceholderText(/Search companies/i);
    fireEvent.change(searchInput, { target: { value: "Nvidia" } });
    expect(screen.getByText(/1 highlighted/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Expand network graph modal/i }));
    expect(
      screen.getByRole("dialog", { name: /Expanded Global Structural Supply Network/i })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Close expanded network graph/i }));

    // Five removed dashboard sections must not be present
    expect(
      screen.queryByRole("region", { name: "Top Companies by Betweenness Centrality" })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Network Properties" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Company Role Distribution" })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "System & Engine Health" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Intelligence Highlights" })).not.toBeInTheDocument();

    // Structural Exposure (fitted banner image, 4 KPIs, Top 3 critical suppliers)
    const exposureImg = screen.getByAltText(/Structural cascade resilience and risk containment analysis/i);
    expect(exposureImg).toHaveAttribute("src", "/assets/supplysight/analytics/risk-resilience-analysis.png");
    expect(exposureImg.className).toContain("object-cover");

    expect(screen.getByText(/^Critical Suppliers$/i)).toBeInTheDocument();
    expect(screen.getByText(/Resilience Rate/i)).toBeInTheDocument();
    expect(screen.getByText(/Downstream Reach/i)).toBeInTheDocument();
    expect(screen.getByText(/Cascade Depth/i)).toBeInTheDocument();
    expect(screen.getByText(/44\.1%/i)).toBeInTheDocument();
    expect(screen.getByText(/1\. Nvidia/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. TSMC/i)).toBeInTheDocument();
    expect(screen.getByText(/3\. Cadence Design Systems/i)).toBeInTheDocument();
    expect(screen.queryByText(/4\. Micron/i)).not.toBeInTheDocument();

    // Risk Landscape scatter plot
    expect(
      screen.getByRole("img", { name: /Criticality vs\. structural vulnerability landscape/i })
    ).toBeInTheDocument();

    // Top 3 inspection click interaction
    fireEvent.click(screen.getByRole("button", { name: /1\. Nvidia/i }));
    expect(onInspectCompany).toHaveBeenCalledWith("nvda");
  });

  it("handles graph endpoint unavailability truthfully without fabricating nodes", async () => {
    const baseMock = makeFullMockFetch();
    vi.stubGlobal(
      "fetch",
      vi.fn((urlInput: RequestInfo | URL) => {
        const url = String(urlInput);
        if (url.includes("/api/v1/network/graph")) {
          return Promise.resolve(new Response(JSON.stringify({ detail: "offline" }), { status: 503 }));
        }
        return baseMock(urlInput);
      })
    );

    render(
      <OverviewView
        onNavigateTab={vi.fn()}
        onInspectCompany={vi.fn()}
        onRunRecommendedScenario={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/1\. Nvidia/i)).toBeInTheDocument();
      expect(screen.getByText(/Graph nodes are not fabricated offline/i)).toBeInTheDocument();
    });
  });
});
