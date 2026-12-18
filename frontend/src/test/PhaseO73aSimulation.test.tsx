import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import type { OperationalSimulationData } from "../types/operational";

function envelope<T>(data: T, meta: Record<string, unknown> = {}) {
  return { success: true, message: "ok", data, meta };
}

const EVIDENCE_ONLY_FIXTURE: OperationalSimulationData = {
  phase: "O3",
  mode: "evidence_only",
  period: "2026",
  scenario_consistency_valid: true,
  disruption_target: {
    industry: "electronics",
    disrupted_supplier_id: "tsm",
    disrupted_supplier_name: "TSMC",
    disrupted_facility_id: null,
    disrupted_facility_role: null,
    disrupted_facility_manufacturing_capable: null,
    component_id: "comp_semi_logic_wafer_euv",
    component_name: "3nm / EUV Logic Wafer Supply",
    unit: "wafer_start",
    product_id: null,
    product_name: null,
    required_spec_keywords: [],
    resolution_notes: [],
  },
  disrupted_supplier_baseline: {
    real_disclosed_capacity: null,
    real_capacity_status: "unavailable_in_real_data",
    scenario_assumed_capacity: null,
    scenario_assumed_lead_time_days: null,
    unit: "wafer_start",
    period: "2026",
  },
  totals_actual_evidence: {
    affected_buyer_count: 2,
    disclosed_or_verified_relationships: 2,
    candidate_relationships_unverified: 0,
    formulation_composition_references: 0,
    excluded_financial_balance_sheet_records: 2,
    verified_physical_inventory_quantity: null,
    verified_supplier_capacity_available: false,
    physical_shortage_calculable_from_real_data_only: false,
  },
  totals_scenario_stress_test: null,
  affected_buyers: [
    {
      buyer_company_id: "nvda",
      buyer_company_name: "NVIDIA",
      buyer_industry: "electronics",
      relationship_id: "rel_tsm_nvda",
      relationship_evidence_status: "disclosed",
      relationship_match_basis: "direct_component_disclosure",
      evidence_url: "https://example.org/nvda-10k",
      evidence_date: "2026-02-01",
      affected_products: [
        {
          product_id: "prod_nvda_b200",
          product_name: "Blackwell B200 Accelerator",
          code_system: "internal_catalog",
        },
      ],
      demand: {
        quantity: null,
        unit: null,
        period: null,
        provenance: "unavailable_in_real_data",
      },
      inventory: {
        usable_physical_quantity: null,
        applied_quantity: null,
        unit: null,
        period: null,
        availability_status: "unavailable_in_real_data",
        provenance: "financial_disclosure_only_excluded",
        excluded_financial_balance_sheet_records: 1,
      },
      alternative_allocations: [],
      total_alternative_allocated: 0,
      residual_unmet_demand: null,
      unmet_demand_pct: null,
      shortage_status: "unknown_insufficient_operational_data",
      assessed_alternatives: [],
      notes: ["SEC USD balance excluded from physical component stock."],
    },
  ],
  formulation_dependencies: [],
  alternative_suppliers_assessed: [
    {
      buyer_company_id: "nvda",
      candidate_supplier_id: "intc",
      candidate_supplier_name: "Intel",
      eligibility: "conditionally_eligible",
      component_category_compatible: true,
      technical_spec_compatible: null,
      manufacturer_capability_status: "disclosed",
      qualification_status: "unverified",
      has_manufacturing_facility: true,
      headquarters_only: false,
      capacity_availability: "unavailable_in_real_data",
      capacity_value: null,
      capacity_unit: null,
      remaining_pool_capacity: 0,
      reasons: ["Capacity unavailable in real evidence."],
    },
  ],
  scientific_constraints_enforced: [
    "Financial balance sheet inventory (USD) excluded from physical stock calculations.",
    "Unknown supplier capacity is never treated as unlimited.",
  ],
};

