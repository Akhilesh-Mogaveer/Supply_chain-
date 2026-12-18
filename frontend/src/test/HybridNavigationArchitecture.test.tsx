import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { DataEvidenceHubView } from "../components/views/DataEvidenceHubView";
import { GlobalSearchView } from "../components/views/GlobalSearchView";
import { IntelligenceHubView } from "../components/views/IntelligenceHubView";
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

  it("preserves all 23 existing module routes alongside 5 hub routes", () => {
    expect(NAV_ROUTES).toHaveLength(23);
    expect(HUB_ROUTES).toHaveLength(5);
    expect(ALL_ROUTES).toHaveLength(28);
    expect(SIDEBAR_DESTINATIONS).toHaveLength(7);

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
    expect(getSidebarDestinationForTab("validation")).toBe("nav_validation");
    expect(getSidebarDestinationForTab("op_quality")).toBe("nav_operational");
    expect(getSidebarDestinationForTab("comb_traceability")).toBe("nav_combined");
    expect(getSidebarDestinationForTab("hub_data_evidence")).toBe("nav_data_evidence");
  });

  it("renders three-level Command Sidebar (HOME / INTELLIGENCE / TOOLS), auto-expands active route, and removes Overview landing button", async () => {
    window.history.replaceState(null, "", "#/structural/resilience");
    render(<App />);

    const primaryNav = await screen.findByRole("navigation", { name: /Primary Destinations/i });
    expect(within(primaryNav).getByRole("group", { name: "HOME" })).toBeInTheDocument();
    expect(within(primaryNav).getByRole("group", { name: "INTELLIGENCE" })).toBeInTheDocument();
    expect(within(primaryNav).getByRole("group", { name: "TOOLS" })).toBeInTheDocument();

    // All 7 core destinations exist
    for (const label of [
      "Executive Dashboard",
      "Structural Intelligence",
      "Operational Intelligence",
      "Combined Intelligence",
      "Global Search",
      "Data & Evidence",
      "Model Validation",
    ]) {
      expect(within(primaryNav).getByRole("button", { name: label })).toBeInTheDocument();
    }

    // Active route category is auto-expanded and active item marked
    const structuralRegion = within(primaryNav).getByRole("region", {
      name: "Structural Intelligence modules",
    });
    expect(within(structuralRegion).getByRole("button", { name: "Structural Resilience" })).toHaveAttribute(
      "aria-current",
      "page"
    );

    // Fixed compact System Status footer, no redundant Overview landing button
    const statusFooter = screen.getByRole("contentinfo", { name: /System Status/i });
    expect(within(statusFooter).getByText(/System Status/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Overview landing/i })).not.toBeInTheDocument();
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
    fireEvent.focus(within(primaryNav).getByRole("button", { name: "Model Validation" }));
    expect(screen.getByRole("tooltip")).toHaveTextContent("Model Validation");

    // Press Ctrl+K to open global quick search modal
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const dialog = await screen.findByRole("dialog", { name: /Command Module Search/i });
    const paletteInput = within(dialog).getByLabelText(/Jump to any SCCS module or route/i);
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
    expect(opHeadings).toHaveLength(9);
    expect(opHeadings.slice(0, 4)).toEqual([
      "Operational Overview",
      "Supplier Relationship Explorer",
      "Operational Simulation",
      "Operational Impact Dashboard",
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
      "Evidence Traceability",
    ]);
  });

  it("searches all 23 modules client-side in Global Search without unsupported API calls and navigates on click", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const onNavigateTab = vi.fn();

    render(<GlobalSearchView onNavigateTab={onNavigateTab} />);

    expect(screen.getByText(/23 of 23 modules/i)).toBeInTheDocument();
    const input = screen.getByLabelText(/Search all 23 SCCS modules/i);

    fireEvent.change(input, { target: { value: "scarcity" } });
    expect(screen.getByText(/1 of 23 modules/i)).toBeInTheDocument();
    expect(screen.getByText("Component Alternative Scarcity")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Open Component Alternative Scarcity/i }));
    expect(onNavigateTab).toHaveBeenCalledWith("comb_components");

    fireEvent.click(screen.getByRole("button", { name: /Clear search query/i }));
    expect(screen.getByText(/23 of 23 modules/i)).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "zzzz-no-module" } });
    expect(screen.getByText(/No SCCS modules match/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("provides direct navigation from Data & Evidence hub to Evidence & Data Quality and Evidence Traceability", async () => {
    const onNavigateTab = vi.fn();
    render(<DataEvidenceHubView onNavigateTab={onNavigateTab} />);

    await waitFor(() => {
      expect(screen.getByText("265")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Open Evidence & Data Quality/i }));
    expect(onNavigateTab).toHaveBeenCalledWith("op_quality");

    fireEvent.click(screen.getByRole("button", { name: /Open Evidence Traceability/i }));
    expect(onNavigateTab).toHaveBeenCalledWith("comb_traceability");
  });

  it("supports direct URL hash loading, breadcrumb navigation, and browser back/forward history", async () => {
    // Simulate direct URL load / browser refresh onto a child route
    window.history.replaceState(null, "", "#/structural/scenarios");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Scenario Intelligence" })).toBeInTheDocument();
    });

    const breadcrumb = screen.getByRole("navigation", { name: /Breadcrumb/i });
    expect(within(breadcrumb).getByRole("button", { name: "Executive Dashboard" })).toBeInTheDocument();
    expect(within(breadcrumb).getByRole("button", { name: "Structural Intelligence" })).toBeInTheDocument();
    expect(within(breadcrumb).getByText("Scenario Intelligence")).toBeInTheDocument();

    // Navigate via Global Search sidebar destination -> /search
    const primaryNav = screen.getByRole("navigation", { name: /Primary Destinations/i });
    fireEvent.click(within(primaryNav).getByRole("button", { name: "Global Search" }));

    await waitFor(() => {
      expect(window.location.hash).toBe("#/search");
      expect(screen.getByRole("heading", { name: "Global Search" })).toBeInTheDocument();
    });

    // Simulate browser Back event back to #/structural/scenarios
    window.history.replaceState(null, "", "#/structural/scenarios");
    fireEvent(window, new Event("hashchange"));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Scenario Intelligence" })).toBeInTheDocument();
    });
  });
});
