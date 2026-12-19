import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import {
  AUTO_SPIN_RAD_PER_MS,
  CLOUD_DRIFT_RAD_PER_MS,
  INITIAL_GLOBE_ROTATION_Y,
  createInitialGlobeMotionState,
  stepGlobeMotion,
} from "../components/landing/globeMotion";
import { LandingPage } from "../components/views/LandingPage";

function envelope<T>(data: T) {
  return { success: true, message: "ok", data, meta: {} };
}

describe("Globe automatic rotation kinematics", () => {
  it("rotates Earth continuously for 5+ seconds without cursor movement and drives clouds independently", () => {
    const state = createInitialGlobeMotionState();
    let rotY = INITIAL_GLOBE_ROTATION_Y;
    const frames = 315; // 315 * 16ms = 5040ms

    for (let i = 0; i < frames; i += 1) {
      const prevRotY = rotY;
      const step = stepGlobeMotion(state, {
        dtMs: 16,
        isDragging: false,
        reducedMotion: false,
        pointerOffset: { x: 0, y: 0 },
      });
      rotY += (step.targetRotationY - rotY) * step.blendFactor;
      expect(rotY).toBeGreaterThan(prevRotY);
    }

    expect(state.autoSpinAngle).toBeCloseTo(frames * 16 * AUTO_SPIN_RAD_PER_MS, 5);
    expect(state.cloudDriftAngle).toBeCloseTo(frames * 16 * CLOUD_DRIFT_RAD_PER_MS, 5);
    expect(state.cloudDriftAngle).not.toBeCloseTo(state.autoSpinAngle, 5);
    expect(rotY - INITIAL_GLOBE_ROTATION_Y).toBeGreaterThan(0.9);
  });

  it("allows manual drag rotation and smoothly returns to automatic rotation without resetting", () => {
    const state = createInitialGlobeMotionState();

    // Dragging pauses autoSpinBlend while preserving manual drag offset
    state.manualRotOffsetY = 0.75;
    state.manualRotOffsetX = 0.2;
    const duringDrag = stepGlobeMotion(state, {
      dtMs: 16,
      isDragging: true,
      reducedMotion: false,
      pointerOffset: { x: 0, y: 0 },
    });
    expect(duringDrag.targetRotationY).toBeGreaterThan(INITIAL_GLOBE_ROTATION_Y + 0.7);
    expect(state.autoSpinBlend).toBeLessThan(1);

    const angleBeforeRelease = state.autoSpinAngle;
    // After release, autoSpinBlend recovers and continuous rotation resumes from dragged offset
    for (let i = 0; i < 60; i += 1) {
      stepGlobeMotion(state, {
        dtMs: 16,
        isDragging: false,
        reducedMotion: false,
        pointerOffset: { x: 0, y: 0 },
      });
    }
    expect(state.manualRotOffsetY).toBeGreaterThanOrEqual(0.75);
    expect(state.autoSpinBlend).toBeGreaterThan(0.9);
    expect(state.autoSpinAngle).toBeGreaterThan(angleBeforeRelease);
  });

  it("reduces motion intensity (disables cursor tilt & slows spin) when prefers-reduced-motion is enabled", () => {
    const state = createInitialGlobeMotionState();
    const step = stepGlobeMotion(state, {
      dtMs: 32,
      isDragging: false,
      reducedMotion: true,
      pointerOffset: { x: 0.8, y: -0.5 },
    });
    expect(state.smoothCursorY).toBe(0);
    expect(state.smoothCursorX).toBe(0);
    expect(state.autoSpinAngle).toBeCloseTo(32 * AUTO_SPIN_RAD_PER_MS * 0.75, 6);
    expect(step.targetRotationY).toBeCloseTo(INITIAL_GLOBE_ROTATION_Y + state.autoSpinAngle, 6);
  });
});