const SCENARIO_STRESS_FIXTURE: OperationalSimulationData = {
  phase: "O3",
  mode: "scenario_stress_test",
  period: "2026",
  scenario_consistency_valid: true,
  disruption_target: {
    industry: "automotive",
    disrupted_supplier_id: "bwa",
    disrupted_supplier_name: "BorgWarner",
    disrupted_facility_id: null,
    disrupted_facility_role: null,
    disrupted_facility_manufacturing_capable: null,
    component_id: "comp_auto_inverter",
    component_name: "800V SiC Traction Inverter",
    unit: "inverter_unit",
    product_id: null,
    product_name: null,
    required_spec_keywords: [],
    resolution_notes: [],
  },
  disrupted_supplier_baseline: {
    real_disclosed_capacity: null,
    real_capacity_status: "unavailable_in_real_data",
    scenario_assumed_capacity: 250000,
    scenario_assumed_lead_time_days: 42,
    unit: "inverter_unit",
    period: "2026",
  },
  totals_actual_evidence: {
    affected_buyer_count: 2,
    disclosed_or_verified_relationships: 1,
    candidate_relationships_unverified: 1,
    formulation_composition_references: 0,
    excluded_financial_balance_sheet_records: 2,
    verified_physical_inventory_quantity: null,
    verified_supplier_capacity_available: false,
    physical_shortage_calculable_from_real_data_only: false,
  },
  totals_scenario_stress_test: {
    scenario_data_available_for_target: true,
    total_affected_buyers_including_scenario: 2,
    scenario_relationships_used: 0,
    buyers_with_scenario_demand: 2,
    buyers_with_unknown_demand: 0,
    total_scenario_demand: 300000,
    total_scenario_inventory_applied: 32500,
    total_alternative_capacity_allocated: 17500,
    total_residual_unmet_demand: 250000,
    unit: "inverter_unit",
    period: "2026",
    provenance_label: "scenario_stress_test_hypothetical",
  },
  affected_buyers: [
    {
      buyer_company_id: "gm",
      buyer_company_name: "General Motors",
      buyer_industry: "automotive",
      relationship_id: "rel_bwa_gm",
      relationship_evidence_status: "disclosed",
      relationship_match_basis: "direct_component_disclosure",
      evidence_url: "https://example.org/gm",
      evidence_date: "2026-01-15",
      affected_products: [
        {
          product_id: "prod_gm_ultium",
          product_name: "Ultium EV Platform",
          code_system: "internal_catalog",
        },
      ],
      demand: {
        quantity: 180000,
        unit: "inverter_unit",
        period: "2026",
        provenance: "scenario_only_available",
      },
      inventory: {
        usable_physical_quantity: 18000,
        applied_quantity: 18000,
        unit: "inverter_unit",
        period: "2026",
        availability_status: "scenario_only_available",
        provenance: "scenario_only_available",
        excluded_financial_balance_sheet_records: 1,
      },
      alternative_allocations: [
        {
          alternative_supplier_id: "aptv",
          alternative_supplier_name: "Aptiv",
          eligibility: "eligible",
          qualification_status: "qualified",
          allocated_quantity: 17500,
          unit: "inverter_unit",
          period: "2026",
          capacity_source_status: "scenario_only_available",
          capacity_provenance: "scenario",
          lead_time_days: 35,
          remaining_pool_capacity: 2500,
        },
      ],
      total_alternative_allocated: 17500,
      residual_unmet_demand: 144500,
      unmet_demand_pct: 80.28,
      shortage_status: "partially_unmet_scenario_demand",
      assessed_alternatives: [],
      notes: ["Alternative pool capped at remaining scenario capacity."],
    },
    {
      buyer_company_id: "f",
      buyer_company_name: "Ford Motor Company",
      buyer_industry: "automotive",
      relationship_id: "rel_bwa_f",
      relationship_evidence_status: "candidate",
      relationship_match_basis: "candidate_automotive_link",
      evidence_url: null,
      evidence_date: null,
      affected_products: [],
      demand: {
        quantity: 120000,
        unit: "inverter_unit",
        period: "2026",
        provenance: "scenario_only_available",
      },
      inventory: {
        usable_physical_quantity: 14500,
        applied_quantity: 14500,
        unit: "inverter_unit",
        period: "2026",
        availability_status: "scenario_only_available",
        provenance: "scenario_only_available",
        excluded_financial_balance_sheet_records: 1,
      },
      alternative_allocations: [],
      total_alternative_allocated: 0,
      residual_unmet_demand: 105500,
      unmet_demand_pct: 87.92,
      shortage_status: "partially_unmet_scenario_demand",
      assessed_alternatives: [],
      notes: [],
    },
  ],
  formulation_dependencies: [],
  alternative_suppliers_assessed: [
    {
      buyer_company_id: "gm",
      candidate_supplier_id: "aptv",
      candidate_supplier_name: "Aptiv",
      eligibility: "eligible",
      component_category_compatible: true,
      technical_spec_compatible: true,
      manufacturer_capability_status: "disclosed",
      qualification_status: "qualified",
      has_manufacturing_facility: true,
      headquarters_only: false,
      capacity_availability: "scenario_only_available",
      capacity_value: 20000,
      capacity_unit: "inverter_unit",
      remaining_pool_capacity: 2500,
      reasons: ["Scenario pool available for qualified inverter allocation."],
    },
  ],
  scientific_constraints_enforced: [
    "Scenario capacities are capped and never reused across buyers.",
    "Demand = Applied Inventory + Alternative Allocated + Residual Unmet.",
  ],
};

