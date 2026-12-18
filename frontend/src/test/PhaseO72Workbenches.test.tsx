import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";

function envelope<T>(data: T, meta: Record<string, unknown> = {}) {
  return { success: true, message: "ok", data, meta };
}

function buildO72MockFetch(options?: {
  failCompatibility?: boolean;
  emptyCandidates?: boolean;
  emptyCatalog?: boolean;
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
      const items = options?.emptyCatalog
        ? []
        : [
            {
              company_id: "tsm",
              official_name: "TSMC",
              industry: "electronics",
              business_role: "Wafer Foundry",
              country: "Taiwan",
              structural_company_id: null,
              identity_match_status: "new_operational_entity",
              lei: null,
              cik: null,
              manufacturing_facility_count: 3,
              headquarters_facility_count: 1,
              distribution_facility_count: 0,
              verified_or_disclosed_outgoing_relationships: 2,
              disclosed_outgoing_relationships: 2,
              candidate_outgoing_relationships: 0,
              scenario_only_outgoing_relationships: 0,
            },
            {
              company_id: "nvda",
              official_name: "NVIDIA CORP",
              industry: "electronics",
              business_role: "GPU Designer",
              country: "USA",
              structural_company_id: "nvda",
              identity_match_status: "matched_existing",
              lei: "LEI",
              cik: "0001045810",
              manufacturing_facility_count: 0,
              headquarters_facility_count: 1,
              distribution_facility_count: 0,
              verified_or_disclosed_outgoing_relationships: 0,
              disclosed_outgoing_relationships: 0,
              candidate_outgoing_relationships: 2,
              scenario_only_outgoing_relationships: 0,
            },
            {
              company_id: "intc",
              official_name: "INTEL CORP",
              industry: "electronics",
              business_role: "IDM & Foundry",
              country: "USA",
              structural_company_id: "intc",
              identity_match_status: "matched_existing",
              lei: "LEI2",
              cik: "0000050863",
              manufacturing_facility_count: 2,
              headquarters_facility_count: 1,
              distribution_facility_count: 0,
              verified_or_disclosed_outgoing_relationships: 0,
              disclosed_outgoing_relationships: 0,
              candidate_outgoing_relationships: 1,
              scenario_only_outgoing_relationships: 0,
            },
            {
              company_id: "bwa",
              official_name: "BORGWARNER INC",
              industry: "automotive",
              business_role: "Tier-1 Inverter Supplier",
              country: "USA",
              structural_company_id: null,
              identity_match_status: "new_operational_entity",
              lei: null,
              cik: null,
              manufacturing_facility_count: 1,
              headquarters_facility_count: 1,
              distribution_facility_count: 0,
              verified_or_disclosed_outgoing_relationships: 2,
              disclosed_outgoing_relationships: 2,
              candidate_outgoing_relationships: 0,
              scenario_only_outgoing_relationships: 0,
            },
          ];
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              total_count: items.length,
              total_companies: items.length,
              limit: 250,
              offset: 0,
              returned_count: items.length,
              items,
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/operational/catalog")) {
      const includeScenario = url.includes("include_scenario=true");
      if (options?.emptyCatalog) {
        return Promise.resolve(
          new Response(
            JSON.stringify(
              envelope({
                industry_filter: null,
                product_filter: null,
                component_filter: null,
                include_scenario: includeScenario,
                product_count: 0,
                component_count: 0,
                bom_mapping_count: 0,
                formulation_composition_count: 0,
                manufacturing_procurement_bom_count: 0,
                scenario_pathway_count: 0,
                products: [],
                components: [],
                product_component_links: [],
                scenario_pathways: [],
              })
            ),
            { status: 200 }
          )
        );
      }

      const pathways = includeScenario
        ? [
            {
              component_id: "comp_food_raw_oilseed_grain",
              component_name: "Corn & Soybean Oilseeds",
              industry: "food_agriculture",
              unit: "bushel",
              period: "2026",
              supplier_ids: ["bg"],
              buyer_ids: ["adm"],
              relationship_ids: ["scen_rel_bg_adm_grain"],
              capability_ids: ["scen_cap_bg_grain"],
              inventory_ids: ["scen_inv_adm_grain"],
              requirement_ids: ["scen_req_adm_grain"],
              provenance_label: "SCENARIO_ONLY",
            },
          ]
        : [];

      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              industry_filter: null,
              product_filter: null,
              component_filter: null,
              include_scenario: includeScenario,
              product_count: 1,
              component_count: 2,
              bom_mapping_count: 1,
              formulation_composition_count: 0,
              manufacturing_procurement_bom_count: 1,
              scenario_pathway_count: pathways.length,
              products: [
                {
                  product_id: "prod_nvda_gpu_platform",
                  company_id: "nvda",
                  product_name: "NVIDIA GPU Platform",
                  industry: "electronics",
                  product_code: null,
                  code_system: null,
                  dosage_or_variant: null,
                  unit_of_measure: "unit",
                  source_id: "src_sec_edgar",
                  retrieval_date: "2026-12-17",
                  evidence_status: "disclosed",
                },
              ],
              components: [
                {
                  component_id: "comp_semi_logic_wafer_euv",
                  component_name: "Leading-Edge Foundry Logic Silicon Wafer (EUV / CoWoS)",
                  component_category: "Semiconductor Wafer",
                  industry: "electronics",
                  standard_code: "HS-8542",
                  technical_specs: "EUV CoWoS",
                  unit_of_measure: "wafer_300mm",
                  source_id: "src_sec_edgar",
                  retrieval_date: "2026-12-17",
                  evidence_status: "disclosed",
                },
                {
                  component_id: "comp_food_raw_oilseed_grain",
                  component_name: "Corn & Soybean Oilseeds",
                  component_category: "Grain",
                  industry: "food_agriculture",
                  standard_code: "HS-1201",
                  technical_specs: null,
                  unit_of_measure: "bushel",
                  source_id: "src_sec_edgar",
                  retrieval_date: "2026-12-17",
                  evidence_status: "disclosed",
                },
              ],
              product_component_links: [
                {
                  bom_item_id: "bom_nvda_gpu_euv_wafer",
                  product_id: "prod_nvda_gpu_platform",
                  component_id: "comp_semi_logic_wafer_euv",
                  company_id: "nvda",
                  bom_type: "manufacturing_procurement_bom",
                  technical_spec: "EUV",
                  quantity_per_unit: null,
                  quantity_unit: null,
                  measurement_status: "unknown",
                  source_id: "src_sec_edgar",
                  retrieval_date: "2026-12-17",
                  evidence_status: "disclosed",
                  is_procurement_contract: true,
                },
              ],
              scenario_pathways: pathways,
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.includes("/api/v1/combined/exposure")) {
      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              total_count: 1,
              limit: 300,
              offset: 0,
              include_scenario: url.includes("include_scenario=true"),
              items: [
                {
                  canonical_entity_id: "nvda",
                  display_name: "Nvidia",
                  entity_mapping: {
                    canonical_entity_id: "nvda",
                    display_name: "Nvidia",
                    structural_company_id: "nvda",
                    operational_company_id: "nvda",
                    structural_name: "Nvidia",
                    operational_name: "NVIDIA CORP",
                    structural_sector: "ai",
                    operational_industry: "electronics",
                    country: "USA",
                    mapping_status: "matched",
                    mapping_confidence: "high",
                    mapping_method: "verified_curated_link",
                    evidence: "Verified",
                    ambiguity_reason: null,
                    candidate_structural_ids: ["nvda"],
                    candidate_operational_ids: ["nvda"],
                    source_provenance: ["src_gleif_api"],
                  },
                  structural_exposure: null,
                  operational_exposure: {
                    company_id: "nvda",
                    official_name: "NVIDIA CORP",
                    industry: "electronics",
                    business_role: "GPU",
                    country: "USA",
                    product_count: 1,
                    component_dependency_ids: ["comp_semi_logic_wafer_euv"],
                    procurement_bom_count: 1,
                    formulation_bom_count: 0,
                    disclosed_or_verified_relationships_count: 1,
                    candidate_relationships_count: 1,
                    upstream_dependencies_count: 1,
                    downstream_dependencies_count: 1,
                    relationship_evidence_tier: "mixed",
                    disclosed_capabilities_count: 0,
                    manufacturing_facility_count: 0,
                    headquarters_facility_count: 1,
                    distribution_facility_count: 0,
                    has_manufacturing_evidence: false,
                    physical_inventory_availability: "financial_disclosure_only_excluded",
                    financial_usd_inventory_records_excluded: 1,
                    supplier_capacity_availability: "not_disclosed",
                    buyer_demand_availability: "not_disclosed",
                    has_real_operational_exposure: true,
                    dependencies: [
                      {
                        relationship_id: "rel_disc_tsm_nvda",
                        direction: "upstream_supplier",
                        counterparty_id: "tsm",
                        counterparty_name: "TSMC",
                        component_id: "comp_semi_logic_wafer_euv",
                        component_name: "Leading-Edge Foundry Logic Silicon Wafer (EUV / CoWoS)",
                        product_id: "prod_nvda_gpu_platform",
                        relationship_type: "foundry_manufacturing",
                        evidence_status: "disclosed",
                        evidence_url: "https://www.sec.gov/nvda-10k.htm",
                        evidence_date: "2026-02-25",
                        source_id: "src_sec_edgar",
                        provenance_note: "SEC EDGAR NVDA 10-K disclosure",
                      },
                      {
                        relationship_id: "rel_sec_nvda_dell",
                        direction: "downstream_customer",
                        counterparty_id: "dell",
                        counterparty_name: "Dell Technologies Inc.",
                        component_id: null,
                        component_name: null,
                        product_id: null,
                        relationship_type: "structural_candidate",
                        evidence_status: "candidate",
                        evidence_url: "repo://data/processed/clean_relations.csv",
                        evidence_date: "2026-12-17",
                        source_id: "src_sectivia_relations",
                        provenance_note: "Unverified candidate structural link",
                      },
                    ],
                    alternative_summaries: [],
                    scenario_outcomes: null,
                    source_records: [],
                  },
                  comparison_classification: "structural_and_operational_exposure",
                  classification_rationale: "Both.",
                  question_flags: {
                    is_structurally_central_with_disclosed_deps: true,
                    is_high_structural_insufficient_operational: true,
                    has_operational_deps_low_structural_centrality: false,
                    is_structural_chokepoint_with_scenario_shortage: false,
                    has_insufficient_operational_impact_data: true,
                    has_limited_qualified_alternatives: true,
                  },
                  risk_signals: [],
                  limitations: [],
                  traceability: {
                    mapping_status: "matched",
                    structural_source_records: [],
                    operational_source_records: [],
                    evidence_statuses_observed: ["disclosed", "candidate"],
                    measurement_statuses_observed: [],
                    scenario_provenance_notes: [],
                  },
                },
              ],
            })
          ),
          { status: 200 }
        )
      );
    }

    if (url.endsWith("/api/v1/operational/compatibility")) {
      if (options?.failCompatibility) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              success: false,
              message: "Disrupted supplier 'bwa' (automotive) is incompatible with component 'comp_semi_logic_wafer_euv' (electronics).",
              data: null,
              meta: { error_code: "INVALID_SIMULATION_REQUEST" },
            }),
            { status: 400 }
          )
        );
      }

      const body = init?.body ? JSON.parse(String(init.body)) : {};
      const candidates = options?.emptyCandidates
        ? []
        : [
            {
              buyer_company_id: body.buyer_company_id ?? "nvda",
              candidate_supplier_id: "qual_sup",
              candidate_supplier_name: "Qualified Fab Corp",
              component_id: body.component_id ?? "comp_semi_logic_wafer_euv",
              eligibility: "eligible",
              component_category_compatible: true,
              technical_spec_compatible: true,
              manufacturer_capability_status: "verified_or_disclosed",
              qualification_status: "qualified_disclosed",
              has_manufacturing_facility: true,
              manufacturing_facility_count: 2,
              headquarters_only: false,
              capacity_availability: "known",
              capacity_value: 25000,
              capacity_unit: "wafer_300mm",
              physical_inventory_status: "unknown",
              reasons: ["Qualified disclosed buyer link and verified fab."],
              evidence_provenance: null,
            },
            {
              buyer_company_id: body.buyer_company_id ?? "nvda",
              candidate_supplier_id: "intc",
              candidate_supplier_name: "INTEL CORP",
              component_id: body.component_id ?? "comp_semi_logic_wafer_euv",
              eligibility: "conditionally_eligible",
              component_category_compatible: true,
              technical_spec_compatible: true,
              manufacturer_capability_status: "verified_or_disclosed",
              qualification_status: "unqualified",
              has_manufacturing_facility: true,
              manufacturing_facility_count: 2,
              headquarters_only: false,
              capacity_availability: "unknown",
              capacity_value: null,
              capacity_unit: null,
              physical_inventory_status: "unknown",
              reasons: [
                "No disclosed direct qualification with buyer 'nvda'.",
                "Capacity is unknown (not assumed unlimited).",
              ],
              evidence_provenance: null,
            },
            {
              buyer_company_id: body.buyer_company_id ?? "nvda",
              candidate_supplier_id: "dell",
              candidate_supplier_name: "Dell HQ Only",
              component_id: body.component_id ?? "comp_semi_logic_wafer_euv",
              eligibility: "ineligible",
              component_category_compatible: false,
              technical_spec_compatible: false,
              manufacturer_capability_status: "missing",
              qualification_status: "unqualified",
              has_manufacturing_facility: false,
              manufacturing_facility_count: 0,
              headquarters_only: true,
              capacity_availability: "unknown",
              capacity_value: null,
              capacity_unit: null,
              physical_inventory_status: "unknown",
              reasons: ["Headquarters/legal entity only without manufacturing facility."],
              evidence_provenance: null,
            },
            {
              buyer_company_id: body.buyer_company_id ?? "nvda",
              candidate_supplier_id: "unk_fab",
              candidate_supplier_name: "Unverified Plant Co",
              component_id: body.component_id ?? "comp_semi_logic_wafer_euv",
              eligibility: "unknown",
              component_category_compatible: true,
              technical_spec_compatible: null,
              manufacturer_capability_status: "verified_or_disclosed",
              qualification_status: "candidate_unverified",
              has_manufacturing_facility: false,
              manufacturing_facility_count: 0,
              headquarters_only: false,
              capacity_availability: "unknown",
              capacity_value: null,
              capacity_unit: null,
              physical_inventory_status: "unknown",
              reasons: ["Missing facility verification records."],
              evidence_provenance: null,
            },
          ];

      return Promise.resolve(
        new Response(
          JSON.stringify(
            envelope({
              buyer_company_id: body.buyer_company_id ?? "nvda",
              buyer_industry: "electronics",
              component_id: body.component_id ?? "comp_semi_logic_wafer_euv",
              component_industry: "electronics",
              disrupted_supplier_id: body.disrupted_supplier_id ?? null,
              include_scenario: Boolean(body.include_scenario),
              allocation_performed: false,
              capacity_allocated: 0.0,
              total_candidates: candidates.length,
              status_counts: {
                eligible: candidates.filter((c) => c.eligibility === "eligible").length,
                conditionally_eligible: candidates.filter(
                  (c) => c.eligibility === "conditionally_eligible"
                ).length,
                ineligible: candidates.filter((c) => c.eligibility === "ineligible").length,
                unknown: candidates.filter((c) => c.eligibility === "unknown").length,
              },
              candidates,
            })
          ),
          { status: 200 }
        )
      );
    }

    return Promise.reject(new Error(`Unexpected URL: ${url}`));
  });
}

