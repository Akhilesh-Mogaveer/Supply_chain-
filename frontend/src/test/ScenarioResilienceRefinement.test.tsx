import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sccsApi } from "../api/client";
import { ResilienceAnalysisView } from "../components/views/ResilienceAnalysisView";
import { ScenarioIntelligenceView } from "../components/views/ScenarioIntelligenceView";
import type {
  ExposedCompanyItem,
  ResilienceSummaryData,
  ScenarioRiskComparisonItem,
} from "../types/sccs";

function envelope<T>(data: T) {
  return { success: true, message: "ok", data, meta: {} };
}

function makeExposed(index: number, depth: number): ExposedCompanyItem {
  return {
    company_id: `res_comp_${index}`,
    company_name: `Resilience Firm ${String(index).padStart(2, "0")}`,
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
    propagation_path: `Nvidia -> Firm ${index}`,
    suppliers_in_affected_set_list: "Nvidia",
    unaffected_suppliers_list: "TSMC; Broadcom",
  };
}

const SCENARIO_ITEMS: ScenarioRiskComparisonItem[] = [
  {
    scenario_id: "scen_nvda_single",
    scenario_type: "single",
    target_supplier_ids: "nvda",
    target_supplier_names: "Nvidia",
    num_targets: 1,
    mean_target_criticality: 78.87,
    unique_exposed_companies: 59,
    direct_exposed_companies: 24,
    indirect_exposed_companies: 35,
    overlapping_exposed_companies: 0,
    sum_of_individual_exposures: 59,
    double_counting_avoided: 0,
    max_min_cascade_depth: 4,
    network_exposure_pct: 23.6,
    companies_with_unaffected_suppliers: 26,
    companies_without_unaffected_suppliers: 33,
    structural_resilience_pct: 44.07,
    max_vulnerability_among_exposed: 42.1,
  },
  {
    scenario_id: "scen_amzn_msft",
    scenario_type: "multi",
    target_supplier_ids: "amzn;msft",
    target_supplier_names: "Amazon; Microsoft",
    num_targets: 2,
    mean_target_criticality: 66.5,
    unique_exposed_companies: 82,
    direct_exposed_companies: 30,
    indirect_exposed_companies: 52,
    overlapping_exposed_companies: 14,
    sum_of_individual_exposures: 96,
    double_counting_avoided: 14,
    max_min_cascade_depth: 5,
    network_exposure_pct: 32.8,
    companies_with_unaffected_suppliers: 40,
    companies_without_unaffected_suppliers: 42,
    structural_resilience_pct: 48.78,
    max_vulnerability_among_exposed: 51.0,
  },
];

const NVDA_RESILIENCE: ResilienceSummaryData = {
  target_id: "nvda",
  target_name: "Nvidia",
  sector: "Technology",
  country: "United States",
  source_mode: "live_engine",
  total_direct_customers: 24,
  total_indirect_companies: 35,
  total_downstream_reachable: 59,
  maximum_cascade_depth: 4,
  pct_network_exposed: 23.6,
  companies_with_unaffected_suppliers: 26,
  companies_without_unaffected_suppliers: 33,
  structural_resilience_percentage: 44.07,
  tier_distribution: { "1": 24, "2": 20, "3": 10, "4": 5 },
  tier_with_unaffected_distribution: { "1": 10, "2": 10, "3": 4, "4": 2 },
  tier_without_unaffected_distribution: { "1": 14, "2": 10, "3": 6, "4": 3 },
  exposed_companies: Array.from({ length: 59 }, (_, idx) =>
    makeExposed(idx + 1, idx < 24 ? 1 : 2)
  ),
  assumptions: {},
};

const AMZN_RESILIENCE: ResilienceSummaryData = {
  ...NVDA_RESILIENCE,
  target_id: "amzn",
  target_name: "Amazon",
  total_direct_customers: 12,
  total_indirect_companies: 13,
  total_downstream_reachable: 25,
  exposed_companies: Array.from({ length: 25 }, (_, idx) =>
    makeExposed(idx + 101, idx < 12 ? 1 : 2)
  ),
};

