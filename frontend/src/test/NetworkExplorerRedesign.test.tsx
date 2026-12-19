import { useState } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NetworkExplorerView } from "../components/views/NetworkExplorerView";

function envelope<T>(data: T, meta: Record<string, unknown> = {}) {
  return { success: true, message: "ok", data, meta };
}

function makeNetworkExplorerMockFetch() {
  const companies = Array.from({ length: 25 }, (_, i) => {
    const roles = [
      "Critical Intermediary Chokepoint",
      "Major Upstream Source Hub",
      "Dual Hub & Intermediary",
      "Upstream Vendor",
      "Downstream Customer",
      "Major Supplier / Distributor",
      "Major Consumer / Integrator",
      "Major Downstream Sink Hub",
      "Balanced Node",
      "Isolated Firm",
    ];
    return {
      company_id: i === 0 ? "nvda" : `comp_${i + 1}`,
      company_name: i === 0 ? "Nvidia" : `Company ${i + 1}`,
      country: "USA",
      sector: i % 2 === 0 ? "ai" : "semis",
      segment: "Semiconductors",
      structural_role: roles[i % roles.length],
      in_degree: 6,
      out_degree: 15 - (i % 10),
      total_degree: 21,
      betweenness_centrality: 0.004745,
      supplier_criticality_score: i === 0 ? 78.87 : 65 - i,
      criticality_category: i < 3 ? "Critical" : i < 8 ? "High" : i < 15 ? "Moderate" : "Low",
      structural_vulnerability_score: 23.73,
      vulnerability_category: "Moderate",
    };
  });

  return vi.fn((urlInput: RequestInfo | URL) => {
    const url = String(urlInput);

    if (url.includes("/api/v1/network/summary")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              total_nodes: 250,
              total_edges: 445,
              is_directed: true,
              relationship_direction: "supplier_id -> customer_id",
              network_density: 0.00714859,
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
                  in_degree: 6,
                  out_degree: 15,
                  total_degree: 21,
                  betweenness_centrality: 0.004745,
                  criticality_score: 78.87,
                  criticality_category: "Critical",
                  vulnerability_score: 23.73,
                  vulnerability_category: "Moderate",
                },
                {
                  company_id: "comp_2",
                  company_name: "Company 2",
                  country: "USA",
                  sector: "semis",
                  segment: "Foundry",
                  in_degree: 1,
                  out_degree: 14,
                  total_degree: 15,
                  betweenness_centrality: 0.003,
                  criticality_score: 64.0,
                  criticality_category: "Critical",
                  vulnerability_score: 18.0,
                  vulnerability_category: "Low",
                },
              ],
              edges: [
                {
                  source_company_id: "comp_2",
                  target_company_id: "nvda",
                  relationship_direction: "supplier_to_customer",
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

    if (url.includes("/api/v1/companies/nvda")) {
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
              recorded_customers_count: 0,
              recorded_suppliers: [
                {
                  company_id: "comp_2",
                  company_name: "Company 2",
                  sector: "semis",
                  country: "USA",
                  segment: "Foundry",
                },
              ],
              recorded_customers: [],
              network_metrics: {
                in_degree: 6,
                out_degree: 15,
                total_degree: 21,
                in_degree_centrality: 0.02,
                out_degree_centrality: 0.06,
                betweenness_centrality: 0.004745,
                is_source: false,
                is_sink: false,
                is_isolated: false,
                component_id: "0",
                component_size: 184,
                structural_role: "Critical Intermediary Chokepoint",
              },
              risk_information: {
                supplier_criticality_score: 78.87,
                criticality_rank: 1,
                criticality_category: "Critical",
                criticality_explanation: "High reach chokepoint.",
                downstream_reachable_count: 59,
                downstream_reachability_pct: 23.6,
                max_cascade_depth: 4,
                structural_vulnerability_score: 23.73,
                vulnerability_rank: 50,
                vulnerability_category: "Moderate",
                vulnerability_explanation: "Multi-sourced in part.",
                supplier_concentration_index: 0.16,
                is_single_recorded_supplier: false,
                upstream_exposure_count: 10,
                unbuffered_exposure_count: 2,
              },
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/resilience/nvda")) {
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
              tier_distribution: {},
              tier_with_unaffected_distribution: {},
              tier_without_unaffected_distribution: {},
              exposed_companies: [],
              assumptions: {},
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/companies")) {
      const parsed = new URL(url, "http://127.0.0.1");
      const p = Number(parsed.searchParams.get("page") ?? "1");
      const ps = Number(parsed.searchParams.get("page_size") ?? "10");
      const searchQ = (parsed.searchParams.get("search") ?? "").toLowerCase();
      const sectorQ = parsed.searchParams.get("sector") ?? "";
      const filtered = companies.filter((c) => {
        const sOk = !sectorQ || c.sector === sectorQ;
        const qOk =
          !searchQ ||
          c.company_id.toLowerCase().includes(searchQ) ||
          c.company_name.toLowerCase().includes(searchQ);
        return sOk && qOk;
      });
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope(filtered.slice((p - 1) * ps, p * ps), {
              pagination: {
                page: p,
                page_size: ps,
                total_items: filtered.length,
                total_pages: Math.max(1, Math.ceil(filtered.length / ps)),
                has_next: p * ps < filtered.length,
                has_prev: p > 1,
              },
            })
          ),
          { status: 200 }
        )
      );
    }

    return Promise.reject(new Error(`Unhandled fetch: ${url}`));
  });
}

