import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { IntelligenceHubView } from "../components/views/IntelligenceHubView";
import { NetworkExplorerView } from "../components/views/NetworkExplorerView";
import {
  ALL_ROUTES,
  HUB_ROUTES,
  NAV_ROUTES,
  SIDEBAR_DESTINATIONS,
  findRouteByPath,
  getSidebarDestinationForTab,
} from "../navigation/routes";

vi.mock("three", () => ({
  WebGLRenderer: class {},
}));

function mockMinimalApi(urlInput: RequestInfo | URL) {
  const url = String(urlInput);
  if (url.endsWith("/api/v1/health")) {
    return Promise.resolve(
      new Response(
        JSON.stringify({
          success: true,
          message: "ok",
          data: {
            status: "healthy",
            app_name: "SCCS API",
            app_version: "0.7.0",
            environment: "test",
            engine_available: true,
            datasets_available: true,
            master_graph_nodes: 250,
            master_graph_edges: 445,
          },
          meta: {},
        }),
        { status: 200 }
      )
    );
  }
  if (url.endsWith("/api/v1/network/summary")) {
    return Promise.resolve(
      new Response(
        JSON.stringify({
          success: true,
          message: "ok",
          data: {
            total_nodes: 250,
            total_edges: 445,
            is_directed: true,
            relationship_direction: "supplier -> customer",
            network_density: 0.007149,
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
          },
          meta: {},
        }),
        { status: 200 }
      )
    );
  }
  if (url.includes("/api/v1/operational/overview")) {
    return Promise.resolve(
      new Response(
        JSON.stringify({
          success: true,
          message: "ok",
          data: {
            pilot_company_count: 30,
            target_pilot_company_count: 30,
            data_quality: {
              overall_status: "valid",
              total_validation_errors: 0,
            },
            scenario_consistency: {
              is_valid: true,
              validation_status: "valid",
              checked_at: "2026-01-01",
            },
            physical_inventory_availability: {
              real_usable_record_count: 0,
              status: "unavailable_in_real_data",
            },
            supplier_capacity_availability: {
              real_usable_record_count: 0,
              status: "unavailable_in_real_data",
            },
            buyer_demand_availability: {
              real_usable_record_count: 0,
              status: "unavailable_in_real_data",
            },
            relationship_evidence_counts: {
              disclosed_count: 7,
              candidate_count: 39,
              scenario_only_count: 5,
            },
            industry_breakdown: [],
            provenance_notes: [],
          },
          meta: {},
        }),
        { status: 200 }
      )
    );
  }
  if (url.includes("/api/v1/combined/overview")) {
    return Promise.resolve(
      new Response(
        JSON.stringify({
          success: true,
          message: "ok",
          data: {
            total_reconciled_entities: 265,
            mapping_status_counts: { matched: 15 },
            scenario_consistency_valid: true,
            classification_counts: {},
            highlights: [],
          },
          meta: {},
        }),
        { status: 200 }
      )
    );
  }
  if (url.includes("/api/v1/resilience/summary") || url.includes("/api/v1/resilience/")) {
    return Promise.resolve(
      new Response(
        JSON.stringify({
          success: true,
          message: "ok",
          data: {
            target_id: "nvda",
            target_name: "Nvidia",
            sector: "Semiconductors",
            source_mode: "real_time_bfs",
            total_direct_customers: 15,
            total_indirect_companies: 44,
            total_downstream_reachable: 59,
            pct_network_exposed: 23.6,
            maximum_cascade_depth: 4,
            companies_with_unaffected_suppliers: 26,
            companies_without_unaffected_suppliers: 33,
            structural_resilience_percentage: 44.1,
            tier_distribution: { "1": 15 },
            tier_with_unaffected_distribution: { "1": 7 },
            tier_without_unaffected_distribution: { "1": 8 },
            exposed_companies: [],
            unaffected_supplier_count_distribution: {},
          },
          meta: {},
        }),
        { status: 200 }
      )
    );
  }
  if (url.includes("/api/v1/network/graph")) {
    return Promise.resolve(
      new Response(
        JSON.stringify({
          success: true,
          message: "ok",
          data: {
            nodes: [],
            edges: [],
            total_graph_nodes: 250,
            total_graph_edges: 445,
            returned_nodes: 0,
            returned_edges: 0,
          },
          meta: {},
        }),
        { status: 200 }
      )
    );
  }
  if (url.includes("/api/v1/validation/summary")) {
    return Promise.resolve(
      new Response(
        JSON.stringify({
          success: true,
          message: "ok",
          data: {
            metadata: {},
            criticality_sensitivity_summary: [],
            ranking_stability_highlights: {},
            concentration_metric_validation: {},
            vulnerability_validation: {},
            scenario_recommendation_validation: {},
            synthetic_robustness_summary: {
              total_cases: 10,
              passed_cases: 10,
              all_passed: true,
            },
          },
          meta: {},
        }),
        { status: 200 }
      )
    );
  }
  return Promise.resolve(
    new Response(
      JSON.stringify({
        success: true,
        message: "ok",
        data: [],
        meta: {},
      }),
      { status: 200 }
    )
  );
}

