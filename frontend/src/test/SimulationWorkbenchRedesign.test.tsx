import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SimulationWorkbenchView } from "../components/views/SimulationWorkbenchView";

function envelope<T>(data: T) {
  return { success: true, message: "ok", data, meta: {} };
}

function makeSimulationMockFetch() {
  return vi.fn((urlInput: RequestInfo | URL) => {
    const url = String(urlInput);

    if (url.includes("/api/v1/companies")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope([
              { company_id: "nvda", company_name: "Nvidia", country: "USA", sector: "ai", segment: "Semis", in_degree: 6, out_degree: 15, total_degree: 21, betweenness_centrality: 0.0047, structural_role: "Critical Intermediary Chokepoint", supplier_criticality_score: 78.87, criticality_category: "Critical", structural_vulnerability_score: 23.73, vulnerability_category: "Moderate" },
              { company_id: "amzn", company_name: "Amazon", country: "USA", sector: "ai", segment: "Cloud", in_degree: 16, out_degree: 16, total_degree: 32, betweenness_centrality: 0.0124, structural_role: "Dual Hub & Intermediary", supplier_criticality_score: 72.1, criticality_category: "Critical", structural_vulnerability_score: 21.0, vulnerability_category: "Moderate" },
              { company_id: "msft", company_name: "Microsoft", country: "USA", sector: "ai", segment: "Cloud", in_degree: 20, out_degree: 10, total_degree: 30, betweenness_centrality: 0.0071, structural_role: "Dual Hub & Intermediary", supplier_criticality_score: 70.5, criticality_category: "Critical", structural_vulnerability_score: 22.0, vulnerability_category: "Moderate" },
            ])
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
                { company_id: "nvda", company_name: "Nvidia", country: "USA", sector: "ai", segment: "Semis", in_degree: 6, out_degree: 15, total_degree: 21, betweenness_centrality: 0.0047, criticality_score: 78.87, criticality_category: "Critical", vulnerability_score: 23.73, vulnerability_category: "Moderate" },
                { company_id: "hpe", company_name: "HPE", country: "USA", sector: "infra", segment: "Systems", in_degree: 1, out_degree: 0, total_degree: 1, betweenness_centrality: 0, criticality_score: 0, criticality_category: "Low", vulnerability_score: 70, vulnerability_category: "Critical" },
              ],
              edges: [
                { source_company_id: "nvda", target_company_id: "hpe", relationship_direction: "supplier_to_customer" },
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

    if (url.includes("/api/v1/scenarios/recommended")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope([
              {
                recommendation_rank: 1,
                scenario_id: "amzn_msft",
                selection_strategy: "Top Cloud Pair",
                target_supplier_ids: "amzn; msft",
                target_supplier_names: "Amazon; Microsoft",
                num_targets: 2,
                mean_target_criticality: 71.3,
                total_unique_exposed: 34,
                overlapping_exposed_count: 4,
                maximum_cascade_depth: 4,
                structural_resilience_pct: 41.18,
                recommendation_reason: "Overlapping cloud dependency chain.",
              },
            ])
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/simulations/single")) {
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
              tier_distribution: { "1": 15, "2": 33, "3": 8, "4": 3 },
              companies_with_unaffected_suppliers: 26,
              companies_without_unaffected_suppliers: 33,
              structural_resilience_percentage: 44.07,
              tier_with_unaffected_distribution: { "1": 9, "2": 10, "3": 5, "4": 2 },
              tier_without_unaffected_distribution: { "1": 6, "2": 23, "3": 3, "4": 1 },
              direct_customers_list: ["hpe"],
              directly_exposed_companies: [
                {
                  company_id: "hpe",
                  company_name: "HPE",
                  sector: "infra",
                  country: "USA",
                  cascade_depth: 1,
                  exposure_type: "direct",
                  is_direct_customer: true,
                  total_recorded_suppliers: 1,
                  suppliers_in_affected_set_count: 1,
                  unaffected_suppliers_count: 0,
                  has_unaffected_recorded_supplier: false,
                  resilience_classification: "No Unaffected Recorded Supplier",
                  immediate_supplier_in_cascade: "Nvidia",
                  propagation_path: "nvda -> hpe",
                  suppliers_in_affected_set_list: "Nvidia",
                  unaffected_suppliers_list: "",
                },
              ],
              indirectly_exposed_companies: [],
              master_graph_nodes_after: 250,
              master_graph_edges_after: 445,
              assumptions: {},
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/simulations/multiple")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              scenario_id: "amzn_msft",
              target_company_ids: ["amzn", "msft"],
              target_company_names: ["Amazon", "Microsoft"],
              num_disrupted_suppliers: 2,
              scenario_graph_removed_all_targets: true,
              total_unique_exposed: 34,
              total_direct_customers: 21,
              total_indirect_companies: 13,
              maximum_cascade_depth: 4,
              percentage_of_network_exposed: 13.6,
              tier_distribution: { "1": 21, "2": 10, "3": 3 },
              sum_of_individual_exposures: 38,
              double_counting_avoided: 4,
              overlapping_exposed_companies_count: 4,
              unique_source_exposed_companies_count: 30,
              overlap_percentage_of_exposed: 11.76,
              overlap_multiplicity_distribution: { "2": 4 },
              disrupted_targets_also_downstream: [],
              disrupted_targets_also_downstream_count: 0,
              companies_with_unaffected_suppliers: 14,
              companies_without_unaffected_suppliers: 20,
              structural_resilience_percentage: 41.18,
              tier_with_unaffected_distribution: { "1": 8, "2": 5, "3": 1 },
              tier_without_unaffected_distribution: { "1": 13, "2": 5, "3": 2 },
              individual_scenario_summaries: {},
              direct_exposed_companies: [
                {
                  scenario_id: "amzn_msft",
                  company_id: "adbe",
                  company_name: "Adobe",
                  sector: "software",
                  country: "USA",
                  min_cascade_depth: 1,
                  exposure_type: "direct",
                  is_direct_customer: true,
                  disrupting_sources_count: 2,
                  is_overlapping_exposure: true,
                  disrupting_sources_ids: "amzn; msft",
                  disrupting_sources_list: "Amazon, Microsoft",
                  closest_disrupted_supplier: "Amazon",
                  per_source_depths: "amzn:1, msft:1",
                  shortest_propagation_path: "amzn -> adbe",
                  total_recorded_suppliers: 2,
                  suppliers_in_affected_set_count: 2,
                  unaffected_suppliers_count: 0,
                  has_unaffected_recorded_supplier: false,
                  resilience_classification: "No Unaffected Recorded Supplier",
                  suppliers_in_affected_set_list: "Amazon; Microsoft",
                  unaffected_suppliers_list: "",
                },
              ],
              indirect_exposed_companies: [],
              master_graph_nodes_after: 250,
              master_graph_edges_after: 445,
              assumptions: {},
            })
          ),
          { status: 200 }
        )
      );
    }

    return Promise.reject(new Error(`Unhandled fetch: ${url}`));
  });
}

