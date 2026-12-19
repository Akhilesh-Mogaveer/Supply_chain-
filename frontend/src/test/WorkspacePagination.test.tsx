import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sccsApi } from "../api/client";
import { RiskIntelligenceView } from "../components/views/RiskIntelligenceView";
import { SimulationWorkbenchView } from "../components/views/SimulationWorkbenchView";
import type {
  CriticalityItem,
  ExposedCompanyItem,
  MultiExposedCompanyItem,
  MultiSimulationData,
  SingleSimulationData,
  VulnerabilityItem,
} from "../types/sccs";

function envelope<T>(data: T) {
  return { success: true, message: "ok", data, meta: {} };
}

function makeExposedCompany(index: number, depth: number): ExposedCompanyItem {
  return {
    company_id: `comp_${index}`,
    company_name: `Exposed Firm ${String(index).padStart(3, "0")}`,
    sector: "Technology",
    country: "US",
    cascade_depth: depth,
    exposure_type: depth === 1 ? "direct" : "indirect",
    is_direct_customer: depth === 1,
    total_recorded_suppliers: 3,
    suppliers_in_affected_set_count: 1,
    unaffected_suppliers_count: 2,
    has_unaffected_recorded_supplier: true,
    resilience_classification: "Has Unaffected Recorded Supplier",
    immediate_supplier_in_cascade: "Nvidia",
    propagation_path: `nvda -> comp_${index}`,
    suppliers_in_affected_set_list: "Nvidia",
    unaffected_suppliers_list: "TSMC; Broadcom",
  };
}

function makeMultiExposedCompany(index: number, depth: number): MultiExposedCompanyItem {
  return {
    scenario_id: "multi_scen",
    company_id: `mcomp_${index}`,
    company_name: `Multi Exposed ${String(index).padStart(3, "0")}`,
    sector: "Technology",
    country: "US",
    min_cascade_depth: depth,
    exposure_type: depth === 1 ? "direct" : "indirect",
    is_direct_customer: depth === 1,
    disrupting_sources_count: 2,
    is_overlapping_exposure: true,
    disrupting_sources_ids: "amzn;msft",
    disrupting_sources_list: "Amazon; Microsoft",
    closest_disrupted_supplier: "Amazon",
    per_source_depths: "amzn:1;msft:2",
    shortest_propagation_path: `amzn -> mcomp_${index}`,
    total_recorded_suppliers: 2,
    suppliers_in_affected_set_count: 2,
    unaffected_suppliers_count: 0,
    has_unaffected_recorded_supplier: false,
    resilience_classification: "No Unaffected Recorded Supplier",
    suppliers_in_affected_set_list: "Amazon; Microsoft",
    unaffected_suppliers_list: "",
  };
}

const SINGLE_SIM_FIXTURE: SingleSimulationData = {
  scenario_id: "single_nvda",
  target_company_id: "nvda",
  target_company_name: "Nvidia",
  target_sector: "Semiconductors",
  target_country: "US",
  scenario_graph_removed_target: true,
  total_direct_customers: 10,
  total_indirect_companies: 15,
  total_downstream_reachable: 25,
  maximum_cascade_depth: 3,
  percentage_of_network_exposed: 10.0,
  tier_distribution: { "1": 10, "2": 15 },
  companies_with_unaffected_suppliers: 15,
  companies_without_unaffected_suppliers: 10,
  structural_resilience_percentage: 60.0,
  tier_with_unaffected_distribution: { "1": 6, "2": 9 },
  tier_without_unaffected_distribution: { "1": 4, "2": 6 },
  direct_customers_list: [],
  directly_exposed_companies: Array.from({ length: 10 }, (_, i) => makeExposedCompany(i + 1, 1)),
  indirectly_exposed_companies: Array.from({ length: 15 }, (_, i) => makeExposedCompany(i + 11, 2)),
  master_graph_nodes_after: 250,
  master_graph_edges_after: 445,
  assumptions: {},
};

