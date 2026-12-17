import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { placeNonOverlappingLabels } from "../components/network/graphLabelLayout";

function envelope<T>(data: T, meta: Record<string, unknown> = {}) {
  return {
    success: true,
    message: "ok",
    data,
    meta,
  };
}

function mockFetchRouter(urlInput: RequestInfo | URL, init?: RequestInit) {
  const url = String(urlInput);

  if (url.endsWith("/api/v1/health")) {
    return Promise.resolve(
      new Response(
        JSON.stringify(
          envelope({
            status: "healthy",
            app_name: "Supply Chain Cascade Simulator (SCCS) API",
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
            network_density: 0.0071,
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
            top_10_betweenness_centrality: [],
            top_10_out_degree: [],
            top_10_in_degree: [],
          })
        ),
        { status: 200 }
      )
    );
  }

  if (url.includes("/api/v1/risks/criticality/")) {
    return Promise.resolve(
      new Response(
        JSON.stringify(
          envelope({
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
            downstream_reach_norm: 0.85,
            non_resilient_downstream_norm: 0.82,
            reverse_pagerank_norm: 0.72,
            betweenness_norm: 0.61,
            max_cascade_depth_norm: 0.8,
            contrib_downstream_reach: 25.5,
            contrib_non_resilient_downstream: 20.5,
            contrib_reverse_pagerank: 14.4,
            contrib_betweenness: 9.15,
            contrib_cascade_depth: 8.0,
            weights_used: { downstream_reach_norm: 0.3 },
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
          ])
        ),
        { status: 200 }
      )
    );
  }

  if (url.includes("/api/v1/risks/vulnerability/")) {
    return Promise.resolve(
      new Response(
        JSON.stringify(
          envelope({
            vulnerability_rank: 12,
            company_id: "nvda",
            company_name: "Nvidia",
            sector: "ai",
            country: "USA",
            in_degree: 3,
            out_degree: 15,
            supplier_concentration_index: 0.33,
            is_single_recorded_supplier: false,
            upstream_exposure_count: 4,
            unbuffered_exposure_count: 2,
            downstream_reachable_count: 59,
            downstream_resilience_pct: 44.07,
            supplier_criticality_score: 74.2,
            criticality_category: "Critical",
            structural_vulnerability_score: 38.0,
            vulnerability_category: "Moderate",
            vulnerability_explanation: "3 recorded suppliers.",
            contrib_unbuffered_exposure: 5.0,
            contrib_supplier_concentration: 8.25,
            contrib_upstream_exposure: 9.91,
            contrib_criticality_spillover: 14.84,
            recorded_suppliers: [],
            weights_used: {},
          })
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

  if (url.includes("/api/v1/scenarios/compare")) {
    return Promise.resolve(
      new Response(
        JSON.stringify(
          envelope([
            {
              scenario_id: "amzn_msft",
              scenario_type: "multi",
              target_supplier_ids: "amzn; msft",
              target_supplier_names: "Amazon; Microsoft",
              num_targets: 2,
              mean_target_criticality: 65.0,
              unique_exposed_companies: 28,
              direct_exposed_companies: 15,
              indirect_exposed_companies: 13,
              overlapping_exposed_companies: 3,
              sum_of_individual_exposures: 31,
              double_counting_avoided: 3,
              max_min_cascade_depth: 4,
              network_exposure_pct: 11.2,
              companies_with_unaffected_suppliers: 12,
              companies_without_unaffected_suppliers: 16,
              structural_resilience_pct: 42.86,
              max_vulnerability_among_exposed: 77.93,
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
            ],
            edges: [],
            total_graph_nodes: 250,
            total_graph_edges: 445,
            returned_nodes: 1,
            returned_edges: 0,
          })
        ),
        { status: 200 }
      )
    );
  }

  if (url.includes("/api/v1/companies/")) {
    return Promise.resolve(
      new Response(
        JSON.stringify(
          envelope({
            company_id: "nvda",
            company_name: "Nvidia",
            country: "USA",
            sector: "ai",
            segment: "Semiconductors",
            recorded_suppliers_count: 1,
            recorded_customers_count: 1,
            recorded_suppliers: [
              { company_id: "tsm", company_name: "TSMC", sector: "semis", country: "Taiwan", segment: "Foundry" },
            ],
            recorded_customers: [
              { company_id: "amzn", company_name: "Amazon", sector: "cloud", country: "USA", segment: "Cloud" },
            ],
            network_metrics: {
              in_degree: 3,
              out_degree: 15,
              total_degree: 18,
              in_degree_centrality: 0.012,
              out_degree_centrality: 0.06,
              betweenness_centrality: 0.012,
              is_source: false,
              is_sink: false,
              is_isolated: false,
              component_id: "WCC-1",
              component_size: 184,
              structural_role: "Dual Hub & Intermediary",
            },
            risk_information: {
              supplier_criticality_score: 74.2,
              criticality_rank: 1,
              criticality_category: "Critical",
              criticality_explanation: "Supplies 15 direct customers.",
              downstream_reachable_count: 59,
              downstream_reachability_pct: 23.6,
              max_cascade_depth: 4,
              structural_vulnerability_score: 38.0,
              vulnerability_rank: 12,
              vulnerability_category: "Moderate",
              vulnerability_explanation: "Moderate upstream exposure.",
              supplier_concentration_index: 0.33,
              is_single_recorded_supplier: false,
              upstream_exposure_count: 4,
              unbuffered_exposure_count: 2,
            },
          })
        ),
        { status: 200 }
      )
    );
  }

  if (url.includes("/api/v1/companies")) {
    return Promise.resolve(
      new Response(
        JSON.stringify(
          envelope(
            [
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
                structural_role: "Dual Hub & Intermediary",
                supplier_criticality_score: 74.2,
                criticality_category: "Critical",
                structural_vulnerability_score: 38.0,
                vulnerability_category: "Moderate",
              },
            ],
            { pagination: { page: 1, page_size: 20, total_items: 1, total_pages: 1, has_next: false, has_prev: false } }
          )
        ),
        { status: 200 }
      )
    );
  }

  if (url.endsWith("/api/v1/simulations/single") && init?.method === "POST") {
    return Promise.resolve(
      new Response(
        JSON.stringify(
          envelope({
            scenario_id: "single_nvda",
            target_company_id: "nvda",
            target_company_name: "Nvidia",
            target_sector: "ai",
            target_country: "USA",
            scenario_graph_removed_target: true,
            total_direct_customers: 15,
            total_indirect_companies: 44,
            total_downstream_reachable: 59,
            maximum_cascade_depth: 4,
            percentage_of_network_exposed: 23.6,
            tier_distribution: { "1": 15, "2": 33 },
            companies_with_unaffected_suppliers: 26,
            companies_without_unaffected_suppliers: 33,
            structural_resilience_percentage: 44.07,
            tier_with_unaffected_distribution: { "1": 9, "2": 8 },
            tier_without_unaffected_distribution: { "1": 6, "2": 25 },
            direct_customers_list: ["Amazon"],
            directly_exposed_companies: [],
            indirectly_exposed_companies: [],
            master_graph_nodes_after: 250,
            master_graph_edges_after: 445,
            assumptions: { structural_reach_only: "Topological reach only." },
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
            metadata: { master_graph_nodes_verified: 250 },
            criticality_sensitivity_summary: [],
            ranking_stability_highlights: {
              consistently_top_10_across_all_6_schemes: ["Nvidia"],
              consistently_top_20_across_all_6_schemes: ["Nvidia"],
            },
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

  if (url.endsWith("/api/v1/validation/sensitivity")) {
    return Promise.resolve(
      new Response(
        JSON.stringify(
          envelope([
            {
              weighting_scheme: "baseline",
              w_downstream_reach: 0.3,
              w_unbuffered_downstream: 0.25,
              w_reverse_pagerank: 0.2,
              w_betweenness: 0.15,
              w_cascade_depth: 0.1,
              spearman_rho_all_nodes: 1.0,
              spearman_rho_active_suppliers: 1.0,
              top_10_overlap_count: 10,
              top_10_overlap_pct: 100.0,
              top_20_overlap_count: 20,
              top_20_overlap_pct: 100.0,
              mean_abs_rank_shift_all: 0.0,
              max_abs_rank_shift_all: 0,
              category_changes_vs_baseline: 0,
              active_score_mean: 22.5,
              active_score_median: 18.0,
              active_score_std: 14.2,
              active_score_max: 74.2,
            },
          ])
        ),
        { status: 200 }
      )
    );
  }

  if (url.includes("/api/v1/validation/rank-stability")) {
    return Promise.resolve(
      new Response(
        JSON.stringify(
          envelope(
            [
              {
                company_id: "nvda",
                company_name: "Nvidia",
                out_degree: 15,
                in_degree: 3,
                downstream_reachable_count: 59,
                non_resilient_downstream_count: 33,
                max_cascade_depth: 4,
                betweenness_centrality: 0.012,
                pagerank_upstream_influence: 0.025,
                baseline_rank: 1,
                equal_rank: 1,
                reach_heavy_rank: 1,
                unbuffered_heavy_rank: 1,
                centrality_heavy_rank: 1,
                depth_heavy_rank: 1,
                min_rank: 1,
                max_rank: 1,
                rank_range: 0,
                baseline_score: 74.2,
                min_score: 71.0,
                max_score: 76.5,
                distinct_categories_assigned: 1,
                consistently_top_10: true,
                consistently_top_20: true,
                rank_shift_explanation: "Consistent Top-1 across all schemes.",
              },
            ],
            { pagination: { page: 1, page_size: 20, total_items: 1, total_pages: 1 } }
          )
        ),
        { status: 200 }
      )
    );
  }

  return Promise.reject(new Error(`Unhandled fetch URL: ${url}`));
}

describe("SCCS Enterprise Platform (Landing + 8 Modules)", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(mockFetchRouter));
  });

  it("renders unique Supply Chain Landing first with real backend counts and interactive mechanics", async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("250")).toBeInTheDocument();
      expect(screen.getByText("445")).toBeInTheDocument();
    });

    expect(screen.getByText(/How SCCS models disruption propagation/i)).toBeInTheDocument();
    expect(screen.getByText(/Eight integrated intelligence modules/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Open Intelligence Dashboard/i }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Executive Intelligence/i })).toBeInTheDocument();
      expect(screen.getByText(/1\. Nvidia/i)).toBeInTheDocument();
    });
  });

  it("navigates across all 8 intelligence modules cleanly", async () => {
    render(<App />);

    await waitFor(() => expect(screen.getByText("250")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Open Intelligence Dashboard/i }));

    fireEvent.click(screen.getAllByRole("button", { name: /Network Explorer/i })[0]);
    await waitFor(() => {
      expect(screen.getByText(/Company Directory & Adjacency Index/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole("button", { name: /Simulation Workbench/i })[0]);
    await waitFor(() => {
      expect(screen.getByText("44.07%")).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole("button", { name: /Risk Intelligence Center/i })[0]);
    await waitFor(() => {
      expect(screen.getByText(/Score Contributions: Nvidia/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole("button", { name: /Scenario Intelligence/i })[0]);
    await waitFor(() => {
      expect(screen.getByText(/Full Scenario Comparison Ledger/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole("button", { name: /Structural Resilience/i })[0]);
    await waitFor(() => {
      expect(screen.getByText(/Resilience by Cascade Tier: Nvidia/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole("button", { name: /Model Validation/i })[0]);
    await waitFor(() => {
      expect(screen.getByText("10 / 10")).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole("button", { name: /Company Inspector/i })[0]);
    await waitFor(() => {
      expect(screen.getByText(/Recorded Direct Suppliers/i)).toBeInTheDocument();
    });
  });

  it("places clustered hub labels without bounding-box overlap at 1.0x zoom", () => {
    const candidates = [
      { id: "nvda", text: "Nvidia", sx: 480, sy: 250, radius: 10, priority: 2079, alpha: 1 },
      { id: "cdns", text: "Cadence Design Systems", sx: 482, sy: 292, radius: 8, priority: 2071, alpha: 1 },
      { id: "snps", text: "Synopsys", sx: 470, sy: 294, radius: 8, priority: 2070, alpha: 1 },
      { id: "mu", text: "Micron", sx: 485, sy: 332, radius: 8, priority: 2069, alpha: 1 },
    ];
    const obstacles = candidates.map((c) => ({
      id: c.id,
      sx: c.sx,
      sy: c.sy,
      radius: c.radius,
    }));

    const placed = placeNonOverlappingLabels(candidates, obstacles, 960, 540);
    expect(placed).toHaveLength(4);

    for (let i = 0; i < placed.length; i++) {
      const a = placed[i];
      expect(a.boxX).toBeGreaterThanOrEqual(4);
      expect(a.boxY).toBeGreaterThanOrEqual(4);
      expect(a.boxX + a.boxW).toBeLessThanOrEqual(956);
      expect(a.boxY + a.boxH).toBeLessThanOrEqual(536);

      for (let j = i + 1; j < placed.length; j++) {
        const b = placed[j];
        const separated =
          a.boxX + a.boxW <= b.boxX ||
          b.boxX + b.boxW <= a.boxX ||
          a.boxY + a.boxH <= b.boxY ||
          b.boxY + b.boxH <= a.boxY;
        expect(separated).toBe(true);
      }
    }
  });
});