function StatefulExplorerHarness() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  return (
    <NetworkExplorerView
      selectedCompanyId={selectedId}
      onSelectCompany={setSelectedId}
      onSimulateCompany={vi.fn()}
    />
  );
}

describe("Network Explorer Neo-Classical Redesign (Module 2)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders filter bar, Directed Supply-Chain Topology, Network Overview, Network Insights, Company Directory, modal, and inspector", async () => {
    vi.stubGlobal("fetch", makeNetworkExplorerMockFetch());

    render(<StatefulExplorerHarness />);

    const overview = await screen.findByRole("region", { name: "Network Overview" });
    expect(within(overview).getByText("250")).toBeInTheDocument();
    expect(within(overview).getByText("445")).toBeInTheDocument();
    expect(within(overview).getByText("0.007149")).toBeInTheDocument();
    expect(within(overview).getByText("16")).toBeInTheDocument();
    expect(within(overview).getByText("184")).toBeInTheDocument();
    expect(within(overview).getByText("DAG")).toBeInTheDocument();

    const insights = screen.getByRole("region", { name: "Network Insights" });
    expect(within(insights).getByText(/Directed Acyclic Graph \(DAG\)/i)).toBeInTheDocument();
    expect(within(insights).getAllByText("1.78")).toHaveLength(2);
    expect(within(insights).getByText("Yes")).toBeInTheDocument();

    const filterBar = screen.getByRole("region", { name: "Network Filter Bar" });
    expect(within(filterBar).getByText(/250 nodes · 445 directed edges/i)).toBeInTheDocument();

    // Exact structural role preservation in Company Directory
    const directory = screen.getByRole("region", { name: "Company Directory & Adjacency Index" });
    await waitFor(() => {
      expect(within(directory).getByText("Nvidia")).toBeInTheDocument();
      expect(within(directory).getByText("Critical Intermediary Chokepoint")).toBeInTheDocument();
      expect(within(directory).getByText("Major Upstream Source Hub")).toBeInTheDocument();
      expect(within(directory).getByText("Dual Hub & Intermediary")).toBeInTheDocument();
    });

    // Search highlights graph nodes
    const searchInput = within(filterBar).getByLabelText(/Search companies by name or ID/i);
    fireEvent.change(searchInput, { target: { value: "Nvidia" } });
    expect(within(filterBar).getByText("1 highlighted")).toBeInTheDocument();
    fireEvent.change(searchInput, { target: { value: "" } });

    // Clicking company in directory opens inspector drawer while keeping Overview/Insights accessible
    await waitFor(() => {
      expect(within(directory).getByRole("button", { name: "Nvidia" })).toBeInTheDocument();
    });
    fireEvent.click(within(directory).getByRole("button", { name: "Nvidia" }));
    expect(
      await screen.findByRole("complementary", { name: /Company Intelligence Inspector Drawer/i })
    ).toBeInTheDocument();

    // Expand modal opens and closes cleanly
    fireEvent.click(screen.getByRole("button", { name: /Expand directed supply-chain topology modal/i }));
    expect(
      screen.getByRole("dialog", { name: /Expanded Directed Supply-Chain Topology/i })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Close expanded topology modal/i }));
    expect(
      screen.queryByRole("dialog", { name: /Expanded Directed Supply-Chain Topology/i })
    ).not.toBeInTheDocument();
  });
});