describe("Redesigned SCCS Landing Page lower sections", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
    vi.restoreAllMocks();
  });

  it("supports interactive 4-stage methodology selection and clearly marks illustrative vs real mode", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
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
              assumptions: {},
            })
          ),
          { status: 200 }
        )
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const onEnterConsole = vi.fn();
    render(
      <LandingPage
        health={null}
        summary={null}
        onEnterConsole={onEnterConsole}
      />
    );

    expect(
      screen.getByRole("heading", { name: /How SupplySight Models Disruption Propagation/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Illustrative methodology scenario only/i)).toBeInTheDocument();

    // Stage 01 active initially
    expect(screen.getByText(/Stage 01 — Isolate Disrupted Supplier/i)).toBeInTheDocument();

    // Click Stage 02 card
    fireEvent.click(screen.getByRole("button", { name: /Traverse Direct Tier 1 Links/i }));
    expect(screen.getByText(/Stage 02 — Traverse Direct Tier 1 Links/i)).toBeInTheDocument();
    expect(screen.getByText(/Tier 1 direct \(d = 1\): T1a, T1b/i)).toBeInTheDocument();

    // Click Stage 03 progress indicator
    fireEvent.click(screen.getByRole("button", { name: /03\s*Cascade/i }));
    expect(screen.getByText(/Stage 03 — Propagate Indirect Cascades/i)).toBeInTheDocument();

    // Click Stage 04 card
    fireEvent.click(screen.getByRole("button", { name: /Audit Unaffected Suppliers/i }));
    expect(screen.getByText(/Stage 04 — Audit Unaffected Suppliers/i)).toBeInTheDocument();
    expect(screen.getByText(/Has Ext outside set/i)).toBeInTheDocument();
    expect(screen.getByText(/0 outside suppliers/i)).toBeInTheDocument();

    // Switch to Real Network Data demonstration
    fireEvent.click(screen.getByRole("button", { name: /Real Network Data/i }));
    await waitFor(() => {
      expect(screen.getByText(/44\.07%/i)).toBeInTheDocument();
      expect(screen.getByText(/250 \/ 445/i)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("renders all 8 intelligence modules, Launch Full Console CTA, and Structural Scope Boundary", () => {
    const onEnterConsole = vi.fn();
    render(
      <LandingPage
        health={null}
        summary={null}
        onEnterConsole={onEnterConsole}
      />
    );

    expect(
      screen.getByRole("heading", { name: /Integrated Intelligence Modules/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /SupplySight models real-world binary recorded supplier-to-customer links only \(no transaction volumes, capacities, inventory buffers, or failure probabilities\)/i
      )
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Launch Full Console/i }));
    expect(onEnterConsole).toHaveBeenLastCalledWith("executive");

    const expectedModules: Array<[string, string]> = [
      ["Executive Intelligence Dashboard", "executive"],
      ["Supply Chain Network Explorer", "network"],
      ["Disruption Simulation Workbench", "simulator"],
      ["Risk Intelligence Center", "risk"],
      ["Scenario Intelligence", "scenarios"],
      ["Structural Resilience Analysis", "resilience"],
      ["Company Intelligence Inspector", "company"],
    ];

    for (const [title, tab] of expectedModules) {
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: `Open workspace: ${title}` }));
      expect(onEnterConsole).toHaveBeenLastCalledWith(tab);
    }
  });

  it("navigates from Launch Full Console inside App to the Executive dashboard", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((urlInput: RequestInfo | URL) => {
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
                })
              ),
              { status: 200 }
            )
          );
        }
        if (url.includes("/api/v1/risks/criticality")) {
          return Promise.resolve(new Response(JSON.stringify(envelope([])), { status: 200 }));
        }
        if (url.includes("/api/v1/risks/vulnerability")) {
          return Promise.resolve(new Response(JSON.stringify(envelope([])), { status: 200 }));
        }
        if (url.includes("/api/v1/scenarios/recommended")) {
          return Promise.resolve(new Response(JSON.stringify(envelope([])), { status: 200 }));
        }
        return Promise.reject(new Error(`Unhandled fetch: ${url}`));
      })
    );

    render(<App />);
    expect(screen.getByRole("heading", { level: 1, name: /SupplySight/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Launch Full Console/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Executive Intelligence/i })).toBeInTheDocument();
    });
  });
});