const EMPTY_EVIDENCE_FIXTURE: OperationalSimulationData = {
  ...EVIDENCE_ONLY_FIXTURE,
  disruption_target: {
    ...EVIDENCE_ONLY_FIXTURE.disruption_target,
    disrupted_supplier_id: "intc",
    disrupted_supplier_name: "Intel",
  },
  totals_actual_evidence: {
    affected_buyer_count: 0,
    disclosed_or_verified_relationships: 0,
    candidate_relationships_unverified: 0,
    formulation_composition_references: 0,
    excluded_financial_balance_sheet_records: 0,
    verified_physical_inventory_quantity: null,
    verified_supplier_capacity_available: false,
    physical_shortage_calculable_from_real_data_only: false,
  },
  affected_buyers: [],
  alternative_suppliers_assessed: [],
};

function buildMockFetch(options?: {
  simulateHandler?: (body: Record<string, unknown>) => Promise<Response>;
}) {
  return vi.fn((urlInput: RequestInfo | URL, init?: RequestInit) => {
    const url = String(urlInput);

    if (url.endsWith("/api/v1/health")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              status: "healthy",
              app_name: "SCCS API",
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
              network_density: 0.007,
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

    if (url.includes("/api/v1/operational/companies")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              total_count: 4,
              total_companies: 4,
              limit: 250,
              offset: 0,
              returned_count: 4,
              items: [
                {
                  company_id: "tsm",
                  official_name: "TSMC",
                  industry: "electronics",
                  business_role: "Foundry",
                  country: "Taiwan",
                  structural_company_id: null,
                  identity_match_status: "new_operational_entity",
                  lei: null,
                  cik: null,
                  manufacturing_facility_count: 2,
                  headquarters_facility_count: 1,
                  distribution_facility_count: 0,
                  verified_or_disclosed_outgoing_relationships: 2,
                  disclosed_outgoing_relationships: 2,
                  candidate_outgoing_relationships: 0,
                  scenario_only_outgoing_relationships: 0,
                },
                {
                  company_id: "intc",
                  official_name: "Intel",
                  industry: "electronics",
                  business_role: "IDM",
                  country: "USA",
                  structural_company_id: "INTC",
                  identity_match_status: "matched_existing_structural",
                  lei: null,
                  cik: null,
                  manufacturing_facility_count: 1,
                  headquarters_facility_count: 1,
                  distribution_facility_count: 0,
                  verified_or_disclosed_outgoing_relationships: 0,
                  disclosed_outgoing_relationships: 0,
                  candidate_outgoing_relationships: 0,
                  scenario_only_outgoing_relationships: 0,
                },
                {
                  company_id: "bwa",
                  official_name: "BorgWarner",
                  industry: "automotive",
                  business_role: "Tier-1 Supplier",
                  country: "USA",
                  structural_company_id: null,
                  identity_match_status: "new_operational_entity",
                  lei: null,
                  cik: null,
                  manufacturing_facility_count: 1,
                  headquarters_facility_count: 1,
                  distribution_facility_count: 0,
                  verified_or_disclosed_outgoing_relationships: 1,
                  disclosed_outgoing_relationships: 1,
                  candidate_outgoing_relationships: 1,
                  scenario_only_outgoing_relationships: 0,
                },
                {
                  company_id: "aptv",
                  official_name: "Aptiv",
                  industry: "automotive",
                  business_role: "Tier-1 Supplier",
                  country: "Ireland",
                  structural_company_id: null,
                  identity_match_status: "new_operational_entity",
                  lei: null,
                  cik: null,
                  manufacturing_facility_count: 1,
                  headquarters_facility_count: 1,
                  distribution_facility_count: 0,
                  verified_or_disclosed_outgoing_relationships: 0,
                  disclosed_outgoing_relationships: 0,
                  candidate_outgoing_relationships: 0,
                  scenario_only_outgoing_relationships: 0,
                },
              ],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/operational/catalog")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              industry_filter: null,
              product_filter: null,
              component_filter: null,
              include_scenario: true,
              product_count: 1,
              component_count: 2,
              bom_mapping_count: 1,
              formulation_composition_count: 0,
              manufacturing_procurement_bom_count: 1,
              scenario_pathway_count: 1,
              products: [
                {
                  product_id: "prod_nvda_b200",
                  company_id: "nvda",
                  product_name: "Blackwell B200 Accelerator",
                  industry: "electronics",
                  product_code: "B200",
                  code_system: "internal",
                  dosage_or_variant: null,
                  unit_of_measure: "gpu_unit",
                  source_id: "src_1",
                  retrieval_date: "2026-01-01",
                  evidence_status: "disclosed",
                },
              ],
              components: [
                {
                  component_id: "comp_semi_logic_wafer_euv",
                  component_name: "3nm / EUV Logic Wafer Supply",
                  component_category: "semiconductor_wafer",
                  industry: "electronics",
                  standard_code: null,
                  technical_specs: "EUV 3nm",
                  unit_of_measure: "wafer_start",
                  source_id: "src_1",
                  retrieval_date: "2026-01-01",
                  evidence_status: "disclosed",
                },
                {
                  component_id: "comp_auto_inverter",
                  component_name: "800V SiC Traction Inverter",
                  component_category: "power_electronics",
                  industry: "automotive",
                  standard_code: null,
                  technical_specs: "800V SiC",
                  unit_of_measure: "inverter_unit",
                  source_id: "src_2",
                  retrieval_date: "2026-01-01",
                  evidence_status: "disclosed",
                },
              ],
              product_component_links: [],
              scenario_pathways: [],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/operational/scenarios/validate")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              validation_status: "valid",
              is_valid: true,
              valid_pathway_count: 1,
              invalid_pathway_count: 0,
              pathway_count: 1,
              error_count: 0,
              warning_count: 0,
              component_mismatch_count: 0,
              unit_mismatch_count: 0,
              period_mismatch_count: 0,
              missing_record_count: 0,
              component_mismatches: [],
              unit_mismatches: [],
              period_mismatches: [],
              missing_relationship_or_capability_records: [],
              errors: [],
              warnings: [],
              pathways: [
                {
                  component_id: "comp_auto_inverter",
                  component_name: "800V SiC Traction Inverter",
                  industry: "automotive",
                  unit: "inverter_unit",
                  period: "2026",
                  supplier_ids: ["bwa"],
                  buyer_ids: ["gm", "f"],
                  relationship_ids: ["rel_bwa_gm"],
                  capability_ids: ["cap_aptv"],
                  inventory_ids: ["inv_gm"],
                  requirement_ids: ["req_gm"],
                  provenance_label: "scenario_stress_test",
                },
              ],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.endsWith("/api/v1/operational/simulate")) {
      const parsedBody = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
      if (options?.simulateHandler) {
        return options.simulateHandler(parsedBody);
      }
      if (parsedBody.mode === "scenario_stress_test") {
        return Promise.resolve(
          new Response(JSON.stringify(envelope(SCENARIO_STRESS_FIXTURE)), { status: 200 })
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify(envelope(EVIDENCE_ONLY_FIXTURE)), { status: 200 })
      );
    }

    return Promise.resolve(new Response(JSON.stringify(envelope({})), { status: 200 }));
  });
}

async function openSimulationWorkbench() {
  window.location.hash = "#/operational/simulation";
  render(<App />);
  await screen.findByRole("heading", { name: /Product-Aware Operational Disruption Simulation Workbench/i });
}

describe("Phase O7.3A — Operational Disruption Simulation Workbench", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("1. Defaults strictly to Evidence-Only mode and submits evidence_only request", async () => {
    const fetchMock = buildMockFetch();
    vi.stubGlobal("fetch", fetchMock);
    await openSimulationWorkbench();

    const evidenceRadio = screen.getByDisplayValue("evidence_only") as HTMLInputElement;
    expect(evidenceRadio.checked).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /Run Evidence-Only Audit/i }));

    await screen.findByText(/MODE: EVIDENCE-ONLY AUDIT/i);
    const simulateCalls = fetchMock.mock.calls.filter(([u]) => String(u).endsWith("/api/v1/operational/simulate"));
    expect(simulateCalls).toHaveLength(1);
    const payload = JSON.parse(String(simulateCalls[0][1]?.body)) as Record<string, unknown>;
    expect(payload.mode).toBe("evidence_only");
    expect(screen.getByText(/Scenario Stress-Test Totals Isolated/i)).toBeInTheDocument();
  });

  it("2 & 3. Supports Scenario Stress-Test mode via validated pathway and shows scenario warnings", async () => {
    const fetchMock = buildMockFetch();
    vi.stubGlobal("fetch", fetchMock);
    await openSimulationWorkbench();

    fireEvent.click(screen.getByDisplayValue("scenario_stress_test"));
    expect(
      screen.getByText(/Scenario Stress-Test Warning \(Hypothetical Quantities Active\)/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /BWA → 800V SiC Traction Inverter/i }));
    fireEvent.click(screen.getByRole("button", { name: /Run Scenario Stress Test/i }));

    await screen.findByText(/MODE: SCENARIO STRESS TEST/i);
    expect(screen.getByText(/Active Scenario Provenance/i)).toBeInTheDocument();
    expect(screen.getByText(/Scenario Stress-Test Quantitative Accounting/i)).toBeInTheDocument();
  });

  it("4. Validates period format, missing targets, and cross-industry mismatches before calling backend", async () => {
    const fetchMock = buildMockFetch();
    vi.stubGlobal("fetch", fetchMock);
    await openSimulationWorkbench();

    // Bad period format
    fireEvent.change(screen.getByLabelText(/Simulation Period/i), { target: { value: "2026-BAD" } });
    fireEvent.click(screen.getByRole("button", { name: /Run Evidence-Only Audit/i }));
    expect(screen.getByText(/Simulation period must follow YYYY/i)).toBeInTheDocument();

    // Fix period, clear both supplier & facility
    fireEvent.change(screen.getByLabelText(/Simulation Period/i), { target: { value: "2026" } });
    fireEvent.change(screen.getByLabelText(/Disrupted Supplier/i), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Run Evidence-Only Audit/i }));
    expect(screen.getByText(/Select a disrupted supplier company or provide a disrupted facility ID/i)).toBeInTheDocument();

    // Supplier/component industry mismatch
    fireEvent.change(screen.getByLabelText(/Disrupted Supplier/i), { target: { value: "bwa" } });
    fireEvent.change(screen.getByLabelText(/Target Component/i), { target: { value: "comp_semi_logic_wafer_euv" } });
    fireEvent.click(screen.getByRole("button", { name: /Run Evidence-Only Audit/i }));
    expect(screen.getByText(/Supplier industry \(Automotive\) does not match component industry/i)).toBeInTheDocument();

    const simulateCalls = fetchMock.mock.calls.filter(([u]) => String(u).endsWith("/api/v1/operational/simulate"));
    expect(simulateCalls).toHaveLength(0);
  });

  it("5 & 7. Displays successful Evidence-Only output and honest Unknown / Unavailable physical measurements", async () => {
    const fetchMock = buildMockFetch();
    vi.stubGlobal("fetch", fetchMock);
    await openSimulationWorkbench();

    fireEvent.click(screen.getByRole("button", { name: /Run Evidence-Only Audit/i }));
    await screen.findByText(/Why physical shortage is unknown in real evidence/i);

    expect(screen.getByText(/Affected Buyers & Downstream Exposure \(1\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Unknown \/ Unavailable/i).length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText(/1 USD balance excluded/i)).toBeInTheDocument();
  });

  it("6. Handles failed simulation API errors gracefully", async () => {
    const fetchMock = buildMockFetch({
      simulateHandler: () =>
        Promise.resolve(
          new Response(JSON.stringify({ detail: "Simulated 400 validation error" }), { status: 400 })
        ),
    });
    vi.stubGlobal("fetch", fetchMock);
    await openSimulationWorkbench();

    fireEvent.click(screen.getByRole("button", { name: /Run Evidence-Only Audit/i }));
    await screen.findByText(/Simulation rejected or failed/i);
  });

  it("8, 9 & 10. Renders Demand Accounting, Alternative Allocations, and consistent units", async () => {
    const fetchMock = buildMockFetch();
    vi.stubGlobal("fetch", fetchMock);
    await openSimulationWorkbench();

    fireEvent.click(screen.getByDisplayValue("scenario_stress_test"));
    fireEvent.click(screen.getByRole("button", { name: /BWA → 800V SiC Traction Inverter/i }));
    fireEvent.click(screen.getByRole("button", { name: /Run Scenario Stress Test/i }));

    await screen.findByText(/Accounting Balanced \(Inv \+ Alt \+ Unmet = Demand\)/i);
    expect(screen.getAllByText(/300,000 inverter_unit/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/32,500 inverter_unit/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/17,500 inverter_unit/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/250,000 inverter_unit/i).length).toBeGreaterThanOrEqual(1);

    // Buyer detail inspector shows alternative allocations & remaining pool
    expect(screen.getByText(/Alternative Supplier Capacity Allocations/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Aptiv/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Alternative Supplier Remaining Pool Capacity/i)).toBeInTheDocument();
  });

  it("11. Shows loading state and blocks duplicate rapid submissions", async () => {
    let resolveSim!: (value: Response) => void;
    const fetchMock = buildMockFetch({
      simulateHandler: () =>
        new Promise<Response>((resolve) => {
          resolveSim = resolve;
        }),
    });
    vi.stubGlobal("fetch", fetchMock);
    await openSimulationWorkbench();

    const submitBtn = screen.getByRole("button", { name: /Run Evidence-Only Audit/i });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    expect(screen.getByRole("button", { name: /Running Operational Simulation/i })).toBeDisabled();

    const simulateCalls = fetchMock.mock.calls.filter(([u]) => String(u).endsWith("/api/v1/operational/simulate"));
    expect(simulateCalls).toHaveLength(1);

    resolveSim(new Response(JSON.stringify(envelope(EVIDENCE_ONLY_FIXTURE)), { status: 200 }));
    await screen.findByText(/MODE: EVIDENCE-ONLY AUDIT/i);
  });

  it("12. Handles empty / insufficient evidence response cleanly without fabricating buyers", async () => {
    const fetchMock = buildMockFetch({
      simulateHandler: () =>
        Promise.resolve(new Response(JSON.stringify(envelope(EMPTY_EVIDENCE_FIXTURE)), { status: 200 })),
    });
    vi.stubGlobal("fetch", fetchMock);
    await openSimulationWorkbench();

    fireEvent.change(screen.getByLabelText(/Disrupted Supplier/i), { target: { value: "intc" } });
    fireEvent.click(screen.getByRole("button", { name: /Run Evidence-Only Audit/i }));

    await screen.findByText(/No downstream buyers identified/i);
    expect(screen.getByText(/Affected Buyers & Downstream Exposure \(0\)/i)).toBeInTheDocument();
  });
});