describe("Simulation Workbench Neo-Classical Redesign (Module 3)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("omits scope boundary banner and shows pre-run placeholder without fabricated results when no targets run initially", async () => {
    vi.stubGlobal("fetch", makeSimulationMockFetch());

    render(<SimulationWorkbenchView initialTargets={[]} onInspectCompany={vi.fn()} />);

    const placeholder = await screen.findByRole("region", {
      name: "Simulation Placeholder State",
    });
    expect(placeholder).toBeInTheDocument();
    expect(
      screen.queryByRole("complementary", { name: "Structural Scope Boundary" })
    ).not.toBeInTheDocument();
  });

  it("executes Single BFS & Multi-Supplier removal, renders KPIs, fitted topology backdrop, tier breakdown, and cascade path inspection", async () => {
    vi.stubGlobal("fetch", makeSimulationMockFetch());
    const onInspect = vi.fn();

    render(<SimulationWorkbenchView initialTargets={["nvda"]} onInspectCompany={onInspect} />);

    const kpiSummary = await screen.findByRole("region", { name: "Single Disruption Summary" });
    expect(within(kpiSummary).getByText("Nvidia")).toBeInTheDocument();
    expect(within(kpiSummary).getByText("59")).toBeInTheDocument();
    expect(within(kpiSummary).getByText("Tier 4")).toBeInTheDocument();
    expect(within(kpiSummary).getByText("44.07%")).toBeInTheDocument();

    const topologyBg = screen.getByTestId("cascade-topology-panel-bg");
    expect(topologyBg).toHaveStyle({
      backgroundSize: "cover",
      backgroundPosition: "center center",
    });

    // Cascade tier breakdown & Table View toggle
    const tierChart = screen.getByRole("region", {
      name: "Cascade Tier & Redundancy Breakdown",
    });
    expect(within(tierChart).getByText("Cascade Tier 1")).toBeInTheDocument();
    fireEvent.click(within(tierChart).getByRole("button", { name: /Table view/i }));
    expect(within(tierChart).getByRole("table")).toBeInTheDocument();

    // Exposed Downstream Companies row click shows cascade path & triggers onInspectCompany
    const exposedTable = screen.getByRole("region", { name: "Exposed Downstream Companies" });
    fireEvent.click(within(exposedTable).getByRole("button", { name: "HPE" }));
    expect(onInspect).toHaveBeenCalledWith("hpe");
    expect(within(exposedTable).getByText("nvda -> hpe")).toBeInTheDocument();

    // Expand cascade topology modal opens and closes cleanly
    fireEvent.click(screen.getByRole("button", { name: /Expand cascade propagation topology modal/i }));
    expect(
      screen.getByRole("dialog", { name: /Expanded Cascade Propagation Topology/i })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Close expanded cascade topology modal/i }));

    // Switch to Multi-supplier and execute simultaneous removal
    fireEvent.click(screen.getByRole("button", { name: "Multi-supplier" }));
    fireEvent.click(screen.getByRole("button", { name: /Run simultaneous removal/i }));

    const multiKpi = await screen.findByRole("region", { name: "Multi-Disruption Summary" });
    expect(within(multiKpi).getByText("2 Targets")).toBeInTheDocument();
    expect(within(multiKpi).getByText("34")).toBeInTheDocument();
    expect(within(multiKpi).getByText(/4 overlap deduped/i)).toBeInTheDocument();
    expect(within(multiKpi).getByText("41.18%")).toBeInTheDocument();
  });
});