const MULTI_SIM_FIXTURE: MultiSimulationData = {
  scenario_id: "multi_amzn_msft",
  target_company_ids: ["amzn", "msft"],
  target_company_names: ["Amazon", "Microsoft"],
  num_disrupted_suppliers: 2,
  scenario_graph_removed_all_targets: true,
  total_unique_exposed: 14,
  total_direct_customers: 6,
  total_indirect_companies: 8,
  maximum_cascade_depth: 2,
  percentage_of_network_exposed: 5.6,
  tier_distribution: { "1": 6, "2": 8 },
  sum_of_individual_exposures: 18,
  double_counting_avoided: 4,
  overlapping_exposed_companies_count: 4,
  unique_source_exposed_companies_count: 10,
  overlap_percentage_of_exposed: 28.6,
  overlap_multiplicity_distribution: { "2": 4 },
  disrupted_targets_also_downstream: [],
  disrupted_targets_also_downstream_count: 0,
  companies_with_unaffected_suppliers: 0,
  companies_without_unaffected_suppliers: 14,
  structural_resilience_percentage: 0,
  tier_with_unaffected_distribution: { "1": 0, "2": 0 },
  tier_without_unaffected_distribution: { "1": 6, "2": 8 },
  individual_scenario_summaries: {},
  direct_exposed_companies: Array.from({ length: 6 }, (_, i) => makeMultiExposedCompany(i + 1, 1)),
  indirect_exposed_companies: Array.from({ length: 8 }, (_, i) => makeMultiExposedCompany(i + 7, 2)),
  master_graph_nodes_after: 250,
  master_graph_edges_after: 445,
  assumptions: {},
};

function makeCriticalityItems(count: number): CriticalityItem[] {
  return Array.from({ length: count }, (_, idx) => {
    const rank = idx + 1;
    const score = Number((90 - idx * 0.3).toFixed(2));
    return {
      criticality_rank: rank,
      company_id: `sup_${rank}`,
      company_name: `Supplier ${String(rank).padStart(3, "0")}`,
      sector: "Semiconductors",
      country: "US",
      out_degree: Math.max(1, 20 - (idx % 12)),
      in_degree: 2,
      betweenness_centrality: 0.01,
      pagerank_upstream_influence: 0.02,
      pagerank_downstream_dependency: 0.01,
      downstream_reachable_count: Math.max(1, 60 - (idx % 30)),
      downstream_reachability_pct: 12.4,
      max_cascade_depth: 3,
      non_resilient_downstream_count: 5,
      resilient_downstream_count: 10,
      downstream_resilience_pct: 66.7,
      supplier_criticality_score: score,
      criticality_category: score >= 60 ? "Critical" : score >= 40 ? "High" : "Moderate",
      criticality_explanation: `Structural rationale #${rank}`,
    };
  });
}

function makeVulnerabilityItems(count: number): VulnerabilityItem[] {
  return Array.from({ length: count }, (_, idx) => {
    const rank = idx + 1;
    const score = Number((85 - idx * 0.25).toFixed(2));
    return {
      vulnerability_rank: rank,
      company_id: `vul_${rank}`,
      company_name: `Vulnerable ${String(rank).padStart(3, "0")}`,
      sector: "Software",
      country: "US",
      in_degree: 1,
      out_degree: 2,
      supplier_concentration_index: 1.0,
      is_single_recorded_supplier: true,
      upstream_exposure_count: 10,
      unbuffered_exposure_count: 4,
      downstream_reachable_count: 2,
      downstream_resilience_pct: 50,
      supplier_criticality_score: 20,
      criticality_category: "Moderate",
      structural_vulnerability_score: score,
      vulnerability_category: score >= 60 ? "Critical" : "High",
      vulnerability_explanation: `Vulnerability rationale #${rank}`,
    };
  });
}

const ALL_CRIT = makeCriticalityItems(250);
const ALL_VULN = makeVulnerabilityItems(250);