describe("Phase O7.2 Workbenches (Supplier Relationship Explorer & Alternative Supplier Workbench)", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("renders relationship table, separates disclosed/candidate vs scenario-only, filters, and inspects details", async () => {
    vi.stubGlobal("fetch", buildO72MockFetch());
    window.history.replaceState(null, "", "#/operational/relationships");
    render(<App />);

    // Renders disclosed & candidate real relationships cleanly while hiding scenario-only by default
    await waitFor(() => {
      expect(screen.getAllByText(/rel_disc_tsm_nvda/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/rel_sec_nvda_dell/i).length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.queryByText(/scen_rel_bg_adm_grain/i)).not.toBeInTheDocument();

    // Select candidate row in inspector and verify unverified candidate warning
    fireEvent.click(screen.getByRole("button", { name: /rel_sec_nvda_dell/i }));
    await waitFor(() => {
      expect(screen.getByText(/Unverified Candidate:/i)).toBeInTheDocument();
    });

    // Enable scenario-only checkbox and verify segregated scenario pathway renders
    const scenCheckbox = screen.getByRole("checkbox", { name: /Include scenario-only/i });
    fireEvent.click(scenCheckbox);
    await waitFor(() => {
      expect(screen.getAllByText(/scen_rel_bg_adm_grain/i).length).toBeGreaterThanOrEqual(1);
    });

    // Filter by evidence status = disclosed -> hides candidate & scenario rows
    fireEvent.change(screen.getByLabelText("Evidence Status"), {
      target: { value: "disclosed" },
    });
    await waitFor(() => {
      expect(screen.getAllByText(/rel_disc_tsm_nvda/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText(/rel_sec_nvda_dell/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/scen_rel_bg_adm_grain/i)).not.toBeInTheDocument();
    });

    // Search with non-matching string -> shows EmptyState cleanly; Reset restores rows
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "zzzzzz" } });
    await waitFor(() => {
      expect(screen.getByText(/No relationships match active filters/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /Reset filters/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/rel_disc_tsm_nvda/i).length).toBeGreaterThanOrEqual(1);
    });
  });

  it("renders compatibility statuses (qualified, conditional, rejected, unknown), unknown capacity/lead time, and allocation notice", async () => {
    const fetchMock = buildO72MockFetch();
    vi.stubGlobal("fetch", fetchMock);
    window.history.replaceState(null, "", "#/operational/alternatives");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("Allocation performed: No (0 units)")).toBeInTheDocument();
      expect(screen.getAllByText("Qualified Fab Corp").length).toBeGreaterThanOrEqual(1);
      expect(screen.getByRole("button", { name: /INTEL CORP/i })).toBeInTheDocument();
      expect(screen.getByText("Dell HQ Only")).toBeInTheDocument();
      expect(screen.getByText("Unverified Plant Co")).toBeInTheDocument();
    });

    // Check unknown capacity and lead time presentation for INTEL CORP
    fireEvent.click(screen.getByRole("button", { name: /INTEL CORP/i }));
    await waitFor(() => {
      expect(screen.getByText(/Conditional only:/i)).toBeInTheDocument();
      expect(screen.getByText(/Unknown \(0 allocatable\)/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Unknown \/ Unavailable/i).length).toBeGreaterThanOrEqual(1);
    });

    // Client-side validation: reject buyer == disrupted_supplier before calling POST again
    const callsBeforeValidation = fetchMock.mock.calls.filter((c) =>
      String(c[0]).includes("/operational/compatibility")
    ).length;

    fireEvent.change(screen.getByLabelText(/Disrupted Supplier/i), {
      target: { value: "nvda" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Evaluate alternatives/i }));
    await waitFor(() => {
      expect(screen.getByText(/Disrupted supplier cannot be identical to the buyer company/i)).toBeInTheDocument();
    });

    const callsAfterValidation = fetchMock.mock.calls.filter((c) =>
      String(c[0]).includes("/operational/compatibility")
    ).length;
    expect(callsAfterValidation).toBe(callsBeforeValidation);
  });

  it("handles compatibility API errors and empty results cleanly", async () => {
    vi.stubGlobal("fetch", buildO72MockFetch({ failCompatibility: true }));
    window.history.replaceState(null, "", "#/operational/alternatives");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(screen.getByText(/Disrupted supplier 'bwa' \(automotive\) is incompatible/i)).toBeInTheDocument();
    });

    vi.stubGlobal("fetch", buildO72MockFetch({ emptyCatalog: true }));
    window.history.replaceState(null, "", "#/operational/alternatives");
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Operational catalog empty/i)).toBeInTheDocument();
    });
  });
});