describe("Scenario Intelligence & Structural Resilience refinement", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(sccsApi, "getRecommendedScenarios").mockResolvedValue(
      envelope([
        {
          recommendation_rank: 1,
          scenario_id: "scen_amzn_msft",
          selection_strategy: "Cloud providers",
          target_supplier_ids: "amzn;msft",
          target_supplier_names: "Amazon; Microsoft",
          num_targets: 2,
          mean_target_criticality: 66.5,
          total_unique_exposed: 82,
          overlapping_exposed_count: 14,
          maximum_cascade_depth: 5,
          structural_resilience_pct: 48.78,
          recommendation_reason: "Shared downstream dependency",
        },
      ])
    );

    vi.spyOn(sccsApi, "compareScenarios").mockImplementation(async (params) => {
      const items = params?.scenario_type
        ? SCENARIO_ITEMS.filter((item) => item.scenario_type === params.scenario_type)
        : SCENARIO_ITEMS;
      return envelope(items);
    });

    vi.spyOn(sccsApi, "getCompanies").mockResolvedValue(envelope([]));
    vi.spyOn(sccsApi, "getCompanyResilience").mockImplementation(async (companyId) => {
      return envelope(companyId === "amzn" ? AMZN_RESILIENCE : NVDA_RESILIENCE);
    });
  });

  it("renders Scenario Intelligence with only All/Multi filter, KPI cards, comparison chart with Table View, and workbench launch", async () => {
    const onRunScenario = vi.fn();
    render(<ScenarioIntelligenceView onRunRecommendedScenario={onRunScenario} />);

    await screen.findByText("Unique combined exposure vs. overlapping exposure");

    const filterGroup = screen.getByRole("group", { name: "Scenario type filter" });
    expect(within(filterGroup).getByRole("button", { name: "All" })).toBeInTheDocument();
    expect(within(filterGroup).getByRole("button", { name: "Multi" })).toBeInTheDocument();
    expect(within(filterGroup).queryByRole("button", { name: /Single/i })).not.toBeInTheDocument();

    expect(screen.queryByText(/Structural scope boundary/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Recommended compound scenarios/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Full Scenario Comparison Ledger/i)).not.toBeInTheDocument();

    expect(screen.getByText("Curated scenarios")).toBeInTheDocument();
    expect(screen.getByText("Compared scenarios")).toBeInTheDocument();
    expect(screen.getByText("Peak unique exposure")).toBeInTheDocument();
    expect(screen.getByText("Peak multi-source overlap")).toBeInTheDocument();

    fireEvent.click(within(filterGroup).getByRole("button", { name: "Multi" }));
    await waitFor(() => {
      expect(screen.queryByText("Nvidia (single)")).not.toBeInTheDocument();
    });
    expect(screen.getByText("Amazon; Microsoft (multi)")).toBeInTheDocument();

    // Chart Table View works and preserves launching in Simulation Workbench
    fireEvent.click(screen.getByRole("button", { name: "Table view" }));
    fireEvent.click(screen.getByRole("button", { name: "Amazon; Microsoft (multi)" }));
    expect(onRunScenario).toHaveBeenCalledWith(["amzn", "msft"], "scen_amzn_msft");
  });

  it("paginates Structural Resilience audit table at 10 per page across all 59 companies and resets on benchmark switch", async () => {
    render(<ResilienceAnalysisView onInspectCompany={() => {}} />);

    const auditSection = await screen.findByRole("region", {
      name: "Exposed Companies & Unaffected Supplier Audit",
    });
    expect(within(auditSection).getByText("Showing 1–10 of 59 companies")).toBeInTheDocument();
    expect(within(auditSection).getAllByRole("row").slice(1)).toHaveLength(10);
    expect(within(auditSection).getByRole("button", { name: "Previous" })).toBeDisabled();

    fireEvent.click(within(auditSection).getByRole("button", { name: "Next" }));
    expect(within(auditSection).getByText("Showing 11–20 of 59 companies")).toBeInTheDocument();
    expect(within(auditSection).getByText("Resilience Firm 11")).toBeInTheDocument();

    fireEvent.click(within(auditSection).getByRole("button", { name: "Page 6" }));
    expect(within(auditSection).getByText("Showing 51–59 of 59 companies")).toBeInTheDocument();
    expect(within(auditSection).getAllByRole("row").slice(1)).toHaveLength(9);
    expect(within(auditSection).getByRole("button", { name: "Next" })).toBeDisabled();

    // Switching benchmark resets pagination to page 1 cleanly
    fireEvent.click(screen.getByRole("button", { name: "Amazon" }));
    await waitFor(() => {
      const updated = screen.getByRole("region", {
        name: "Exposed Companies & Unaffected Supplier Audit",
      });
      expect(within(updated).getByText("Showing 1–10 of 25 companies")).toBeInTheDocument();
    });
  });
});