describe("Simulation Workbench & Risk Intelligence pagination", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(sccsApi, "getCompanies").mockResolvedValue(envelope([]));
    vi.spyOn(sccsApi, "getNetworkGraph").mockResolvedValue(
      envelope({ nodes: [], edges: [], total_graph_nodes: 250, total_graph_edges: 445, returned_nodes: 0, returned_edges: 0 })
    );
    vi.spyOn(sccsApi, "getRecommendedScenarios").mockResolvedValue(
      envelope([
        {
          recommendation_rank: 1,
          scenario_id: "multi_amzn_msft",
          selection_strategy: "Top cloud providers",
          target_supplier_ids: "amzn;msft",
          target_supplier_names: "Amazon; Microsoft",
          num_targets: 2,
          mean_target_criticality: 65,
          total_unique_exposed: 14,
          double_counting_avoided: 4,
          overlapping_exposed_count: 4,
          structural_resilience_pct: 0,
          maximum_cascade_depth: 3,
          recommendation_reason: "Cloud infrastructure concentration",
        },
      ])
    );
    vi.spyOn(sccsApi, "runSingleSimulation").mockResolvedValue(envelope(SINGLE_SIM_FIXTURE));
    vi.spyOn(sccsApi, "runMultiSimulation").mockResolvedValue(envelope(MULTI_SIM_FIXTURE));

    vi.spyOn(sccsApi, "getCriticalityRankings").mockImplementation(async (params) => {
      const filtered = ALL_CRIT.filter((item) => {
        if (params?.search && !item.company_name.toLowerCase().includes(params.search.toLowerCase())) {
          return false;
        }
        if (params?.risk_category && item.criticality_category !== params.risk_category) {
          return false;
        }
        return true;
      });
      return envelope(filtered.slice(0, params?.page_size ?? 250));
    });

    vi.spyOn(sccsApi, "getCriticalityDetail").mockResolvedValue(
      envelope({
        ...ALL_CRIT[0],
        downstream_reach_norm: 0.9,
        non_resilient_downstream_norm: 0.8,
        reverse_pagerank_norm: 0.7,
        betweenness_norm: 0.5,
        max_cascade_depth_norm: 0.6,
        contrib_downstream_reach: 27,
        contrib_non_resilient_downstream: 20,
        contrib_reverse_pagerank: 14,
        contrib_betweenness: 7.5,
        contrib_cascade_depth: 6,
        weights_used: { reach: 0.3 },
      })
    );

    vi.spyOn(sccsApi, "getVulnerabilityRankings").mockImplementation(async (params) => {
      const filtered = ALL_VULN.filter((item) => {
        if (params?.search && !item.company_name.toLowerCase().includes(params.search.toLowerCase())) {
          return false;
        }
        if (params?.risk_category && item.vulnerability_category !== params.risk_category) {
          return false;
        }
        return true;
      });
      return envelope(filtered.slice(0, params?.page_size ?? 250));
    });
  });

  it("paginates Exposed Downstream Companies cleanly at 10 per page with boundary disables and reset", async () => {
    render(
      <SimulationWorkbenchView initialTargets={["nvda"]} onInspectCompany={() => {}} />
    );

    const section = await screen.findByRole("region", { name: "Exposed Downstream Companies" });
    expect(within(section).getByText("Showing 1–10 of 25 companies")).toBeInTheDocument();

    let rows = within(section).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(10);
    expect(within(section).getByText("Exposed Firm 001")).toBeInTheDocument();
    expect(within(section).getByText("Exposed Firm 010")).toBeInTheDocument();

    const prevBtn = within(section).getByRole("button", { name: "Previous" });
    const nextBtn = within(section).getByRole("button", { name: "Next" });
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).toBeEnabled();

    fireEvent.click(nextBtn);
    expect(within(section).getByText("Showing 11–20 of 25 companies")).toBeInTheDocument();
    expect(within(section).getByText("Exposed Firm 011")).toBeInTheDocument();
    expect(within(section).getByText("Exposed Firm 020")).toBeInTheDocument();
    expect(prevBtn).toBeEnabled();
    expect(nextBtn).toBeEnabled();

    fireEvent.click(within(section).getByRole("button", { name: "Page 3" }));
    expect(within(section).getByText("Showing 21–25 of 25 companies")).toBeInTheDocument();
    rows = within(section).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(5);
    expect(within(section).getByText("Exposed Firm 025")).toBeInTheDocument();
    expect(nextBtn).toBeDisabled();

    // Running a multi-supplier preset resets pagination back to page 1 cleanly
    fireEvent.click(screen.getByRole("button", { name: "Multi-supplier" }));
    fireEvent.click(screen.getByRole("button", { name: "Amazon; Microsoft" }));
    const updatedSection = await waitFor(() => {
      const current = screen.getByRole("region", { name: "Exposed Downstream Companies" });
      expect(within(current).getByText("Showing 1–10 of 14 companies")).toBeInTheDocument();
      return current;
    });
    expect(within(updatedSection).getByText("Multi Exposed 001")).toBeInTheDocument();
    expect(within(updatedSection).getByRole("button", { name: "Previous" })).toBeDisabled();
  });

  it("paginates Criticality & Vulnerability tables independently at 10 per page and resets on sort/filter", async () => {
    render(<RiskIntelligenceView onInspectCompany={() => {}} />);

    const critSection = await screen.findByRole("region", {
      name: "Supplier Criticality Ranking Table",
    });
    expect(within(critSection).getByText("Showing 1–10 of 250 suppliers")).toBeInTheDocument();

    // Verify all 9 headers are preserved
    for (const col of [
      "Rank",
      "Supplier",
      "Score",
      "Category",
      "Out",
      "Reachable",
      "Depth",
      "Unbuffered",
      "Rationale",
    ]) {
      expect(within(critSection).getByRole("columnheader", { name: col })).toBeInTheDocument();
    }

    expect(within(critSection).getAllByRole("row").slice(1)).toHaveLength(10);
    expect(within(critSection).getByText("#1")).toBeInTheDocument();
    expect(within(critSection).getByRole("button", { name: "Previous" })).toBeDisabled();

    // Go to Page 2
    fireEvent.click(within(critSection).getByRole("button", { name: "Next" }));
    expect(within(critSection).getByText("Showing 11–20 of 250 suppliers")).toBeInTheDocument();
    expect(within(critSection).getByText("#11")).toBeInTheDocument();

    // Jump to last page (Page 25)
    fireEvent.click(within(critSection).getByRole("button", { name: "Page 25" }));
    expect(within(critSection).getByText("Showing 241–250 of 250 suppliers")).toBeInTheDocument();
    expect(within(critSection).getByText("#250")).toBeInTheDocument();
    expect(within(critSection).getByRole("button", { name: "Next" })).toBeDisabled();

    // Switch to Structural Vulnerability tab: independent page 1 state
    fireEvent.click(screen.getByRole("tab", { name: /Structural Vulnerability/ }));
    const vulnSection = await screen.findByRole("region", {
      name: "Structural Vulnerability Ranking Table",
    });
    expect(within(vulnSection).getByText("Showing 1–10 of 250 companies")).toBeInTheDocument();
    fireEvent.click(within(vulnSection).getByRole("button", { name: "Page 2" }));
    expect(within(vulnSection).getByText("Showing 11–20 of 250 companies")).toBeInTheDocument();

    // Switch back to Criticality: independent page 25 is still preserved!
    fireEvent.click(screen.getByRole("tab", { name: /Supplier Criticality/ }));
    const critAgain = await screen.findByRole("region", {
      name: "Supplier Criticality Ranking Table",
    });
    expect(within(critAgain).getByText("Showing 241–250 of 250 suppliers")).toBeInTheDocument();

    // Sorting change resets pagination to page 1
    fireEvent.change(screen.getByLabelText("Sort rankings"), { target: { value: "asc" } });
    expect(within(critAgain).getByText("Showing 1–10 of 250 suppliers")).toBeInTheDocument();
    expect(within(critAgain).getByText("#250")).toBeInTheDocument();

    // Navigate to page 2 then apply category filter -> resets to page 1
    fireEvent.click(within(critAgain).getByRole("button", { name: "Page 2" }));
    expect(within(critAgain).getByText("Showing 11–20 of 250 suppliers")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filter by risk category"), {
      target: { value: "Critical" },
    });
    await waitFor(() => {
      expect(within(critAgain).getByText("Showing 1–10 of 101 suppliers")).toBeInTheDocument();
    });

    // Navigate to page 2 then type search -> resets to page 1
    fireEvent.click(within(critAgain).getByRole("button", { name: "Next" }));
    expect(within(critAgain).getByText("Showing 11–20 of 101 suppliers")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Search suppliers"), {
      target: { value: "Supplier 005" },
    });
    await waitFor(() => {
      expect(within(critAgain).getByText("Showing 1–1 of 1 suppliers")).toBeInTheDocument();
    });
  });
});
