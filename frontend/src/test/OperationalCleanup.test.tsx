import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { sccsApi } from "../api/client";
import { AlternativeWorkbenchView } from "../components/views/AlternativeWorkbenchView";
import { OperationalOverviewView } from "../components/views/OperationalOverviewView";
import { RelationshipExplorerView } from "../components/views/RelationshipExplorerView";
import type { CombinedCompanyComparison } from "../types/combined";
import type {
  CompatibilityCandidateItem,
  IndustryType,
  OperationalCompanyItem,
  OperationalCompatibilityData,
  OperationalOverviewData,
} from "../types/operational";

function envelope<T>(data: T) {
  return { success: true, message: "ok", data, meta: {} };
}

function makeCompanies(count: number): OperationalCompanyItem[] {
  const industries: IndustryType[] = [
    "electronics",
    "automotive",
    "pharmaceuticals",
    "food_agriculture",
  ];
  return Array.from({ length: count }, (_, idx) => ({
    company_id: idx === 0 ? "nvda" : idx === 1 ? "tsm" : `co_${idx + 1}`,
    official_name:
      idx === 0
        ? "NVIDIA CORP"
        : idx === 1
          ? "TSMC"
          : `Pilot Corp ${String(idx + 1).padStart(2, "0")}`,
    industry: industries[idx % industries.length],
    business_role: "Manufacturer",
    country: "US",
    structural_company_id: idx % 2 === 0 ? (idx === 0 ? "nvda" : `co_${idx + 1}`) : null,
    identity_match_status: idx % 2 === 0 ? "matched_existing" : "new_operational_entity",
    lei: null,
    cik: null,
    manufacturing_facility_count: idx % 3 === 0 ? 2 : 0,
    headquarters_facility_count: 1,
    distribution_facility_count: idx % 5 === 0 ? 1 : 0,
    verified_or_disclosed_outgoing_relationships: idx % 2 === 0 ? 2 : 0,
    disclosed_outgoing_relationships: idx % 2 === 0 ? 2 : 0,
    candidate_outgoing_relationships: 1,
    scenario_only_outgoing_relationships: 0,
  }));
}

const OVERVIEW_FIXTURE: OperationalOverviewData = {
  phase: "O4",
  target_pilot_company_count: 30,
  pilot_company_count: 30,
  supported_industries: ["electronics", "automotive", "pharmaceuticals", "food_agriculture"],
  company_counts_by_industry: {
    electronics: { target: 8, actual: 8 },
    automotive: { target: 8, actual: 8 },
    pharmaceuticals: { target: 7, actual: 7 },
    food_agriculture: { target: 7, actual: 7 },
  },
  facility_coverage: {
    total_facilities: 52,
    headquarters_legal_facilities: 30,
    manufacturing_or_processing_facilities: 21,
    distribution_facilities: 1,
    facilities_with_unknown_capacity: 52,
  },
  product_coverage: {
    total_products: 46,
    verified_count: 42,
    disclosed_count: 4,
    by_industry: { electronics: 10, automotive: 12, pharmaceuticals: 12, food_agriculture: 12 },
  },
  component_coverage: {
    total_components: 46,
    by_industry: { electronics: 12, automotive: 10, pharmaceuticals: 12, food_agriculture: 12 },
    verified_count: 42,
    disclosed_count: 4,
    bom_items_total: 52,
    formulation_composition_boms: 48,
    manufacturing_procurement_boms: 4,
  },
  relationship_evidence_counts: {
    evidence_backed_total: 25,
    verified_count: 0,
    disclosed_count: 7,
    candidate_count: 18,
    scenario_only_count: 1,
  },
  physical_inventory_availability: {
    availability_status: "unavailable_in_real_data",
    real_usable_record_count: 0,
    real_non_physical_or_unknown_count: 29,
    scenario_only_record_count: 6,
    note: "Only financial USD inventory balances present.",
  },
  supplier_capacity_availability: {
    availability_status: "unavailable_in_real_data",
    real_usable_record_count: 0,
    real_non_physical_or_unknown_count: 7,
    scenario_only_record_count: 5,
    note: "Real capacity remains undisclosed.",
  },
  buyer_demand_availability: {
    availability_status: "unavailable_in_real_data",
    real_usable_record_count: 0,
    real_non_physical_or_unknown_count: 0,
    scenario_only_record_count: 6,
    note: "Buyer unit demand is not disclosed.",
  },
  scenario_consistency: {
    is_valid: true,
    validation_status: "valid",
    pathway_count: 4,
    valid_pathway_count: 4,
    invalid_pathway_count: 0,
    warning_count: 0,
    error_count: 0,
  },
  data_quality: {
    overall_status: "passed",
    total_validation_errors: 0,
    total_duplicate_ids: 0,
    total_scenario_contamination_errors: 0,
    warnings: ["Financial balance sheet USD values stay excluded from physical stock."],
  },
  data_corrections: {
    total_facilities: 52,
    headquarters_legal_facilities: 30,
    manufacturing_or_processing_facilities: 21,
    distribution_facilities: 1,
    financial_balance_sheet_inventories: 29,
    usable_physical_inventories_real: 0,
    formulation_composition_boms: 48,
    manufacturing_procurement_boms: 4,
    disclosed_relationships: 7,
    candidate_relationships: 18,
  },
};

