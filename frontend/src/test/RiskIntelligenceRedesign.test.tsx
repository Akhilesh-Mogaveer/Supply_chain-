import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RiskIntelligenceView } from "../components/views/RiskIntelligenceView";

function envelope<T>(data: T) {
  return { success: true, message: "ok", data, meta: {} };
}

function makeRiskMockFetch() {
  const critList = [
    {
      criticality_rank: 1,
      company_id: "nvda",
      company_name: "Nvidia",
      sector: "ai",
      country: "USA",
      out_degree: 15,
      in_degree: 6,
      betweenness_centrality: 0.004745,
      pagerank_upstream_influence: 0.025,
      pagerank_downstream_dependency: 0.004,
      downstream_reachable_count: 59,
      downstream_reachability_pct: 23.6,
      max_cascade_depth: 4,
      non_resilient_downstream_count: 33,
      resilient_downstream_count: 26,
      downstream_resilience_pct: 44.07,
      supplier_criticality_score: 78.87,
      criticality_category: "Critical",
      criticality_explanation: "Supplies 15 direct customers and reaches 59 downstream firms.",
    },
    {
      criticality_rank: 2,
      company_id: "tsm",
      company_name: "TSMC",
      sector: "semis",
      country: "Taiwan",
      out_degree: 10,
      in_degree: 1,
      betweenness_centrality: 0.011,
      pagerank_upstream_influence: 0.019,
      pagerank_downstream_dependency: 0.002,
      downstream_reachable_count: 42,
      downstream_reachability_pct: 16.8,
      max_cascade_depth: 3,
      non_resilient_downstream_count: 20,
      resilient_downstream_count: 22,
      downstream_resilience_pct: 52.38,
      supplier_criticality_score: 68.5,
      criticality_category: "Critical",
      criticality_explanation: "Foundry chokepoint serving top fabless designers.",
    },
  ];

  const vulnList = [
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
      vulnerability_explanation: "Single recorded direct supplier with full concentration.",
    },
  ];

  return vi.fn((urlInput: RequestInfo | URL) => {
    const url = String(urlInput);

    if (url.includes("/api/v1/risks/criticality/nvda")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              ...critList[0],
              downstream_reach_norm: 0.907,
              non_resilient_downstream_norm: 0.97,
              reverse_pagerank_norm: 0.748,
              betweenness_norm: 0.382,
              max_cascade_depth_norm: 0.667,
              contrib_downstream_reach: 27.23,
              contrib_non_resilient_downstream: 24.26,
              contrib_reverse_pagerank: 14.97,
              contrib_betweenness: 5.73,
              contrib_cascade_depth: 6.67,
              weights_used: {
                downstream_reach_norm: 0.3,
                non_resilient_downstream_norm: 0.25,
                reverse_pagerank_norm: 0.2,
                betweenness_norm: 0.15,
                max_cascade_depth_norm: 0.1,
              },
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/risks/criticality/tsm")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              ...critList[1],
              downstream_reach_norm: 0.7,
              non_resilient_downstream_norm: 0.65,
              reverse_pagerank_norm: 0.6,
              betweenness_norm: 0.9,
              max_cascade_depth_norm: 0.5,
              contrib_downstream_reach: 21.0,
              contrib_non_resilient_downstream: 16.25,
              contrib_reverse_pagerank: 12.0,
              contrib_betweenness: 13.5,
              contrib_cascade_depth: 5.75,
              weights_used: {
                downstream_reach_norm: 0.3,
                non_resilient_downstream_norm: 0.25,
                reverse_pagerank_norm: 0.2,
                betweenness_norm: 0.15,
                max_cascade_depth_norm: 0.1,
              },
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/risks/criticality")) {
      return Promise.resolve(new Response(JSON.stringify(envelope(critList)), { status: 200 }));
    }

    if (url.includes("/api/v1/risks/vulnerability/adbe")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              ...vulnList[0],
              contrib_unbuffered_exposure: 28.43,
              contrib_supplier_concentration: 25.0,
              contrib_upstream_exposure: 18.5,
              contrib_criticality_spillover: 6.0,
              recorded_suppliers: [],
              weights_used: {
                unbuffered_exposure_norm: 0.35,
                supplier_concentration_index: 0.25,
                upstream_exposure_norm: 0.2,
                criticality_norm: 0.2,
              },
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/risks/vulnerability")) {
      return Promise.resolve(new Response(JSON.stringify(envelope(vulnList)), { status: 200 }));
    }

    return Promise.reject(new Error(`Unhandled fetch: ${url}`));
  });
}

describe("Risk Intelligence Center Neo-Classical Redesign (Module 4)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders scope boundary, criticality ranking with formula, dynamic donut + factor decomposition, table view, and vulnerability view", async () => {
    vi.stubGlobal("fetch", makeRiskMockFetch());
    const onInspect = vi.fn();

    render(<RiskIntelligenceView onInspectCompany={onInspect} />);

    // Scope boundary
    const scope = await screen.findByRole("complementary", {
      name: "Structural Scope Boundary",
    });
    expect(within(scope).getByText(/equal-weight supplier concentration proxies/i)).toBeInTheDocument();

    // Criticality ranking panel with exact formula & bars
    const critPanel = screen.getByRole("region", { name: "Criticality Score Ranking" });
    expect(within(critPanel).getByText(/C_crit = 100 \*/i)).toBeInTheDocument();
    expect(within(critPanel).getByText("Nvidia")).toBeInTheDocument();

    // Default selected contribution panel (Nvidia) with exact backend weights & contributions
    await waitFor(() => {
      const contrib = screen.getByRole("region", { name: "Score Contributions: Nvidia" });
      expect(within(contrib).getByText(/78\.87\/100/i)).toBeInTheDocument();
      expect(within(contrib).getByText("27.23")).toBeInTheDocument();
      expect(within(contrib).getByText("24.26")).toBeInTheDocument();
      expect(within(contrib).getByText("14.97")).toBeInTheDocument();
      expect(within(contrib).getByText("5.73")).toBeInTheDocument();
      expect(within(contrib).getByText("6.67")).toBeInTheDocument();
    });

    // Clicking TSMC in ranking updates Score Contributions dynamically
    fireEvent.click(within(critPanel).getByRole("button", { name: /TSMC/i }));
    await waitFor(() => {
      const tsmcContrib = screen.getByRole("region", { name: "Score Contributions: TSMC" });
      expect(within(tsmcContrib).getByText("21.00")).toBeInTheDocument();
      expect(within(tsmcContrib).getByText("13.50")).toBeInTheDocument();
    });

    // Table view toggle inside Score Contributions
    const tsmcContrib = screen.getByRole("region", { name: "Score Contributions: TSMC" });
    fireEvent.click(within(tsmcContrib).getByRole("button", { name: /Table view/i }));
    expect(within(tsmcContrib).getByRole("table")).toBeInTheDocument();

    // Switch to Structural Vulnerability tab
    fireEvent.click(screen.getByRole("tab", { name: /Structural Vulnerability/i }));
    const vulnPanel = await screen.findByRole("region", {
      name: "Structural Vulnerability Ranking",
    });
    expect(within(vulnPanel).getByText(/V_struct = 100 \*/i)).toBeInTheDocument();

    await waitFor(() => {
      const adobeContrib = screen.getByRole("region", { name: "Score Contributions: Adobe" });
      expect(within(adobeContrib).getByText("28.43")).toBeInTheDocument();
      expect(within(adobeContrib).getByText("25.00")).toBeInTheDocument();
    });
  });
});