describe("7-Destination Minimal Hybrid Navigation Architecture", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
    vi.stubGlobal("fetch", vi.fn(mockMinimalApi));
  });

  it("preserves all 16 streamlined intelligence module routes alongside 3 hub routes", () => {
    expect(NAV_ROUTES).toHaveLength(16);
    expect(HUB_ROUTES).toHaveLength(3);
    expect(ALL_ROUTES).toHaveLength(19);
    expect(SIDEBAR_DESTINATIONS).toHaveLength(4);

    for (const route of NAV_ROUTES) {
      const matched = findRouteByPath(`#${route.path}`);
      expect(matched?.id).toBe(route.id);
    }
    for (const hub of HUB_ROUTES) {
      const matched = findRouteByPath(`#${hub.path}`);
      expect(matched?.id).toBe(hub.id);
    }

    expect(getSidebarDestinationForTab("network")).toBe("nav_structural");
    expect(getSidebarDestinationForTab("op_simulation")).toBe("nav_operational");
    expect(getSidebarDestinationForTab("comb_compare")).toBe("nav_combined");
    expect(findRouteByPath("#/operational/quality")).toBeUndefined();
    expect(findRouteByPath("#/operational/industries")?.id).toBe("op_overview");
    expect(findRouteByPath("#/operational/companies")?.id).toBe("op_overview");
    expect(findRouteByPath("#/operational/catalog")?.id).toBe("op_overview");
    expect(findRouteByPath("#/operational/impact")?.id).toBe("op_simulation");
    expect(findRouteByPath("#/combined/traceability")).toBeUndefined();
    expect(findRouteByPath("#/search")).toBeUndefined();
    expect(findRouteByPath("#/data-evidence")).toBeUndefined();
    expect(findRouteByPath("#/structural/validation")).toBeUndefined();
  });

  it("renders streamlined two-level Command Sidebar (HOME / INTELLIGENCE), auto-expands active route, and omits TOOLS destinations", async () => {
    window.history.replaceState(null, "", "#/structural/resilience");
    render(<App />);

    const primaryNav = await screen.findByRole("navigation", { name: /Primary Destinations/i });
    expect(within(primaryNav).getByRole("group", { name: "HOME" })).toBeInTheDocument();
    expect(within(primaryNav).getByRole("group", { name: "INTELLIGENCE" })).toBeInTheDocument();
    expect(within(primaryNav).queryByRole("group", { name: "TOOLS" })).not.toBeInTheDocument();

    // All 4 focused destinations exist
    for (const label of [
      "Executive Dashboard",
      "Structural Intelligence",
      "Operational Intelligence",
      "Combined Intelligence",
    ]) {
      expect(within(primaryNav).getByRole("button", { name: label })).toBeInTheDocument();
    }

    // Removed TOOLS destinations do not exist
    for (const removed of ["Global Search", "Data & Evidence", "Model Validation"]) {
      expect(within(primaryNav).queryByRole("button", { name: removed })).not.toBeInTheDocument();
    }

    // Active route category is auto-expanded and active item marked
    const structuralRegion = within(primaryNav).getByRole("region", {
      name: "Structural Intelligence modules",
    });
    expect(within(structuralRegion).getByRole("button", { name: "Structural Resilience" })).toHaveAttribute(
      "aria-current",
      "page"
    );

    // Bottom Home button replaces removed System Status card and returns to landing page
    expect(screen.queryByText(/System Status/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/250 nodes · 445 edges/i)).not.toBeInTheDocument();
    const sidebarFooter = screen.getByRole("contentinfo", { name: /Sidebar Footer/i });
    const homeBtn = within(sidebarFooter).getByRole("button", { name: /^Home$/i });
    expect(homeBtn).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Overview landing/i })).not.toBeInTheDocument();

    fireEvent.click(homeBtn);
    await waitFor(() => {
      expect(window.location.hash).toBe("");
      expect(screen.getByRole("button", { name: /Explore the Platform/i })).toBeInTheDocument();
    });
  });

  it("supports compact icon-only mode (~68px) with tooltips and Ctrl+K / Cmd+K quick module search", async () => {
    window.history.replaceState(null, "", "#/structural/executive");
    render(<App />);

    const aside = await screen.findByRole("complementary", {
      name: /Primary Console Navigation/i,
    });
    expect(aside).toHaveAttribute("data-compact", "false");

    // Toggle compact mode
    fireEvent.click(screen.getByRole("button", { name: /Collapse sidebar/i }));
    expect(aside).toHaveAttribute("data-compact", "true");

    // Focusing an icon shows HUD tooltip in compact mode
    const primaryNav = within(aside).getByRole("navigation", { name: /Primary Destinations/i });
    fireEvent.focus(within(primaryNav).getByRole("button", { name: "Combined Intelligence" }));
    expect(screen.getByRole("tooltip")).toHaveTextContent("Combined Intelligence");

    // Press Ctrl+K to open global quick search modal
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const dialog = await screen.findByRole("dialog", { name: /Command Module Search/i });
    const paletteInput = within(dialog).getByLabelText(/Jump to any Supply Chain Atlas module or route/i);
    fireEvent.change(paletteInput, { target: { value: "resilience" } });
    fireEvent.keyDown(paletteInput, { key: "Enter" });

    await waitFor(() => {
      expect(window.location.hash).toBe("#/structural/resilience");
      expect(screen.getByRole("heading", { name: "Structural Resilience" })).toBeInTheDocument();
    });
  });

  it("presents essential tools ahead of specialized tools across all three intelligence hubs", () => {
    const onNavigateTab = vi.fn();

    const { rerender } = render(
      <IntelligenceHubView
        section="structural"
        health={null}
        summary={null}
        onNavigateTab={onNavigateTab}
      />
    );
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual([
      "Network Explorer",
      "Simulation Workbench",
      "Risk Intelligence Center",
      "Scenario Intelligence",
      "Structural Resilience",
      "Company Inspector",
    ]);

    rerender(
      <IntelligenceHubView
        section="operational"
        health={null}
        summary={null}
        onNavigateTab={onNavigateTab}
      />
    );
    const opHeadings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(opHeadings).toEqual([
      "Operational Overview",
      "Supplier Relationship Explorer",
      "Operational Simulation",
      "Alternative Supplier Workbench",
    ]);

    rerender(
      <IntelligenceHubView
        section="combined"
        health={null}
        summary={null}
        onNavigateTab={onNavigateTab}
      />
    );
    const combHeadings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(combHeadings).toEqual([
      "Combined Intelligence Overview",
      "Structural vs Operational Exposure",
      "Company Comparison",
      "Component Alternative Scarcity",
      "Entity Mapping Explorer",
    ]);
  });

  it("supports direct URL hash loading, consistent minimal header across routes, and browser back/forward history", async () => {
    window.history.replaceState(null, "", "#/structural/scenarios");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Scenario Intelligence" })).toBeInTheDocument();
    });

    const header = screen.getByRole("banner");
    expect(within(header).queryByRole("navigation", { name: /Breadcrumb/i })).not.toBeInTheDocument();
    expect(within(header).queryByText(/\/structural\/scenarios/i)).not.toBeInTheDocument();
    expect(within(header).queryByText(/Master graph/i)).not.toBeInTheDocument();
    expect(
      within(header).getByText(/Phase 5 curated multi-disruption strategies & consistent comparison/i)
    ).toBeInTheDocument();
    expect(
      within(header).getByRole("button", { name: /Open global command search/i })
    ).toBeInTheDocument();

    // Navigate via Operational Intelligence sidebar destination -> /operational
    const primaryNav = screen.getByRole("navigation", { name: /Primary Destinations/i });
    fireEvent.click(within(primaryNav).getByRole("button", { name: "Operational Intelligence" }));

    await waitFor(() => {
      expect(window.location.hash).toBe("#/operational");
      expect(within(header).getByRole("heading", { name: "Operational Intelligence" })).toBeInTheDocument();
      expect(
        within(header).getByText(/Four-industry pilot registries/i)
      ).toBeInTheDocument();
    });

    // Simulate browser Back event back to #/structural/scenarios
    window.history.replaceState(null, "", "#/structural/scenarios");
    fireEvent(window, new Event("hashchange"));

    await waitFor(() => {
      expect(
        within(header).getByRole("heading", { name: "Scenario Intelligence" })
      ).toBeInTheDocument();
    });
  });

  it("paginates Network Explorer Company Directory at 10 entries per page and resets to page 1 on sort/filter", async () => {
    const requestedUrls: string[] = [];
    const allCompanies = Array.from({ length: 25 }, (_, i) => ({
      company_id: `comp_${i + 1}`,
      company_name: `Firm ${i + 1}`,
      country: "USA",
      sector: "ai",
      segment: "Semiconductors",
      structural_role: "Supplier",
      in_degree: 1,
      out_degree: 25 - i,
      supplier_criticality_score: 80 - i,
      criticality_category: "High",
      structural_vulnerability_score: 20,
      vulnerability_category: "Moderate",
      betweenness_centrality: 0.01,
    }));

    vi.stubGlobal(
      "fetch",
      vi.fn((urlInput: RequestInfo | URL) => {
        const url = String(urlInput);
        requestedUrls.push(url);
        if (url.includes("/api/v1/network/graph")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                success: true,
                message: "ok",
                data: {
                  nodes: [{ company_id: "comp_1", company_name: "Firm 1", country: "USA", sector: "ai", segment: "Semis", in_degree: 1, out_degree: 25, total_degree: 26, betweenness_centrality: 0.01, criticality_score: 80, criticality_category: "High", vulnerability_score: 20, vulnerability_category: "Moderate" }],
                  edges: [],
                  total_graph_nodes: 250,
                  total_graph_edges: 445,
                  returned_nodes: 1,
                  returned_edges: 0,
                },
                meta: {},
              }),
              { status: 200 }
            )
          );
        }
        if (url.includes("/api/v1/companies")) {
          const parsed = new URL(url, "http://127.0.0.1");
          const p = Number(parsed.searchParams.get("page") ?? "1");
          const ps = Number(parsed.searchParams.get("page_size") ?? "10");
          const slice = allCompanies.slice((p - 1) * ps, p * ps);
          return Promise.resolve(
            new Response(
              JSON.stringify({
                success: true,
                message: "ok",
                data: slice,
                meta: {
                  pagination: {
                    page: p,
                    page_size: ps,
                    total_items: allCompanies.length,
                    total_pages: Math.ceil(allCompanies.length / ps),
                    has_next: p * ps < allCompanies.length,
                    has_prev: p > 1,
                  },
                },
              }),
              { status: 200 }
            )
          );
        }
        return mockMinimalApi(urlInput);
      })
    );

    render(
      <NetworkExplorerView
        selectedCompanyId={null}
        onSelectCompany={vi.fn()}
        onSimulateCompany={vi.fn()}
      />
    );

    const directory = screen.getByRole("region", { name: /Company Directory & Adjacency Index/i });
    await waitFor(() => {
      expect(within(directory).getByText("Showing 1–10 of 25 companies")).toBeInTheDocument();
      expect(within(directory).getByText("Page 1 / 3")).toBeInTheDocument();
    });
    expect(within(directory).getAllByRole("row")).toHaveLength(11); // 1 header + 10 companies
    expect(within(directory).getByText("Firm 1")).toBeInTheDocument();
    expect(within(directory).getByText("Firm 10")).toBeInTheDocument();
    expect(within(directory).queryByText("Firm 11")).not.toBeInTheDocument();
    expect(requestedUrls.some((u) => u.includes("page_size=10"))).toBe(true);

    // Next -> Page 2 (entries 11-20)
    fireEvent.click(within(directory).getByRole("button", { name: "Next" }));
    await waitFor(() => {
      expect(within(directory).getByText("Showing 11–20 of 25 companies")).toBeInTheDocument();
      expect(within(directory).getByText("Page 2 / 3")).toBeInTheDocument();
    });
    expect(within(directory).getByText("Firm 11")).toBeInTheDocument();
    expect(within(directory).getByText("Firm 20")).toBeInTheDocument();
    expect(within(directory).queryByText("Firm 1")).not.toBeInTheDocument();

    // Sort resets page back to 1
    fireEvent.change(screen.getByLabelText(/Sort company directory/i), {
      target: { value: "company_name" },
    });
    await waitFor(() => {
      expect(within(directory).getByText("Page 1 / 3")).toBeInTheDocument();
    });
  });
});