function makeExposureItems(relCount: number): CombinedCompanyComparison[] {
  return [
    {
      canonical_entity_id: "nvda",
      display_name: "NVIDIA CORP",
      entity_mapping: {
        canonical_entity_id: "nvda",
        display_name: "NVIDIA CORP",
        structural_company_id: "nvda",
        operational_company_id: "nvda",
        structural_name: "Nvidia",
        operational_name: "NVIDIA CORP",
        structural_sector: "Semiconductors",
        operational_industry: "electronics",
        country: "US",
        mapping_status: "matched",
        mapping_confidence: "high",
        mapping_method: "exact_id",
        evidence: "matched_existing",
        ambiguity_reason: null,
        candidate_structural_ids: ["nvda"],
        candidate_operational_ids: ["nvda"],
        source_provenance: ["companies_master"],
      },
      structural_exposure: null,
      operational_exposure: {
        company_id: "nvda",
        official_name: "NVIDIA CORP",
        industry: "electronics",
        business_role: "GPU Designer",
        country: "US",
        product_count: 2,
        component_dependency_ids: ["comp_semi_logic_wafer_euv"],
        procurement_bom_count: 1,
        formulation_bom_count: 0,
        disclosed_or_verified_relationships_count: 7,
        candidate_relationships_count: relCount - 7,
        upstream_dependencies_count: relCount,
        downstream_dependencies_count: 0,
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
        dependencies: Array.from({ length: relCount }, (_, idx) => ({
          relationship_id: `rel_${String(idx + 1).padStart(3, "0")}`,
          direction: "upstream_supplier" as const,
          counterparty_id: idx === 0 ? "tsm" : `co_${(idx % 12) + 2}`,
          counterparty_name: idx === 0 ? "TSMC" : `Counterparty ${idx + 1}`,
          component_id: "comp_semi_logic_wafer_euv",
          component_name: "3nm EUV Wafer",
          product_id: null,
          relationship_type: idx < 7 ? "disclosed_supply" : "structural_candidate",
          evidence_status: idx < 7 ? "disclosed" : "candidate",
          source_id: idx < 7 ? "src_sec_edgar" : "src_sectivia_relations",
          evidence_url: idx < 7 ? "https://www.sec.gov/filing" : null,
          evidence_date: idx < 7 ? "2026-02-01" : null,
          provenance_note: idx < 7 ? "SEC 10-K filing" : "Structural candidate link",
        })),
        alternative_summaries: [],
        scenario_outcomes: null,
        source_records: [],
      },
      comparison_classification: "structural_and_operational_exposure",
      classification_rationale: "Disclosed SEC dependencies aligned.",
      question_flags: {
        is_structurally_central_with_disclosed_deps: true,
        is_high_structural_insufficient_operational: false,
        has_operational_deps_low_structural_centrality: false,
        is_structural_chokepoint_with_scenario_shortage: false,
        has_insufficient_operational_impact_data: true,
        has_limited_qualified_alternatives: false,
      },
      gaps: [],
      discrepancies: [],
      traceability: {
        mapping_status: "matched",
        structural_source_records: [],
        operational_source_records: [],
        evidence_statuses_observed: ["disclosed"],
        measurement_statuses_observed: ["unknown"],
        scenario_provenance_notes: [],
      },
    } as unknown as CombinedCompanyComparison,
  ];
}

function makeCandidates(count: number): CompatibilityCandidateItem[] {
  const statuses = [
    "eligible",
    "conditionally_eligible",
    "ineligible",
    "unknown",
  ] as const;
  return Array.from({ length: count }, (_, idx) => {
    const elig = statuses[idx % statuses.length];
    return {
      buyer_company_id: "nvda",
      candidate_supplier_id: `cand_${String(idx + 1).padStart(2, "0")}`,
      candidate_supplier_name: `Candidate Fab ${String(idx + 1).padStart(2, "0")}`,
      component_id: "comp_semi_logic_wafer_euv",
      eligibility: elig,
      component_category_compatible: elig !== "ineligible",
      technical_spec_compatible: elig === "eligible" ? true : elig === "unknown" ? null : false,
      manufacturer_capability_status: elig === "ineligible" ? "missing" : "verified_or_disclosed",
      qualification_status: elig === "eligible" ? "qualified_disclosed" : "unqualified",
      has_manufacturing_facility: elig === "eligible" || elig === "conditionally_eligible",
      manufacturing_facility_count: elig === "eligible" || elig === "conditionally_eligible" ? 2 : 0,
      headquarters_only: elig === "ineligible",
      capacity_availability: elig === "eligible" ? "known" : "unknown",
      capacity_value: elig === "eligible" ? 10000 : null,
      capacity_unit: elig === "eligible" ? "wafer_300mm" : null,
      physical_inventory_status: "unknown",
      reasons: [`Status reason #${idx + 1}`],
      evidence_provenance: null,
    };
  });
}

describe("Operational Intelligence Cleanup & Pagination", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState(null, "", "/");
  });

  it("removes Industry, Company & Facility, Product & Component, and Evidence & Data Quality from Operational sidebar navigation", async () => {
    window.history.replaceState(null, "", "#/operational/overview");
    render(<App />);

    const primaryNav = await screen.findByRole("navigation", { name: /Primary Destinations/i });
    const opRegion = within(primaryNav).getByRole("region", {
      name: "Operational Intelligence modules",
    });

    for (const removedLabel of [
      "Industry Explorer",
      "Company & Facility Explorer",
      "Product & Component Explorer",
      "Evidence & Data Quality",
      "Operational Impact Dashboard",
    ]) {
      expect(within(opRegion).queryByRole("button", { name: removedLabel })).not.toBeInTheDocument();
    }

    for (const keptLabel of [
      "Operational Overview",
      "Supplier Relationship Explorer",
      "Operational Simulation",
      "Alternative Supplier Workbench",
    ]) {
      expect(within(opRegion).getByRole("button", { name: keptLabel })).toBeInTheDocument();
    }
  });

  it("integrates Pilot Company & Facility Registry into Operational Overview with 10-per-page pagination", async () => {
    const mockCompanies = makeCompanies(30);
    vi.spyOn(sccsApi, "getOperationalOverview").mockResolvedValue(envelope(OVERVIEW_FIXTURE));
    vi.spyOn(sccsApi, "getOperationalCompanies").mockResolvedValue(
      envelope({
        total_count: 30,
        total_companies: 30,
        limit: 250,
        offset: 0,
        returned_count: 30,
        items: mockCompanies,
      })
    );

    render(<OperationalOverviewView />);

    const registry = await screen.findByRole("region", {
      name: "Pilot Company & Facility Directory",
    });
    expect(within(registry).getByText("Showing 1–10 of 30 companies")).toBeInTheDocument();
    expect(within(registry).getByText("NVIDIA CORP")).toBeInTheDocument();
    expect(within(registry).getAllByRole("row").slice(1)).toHaveLength(10);

    fireEvent.click(within(registry).getByRole("button", { name: "Next" }));
    expect(within(registry).getByText("Showing 11–20 of 30 companies")).toBeInTheDocument();
    expect(within(registry).getByText("Pilot Corp 11")).toBeInTheDocument();

    fireEvent.change(within(registry).getByLabelText("Search"), {
      target: { value: "TSMC" },
    });
    expect(within(registry).getByText("Showing 1–1 of 1 companies")).toBeInTheDocument();
  });

  it("paginates Supplier Relationship Explorer at 10 per page without redundant KPI cards and resets on filter change", async () => {
    const mockCompanies = makeCompanies(14);
    vi.spyOn(sccsApi, "getOperationalCompanies").mockResolvedValue(
      envelope({
        total_count: 14,
        total_companies: 14,
        limit: 250,
        offset: 0,
        returned_count: 14,
        items: mockCompanies,
      })
    );
    vi.spyOn(sccsApi, "getOperationalCatalog").mockResolvedValue(
      envelope({
        industry_filter: null,
        product_filter: null,
        component_filter: null,
        include_scenario: false,
        product_count: 0,
        component_count: 1,
        bom_mapping_count: 0,
        formulation_composition_count: 0,
        manufacturing_procurement_bom_count: 1,
        scenario_pathway_count: 0,
        products: [],
        components: [
          {
            component_id: "comp_semi_logic_wafer_euv",
            component_name: "3nm EUV Wafer",
            component_category: "Wafer",
            industry: "electronics",
            standard_code: null,
            technical_specs: "EUV",
            unit_of_measure: "wafer",
            source_id: "src_sec_edgar",
            retrieval_date: "2026-02-01",
            evidence_status: "disclosed",
          },
        ],
        product_component_links: [],
        scenario_pathways: [],
      })
    );
    vi.spyOn(sccsApi, "getCombinedExposure").mockResolvedValue(
      envelope({
        include_scenario: false,
        total_count: 1,
        limit: 300,
        offset: 0,
        items: makeExposureItems(24),
      } as unknown as Parameters<typeof envelope>[0] as never)
    );

    render(<RelationshipExplorerView />);

    const tableSection = await screen.findByRole("region", {
      name: "Operational Supply Relationships",
    });
    expect(screen.queryByRole("region", { name: "Relationship Evidence Breakdown" })).not.toBeInTheDocument();
    expect(within(tableSection).getByText("Showing 1–10 of 24 relationships")).toBeInTheDocument();
    expect(within(tableSection).getAllByRole("row").slice(1)).toHaveLength(10);

    fireEvent.click(within(tableSection).getByRole("button", { name: "Next" }));
    expect(within(tableSection).getByText("Showing 11–20 of 24 relationships")).toBeInTheDocument();

    fireEvent.click(within(tableSection).getByRole("button", { name: "Page 3" }));
    expect(within(tableSection).getByText("Showing 21–24 of 24 relationships")).toBeInTheDocument();
    expect(within(tableSection).getByRole("button", { name: "Next" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /More filters/i }));
    expect(screen.getByLabelText("Component")).toBeInTheDocument();
    expect(screen.getByLabelText("Product")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Evidence Status"), {
      target: { value: "disclosed" },
    });
    expect(within(tableSection).getByText("Showing 1–7 of 7 relationships")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open cited SEC\/registry filing/i })).toBeInTheDocument();
  });

  it("paginates Alternative Supplier Workbench at 10 candidates per page without redundant KPI cards and guards allocation", async () => {
    const candidates = makeCandidates(23);
    const compatResult: OperationalCompatibilityData = {
      buyer_company_id: "nvda",
      buyer_industry: "electronics",
      component_id: "comp_semi_logic_wafer_euv",
      component_industry: "electronics",
      disrupted_supplier_id: "tsm",
      include_scenario: false,
      allocation_performed: false,
      capacity_allocated: 0,
      total_candidates: 23,
      status_counts: {
        eligible: candidates.filter((c) => c.eligibility === "eligible").length,
        conditionally_eligible: candidates.filter((c) => c.eligibility === "conditionally_eligible").length,
        ineligible: candidates.filter((c) => c.eligibility === "ineligible").length,
        unknown: candidates.filter((c) => c.eligibility === "unknown").length,
      },
      candidates,
    };

    vi.spyOn(sccsApi, "getOperationalCompanies").mockResolvedValue(
      envelope({
        total_count: 10,
        total_companies: 10,
        limit: 250,
        offset: 0,
        returned_count: 10,
        items: makeCompanies(10),
      })
    );
    vi.spyOn(sccsApi, "getOperationalCatalog").mockResolvedValue(
      envelope({
        industry_filter: null,
        product_filter: null,
        component_filter: null,
        include_scenario: false,
        product_count: 0,
        component_count: 1,
        bom_mapping_count: 0,
        formulation_composition_count: 0,
        manufacturing_procurement_bom_count: 1,
        scenario_pathway_count: 0,
        products: [],
        components: [
          {
            component_id: "comp_semi_logic_wafer_euv",
            component_name: "3nm EUV Wafer",
            component_category: "Wafer",
            industry: "electronics",
            standard_code: null,
            technical_specs: "EUV",
            unit_of_measure: "wafer",
            source_id: "src_sec_edgar",
            retrieval_date: "2026-02-01",
            evidence_status: "disclosed",
          },
        ],
        product_component_links: [],
        scenario_pathways: [],
      })
    );
    vi.spyOn(sccsApi, "evaluateOperationalCompatibility").mockResolvedValue(envelope(compatResult));

    render(<AlternativeWorkbenchView />);

    const resultsSection = await screen.findByRole("region", {
      name: "Alternative Supplier Compatibility Results",
    });
    expect(screen.queryByRole("region", { name: "Compatibility Status Summary" })).not.toBeInTheDocument();
    expect(screen.getByText("Allocation performed: No (0 units)")).toBeInTheDocument();
    expect(within(resultsSection).getByText("Showing 1–10 of 23 candidates")).toBeInTheDocument();
    expect(within(resultsSection).getAllByRole("row").slice(1)).toHaveLength(10);

    fireEvent.click(within(resultsSection).getByRole("button", { name: "Next" }));
    expect(within(resultsSection).getByText("Showing 11–20 of 23 candidates")).toBeInTheDocument();

    fireEvent.click(within(resultsSection).getByRole("button", { name: "Page 3" }));
    expect(within(resultsSection).getByText("Showing 21–23 of 23 candidates")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Conditional/i }));
    expect(within(resultsSection).getByText("Showing 1–6 of 6 candidates")).toBeInTheDocument();
    expect(screen.getByText(/Conditional only:/i)).toBeInTheDocument();
  });
});
