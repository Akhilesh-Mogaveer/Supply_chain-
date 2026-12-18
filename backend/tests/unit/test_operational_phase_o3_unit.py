"""Unit tests for Phase O3 scenario consistency, isolation, allocation limits, and unit/period/qualification guards."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[2]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sccs_operational.profiling import OperationalProfileBundle  # noqa: E402
from sccs_operational.registry import SourceRegistry  # noqa: E402
from sccs_operational.scenario_validation import (  # noqa: E402
    ScenarioConsistencyError,
    validate_scenario_consistency,
)
from sccs_operational.schemas import (  # noqa: E402
    BuyerRequirementRecord,
    CompanyRecord,
    ComponentRecord,
    FacilityRecord,
    InventoryRecord,
    ProductRecord,
    SourceRegistryEntry,
    SupplierCapabilityRecord,
    SupplyRelationshipRecord,
)
from sccs_operational.simulator import (  # noqa: E402
    OperationalSimulationRequest,
    run_operational_simulation,
)


def _registry() -> SourceRegistry:
    return SourceRegistry(
        [
            SourceRegistryEntry(
                source_id="src_sec_edgar",
                source_name="SEC EDGAR",
                source_url="https://data.sec.gov/submissions/",
                publisher="SEC",
                license="Public Domain",
                access_method="REST API",
                retrieval_date="2026-12-17",
                dataset_version="test",
                usage_restrictions="None",
                attribution_requirements="SEC EDGAR",
                access_status="acquired",
            ),
            SourceRegistryEntry(
                source_id="src_phase_o1_scenario",
                source_name="Scenario Harness",
                source_url="repo://data/operational/scenarios/",
                publisher="SCCS",
                license="Synthetic Scenario",
                access_method="CSV",
                retrieval_date="2026-12-17",
                dataset_version="test",
                usage_restrictions="Scenario only",
                attribution_requirements="Scenario",
                access_status="acquired",
            ),
        ]
    )


def _co(cid: str, name: str, industry: str = "electronics") -> CompanyRecord:
    return CompanyRecord(
        company_id=cid,
        official_name=name,
        industry=industry,  # type: ignore[arg-type]
        business_role=f"{name} Manufacturer",
        country="USA",
        website="https://example.com",
        identity_verification_status="verified",
        identity_match_status="new_operational_entity",
        public_evidence_summary="Test filing",
        source_id="src_sec_edgar",
        retrieval_date="2026-12-17",
        evidence_status="verified",
    )


def _synthetic_bundle(
    sup_b_capacity: float = 55000.0,
    sup_b_qualified_for_buyers: bool = True,
    scen_only_buyer_c: bool = True,
) -> OperationalProfileBundle:
    companies = [
        _co("sup_a", "Supplier A", "electronics"),
        _co("sup_b", "Supplier B", "electronics"),
        _co("sup_c_unk", "Supplier C Unknown Cap", "electronics"),
        _co("sup_d_hq", "Supplier D HQ Only", "electronics"),
        _co("sup_e_nocowos", "Supplier E EMIB Packaging Only", "electronics"),
        _co("buyer_1", "Buyer One", "electronics"),
        _co("buyer_2", "Buyer Two", "electronics"),
        _co("buyer_scen", "Scenario Only Buyer", "electronics"),
    ]
    facilities = [
        FacilityRecord(
            facility_id="fac_sup_a",
            company_id="sup_a",
            facility_name="Supplier A Plant",
            facility_type="Wafer Fab",
            facility_role="manufacturing_plant",
            is_manufacturing_capable=True,
            country="US",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
        FacilityRecord(
            facility_id="fac_sup_b",
            company_id="sup_b",
            facility_name="Supplier B Plant",
            facility_type="Wafer Fab",
            facility_role="manufacturing_plant",
            is_manufacturing_capable=True,
            country="US",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
        FacilityRecord(
            facility_id="fac_sup_c_unk",
            company_id="sup_c_unk",
            facility_name="Supplier C Plant",
            facility_type="Wafer Fab",
            facility_role="manufacturing_plant",
            is_manufacturing_capable=True,
            country="US",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
        FacilityRecord(
            facility_id="fac_sup_d_hq",
            company_id="sup_d_hq",
            facility_name="Supplier D HQ",
            facility_type="Registered Office",
            facility_role="headquarters_legal",
            is_manufacturing_capable=False,
            country="US",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="verified",
        ),
        FacilityRecord(
            facility_id="fac_sup_e_fab",
            company_id="sup_e_nocowos",
            facility_name="Supplier E Fab",
            facility_type="Wafer Fab",
            facility_role="manufacturing_plant",
            is_manufacturing_capable=True,
            country="US",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
    ]
    products = [
        ProductRecord(
            product_id="prod_b1_gpu",
            company_id="buyer_1",
            product_name="Buyer 1 GPU",
            industry="electronics",
            unit_of_measure="unit",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
        ProductRecord(
            product_id="prod_b2_srv",
            company_id="buyer_2",
            product_name="Buyer 2 Server",
            industry="electronics",
            unit_of_measure="unit",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
    ]
    components = [
        ComponentRecord(
            component_id="comp_wafer",
            component_name="Silicon Wafer",
            component_category="Wafer",
            industry="electronics",
            technical_specs="EUV lithography",
            unit_of_measure="wafer_300mm",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        )
    ]
    caps = [
        SupplierCapabilityRecord(
            capability_id="cap_a_real",
            company_id="sup_a",
            component_id="comp_wafer",
            capability_type="EUV lithography foundry",
            annual_capacity_value=None,
            capacity_unit=None,
            period="2026",
            measurement_status="unknown",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
        SupplierCapabilityRecord(
            capability_id="cap_b_real",
            company_id="sup_b",
            component_id="comp_wafer",
            capability_type="EUV lithography and CoWoS packaging foundry",
            annual_capacity_value=None,
            capacity_unit=None,
            period="2026",
            measurement_status="unknown",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
        SupplierCapabilityRecord(
            capability_id="cap_c_unk_real",
            company_id="sup_c_unk",
            component_id="comp_wafer",
            capability_type="EUV lithography and CoWoS packaging foundry",
            annual_capacity_value=None,
            capacity_unit=None,
            period="2026",
            measurement_status="unknown",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
        SupplierCapabilityRecord(
            capability_id="cap_d_hq_real",
            company_id="sup_d_hq",
            component_id="comp_wafer",
            capability_type="EUV lithography and CoWoS packaging foundry",
            annual_capacity_value=None,
            capacity_unit=None,
            period="2026",
            measurement_status="unknown",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
        SupplierCapabilityRecord(
            capability_id="cap_e_nocowos_real",
            company_id="sup_e_nocowos",
            component_id="comp_wafer",
            capability_type="EUV lithography and EMIB packaging foundry",
            annual_capacity_value=None,
            capacity_unit=None,
            period="2026",
            measurement_status="unknown",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
    ]
    rels = [
        SupplyRelationshipRecord(
            relationship_id="rel_a_b1",
            supplier_id="sup_a",
            customer_id="buyer_1",
            component_id="comp_wafer",
            product_id="prod_b1_gpu",
            relationship_type="foundry",
            evidence_status="disclosed",
            relationship_scope="Wafer foundry",
            evidence_url="https://www.sec.gov/test1",
            supporting_excerpt="We purchase wafers from Supplier A.",
            evidence_date="2026-02-01",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            provenance_note="Test SEC 10-K disclosure",
        ),
        SupplyRelationshipRecord(
            relationship_id="rel_a_b2",
            supplier_id="sup_a",
            customer_id="buyer_2",
            component_id="comp_wafer",
            product_id="prod_b2_srv",
            relationship_type="foundry",
            evidence_status="disclosed",
            relationship_scope="Wafer foundry",
            evidence_url="https://www.sec.gov/test2",
            supporting_excerpt="We purchase wafers from Supplier A.",
            evidence_date="2026-02-01",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            provenance_note="Test SEC 10-K disclosure",
        ),
    ]
    if sup_b_qualified_for_buyers:
        rels.extend(
            [
                SupplyRelationshipRecord(
                    relationship_id="rel_b_b1_qual",
                    supplier_id="sup_b",
                    customer_id="buyer_1",
                    component_id="comp_wafer",
                    product_id="prod_b1_gpu",
                    relationship_type="qualified_backup_foundry",
                    evidence_status="disclosed",
                    relationship_scope="Qualified backup wafer foundry",
                    evidence_url="https://www.sec.gov/test_b1",
                    supporting_excerpt="Supplier B is qualified for EUV wafer backup supply.",
                    evidence_date="2026-02-01",
                    source_id="src_sec_edgar",
                    retrieval_date="2026-12-17",
                    provenance_note="Test SEC disclosed backup qualification",
                ),
                SupplyRelationshipRecord(
                    relationship_id="rel_b_b2_qual",
                    supplier_id="sup_b",
                    customer_id="buyer_2",
                    component_id="comp_wafer",
                    product_id="prod_b2_srv",
                    relationship_type="qualified_backup_foundry",
                    evidence_status="disclosed",
                    relationship_scope="Qualified backup wafer foundry",
                    evidence_url="https://www.sec.gov/test_b2",
                    supporting_excerpt="Supplier B is qualified for EUV wafer backup supply.",
                    evidence_date="2026-02-01",
                    source_id="src_sec_edgar",
                    retrieval_date="2026-12-17",
                    provenance_note="Test SEC disclosed backup qualification",
                ),
            ]
        )

    fin_invs = [
        InventoryRecord(
            inventory_id="inv_b1_fin",
            company_id="buyer_1",
            facility_id=None,
            item_id=None,
            item_type="Balance sheet inventory",
            inventory_class="financial_balance_sheet",
            usable_for_physical_stock=False,
            quantity_or_value=5000000000.0,
            unit="USD",
            period="2026",
            measurement_status="disclosed",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            provenance_note="Financial USD balance sheet record (non-physical)",
        )
    ]
    scen_caps = [
        SupplierCapabilityRecord(
            capability_id="scen_cap_a",
            company_id="sup_a",
            component_id="comp_wafer",
            capability_type="Scenario wafer cap",
            annual_capacity_value=120000.0,
            capacity_unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            lead_time_days=60.0,
            lead_time_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            evidence_status="scenario-only",
        ),
        SupplierCapabilityRecord(
            capability_id="scen_cap_b",
            company_id="sup_b",
            component_id="comp_wafer",
            capability_type="Scenario alternative EUV cap",
            annual_capacity_value=sup_b_capacity,
            capacity_unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            lead_time_days=45.0,
            lead_time_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            evidence_status="scenario-only",
        ),
        SupplierCapabilityRecord(
            capability_id="scen_cap_d_hq",
            company_id="sup_d_hq",
            component_id="comp_wafer",
            capability_type="Scenario HQ-only cap should never allocate",
            annual_capacity_value=90000.0,
            capacity_unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            lead_time_days=30.0,
            lead_time_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            evidence_status="scenario-only",
        ),
        SupplierCapabilityRecord(
            capability_id="scen_cap_e_nocowos",
            company_id="sup_e_nocowos",
            component_id="comp_wafer",
            capability_type="Scenario EMIB packaging wafer cap",
            annual_capacity_value=90000.0,
            capacity_unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            lead_time_days=30.0,
            lead_time_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            evidence_status="scenario-only",
        ),
    ]
    scen_invs = [
        InventoryRecord(
            inventory_id="scen_inv_b1",
            company_id="buyer_1",
            facility_id=None,
            item_id="comp_wafer",
            item_type="Scenario physical wafers",
            inventory_class="scenario_physical_stock",
            usable_for_physical_stock=True,
            quantity_or_value=10000.0,
            unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="Scenario buffer stock",
        )
    ]
    scen_reqs = [
        BuyerRequirementRecord(
            requirement_id="scen_req_b1",
            buyer_company_id="buyer_1",
            component_id="comp_wafer",
            product_id="prod_b1_gpu",
            demand_value=50000.0,
            unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="Scenario demand B1",
        ),
        BuyerRequirementRecord(
            requirement_id="scen_req_b2",
            buyer_company_id="buyer_2",
            component_id="comp_wafer",
            product_id="prod_b2_srv",
            demand_value=40000.0,
            unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="Scenario demand B2",
        ),
    ]
    scen_rels: list[SupplyRelationshipRecord] = []
    if scen_only_buyer_c:
        scen_rels.append(
            SupplyRelationshipRecord(
                relationship_id="scen_rel_a_bscen",
                supplier_id="sup_a",
                customer_id="buyer_scen",
                component_id="comp_wafer",
                relationship_type="scenario_supply",
                evidence_status="scenario-only",
                relationship_scope="Scenario-only customer link",
                source_id="src_phase_o1_scenario",
                retrieval_date="2026-12-17",
                period="2026",
                provenance_note="Scenario-only test relationship",
            )
        )
        scen_reqs.append(
            BuyerRequirementRecord(
                requirement_id="scen_req_bscen",
                buyer_company_id="buyer_scen",
                component_id="comp_wafer",
                demand_value=10000.0,
                unit="wafer_300mm",
                period="2026",
                measurement_status="scenario",
                source_id="src_phase_o1_scenario",
                retrieval_date="2026-12-17",
                provenance_note="Scenario demand B_SCEN",
            )
        )

    return OperationalProfileBundle(
        registry=_registry(),
        companies=companies,
        facilities=facilities,
        products=products,
        components=components,
        bom_items=[],
        capabilities=caps,
        relationships=rels,
        inventories=fin_invs,
        buyer_requirements=[],
        scenario_relationships=scen_rels,
        scenario_capabilities=scen_caps,
        scenario_inventories=scen_invs,
        scenario_requirements=scen_reqs,
        table_reports=[],
        coverage_summary={},
        quality_summary={},
    )


def test_evidence_only_vs_scenario_strict_isolation() -> None:
    """
    Scenario relationships, capabilities, inventories, and requirements must NEVER affect
    evidence_only outputs OR pollute totals_actual_evidence in scenario_stress_test mode.
    """
    bundle = _synthetic_bundle(sup_b_capacity=100000.0, sup_b_qualified_for_buyers=True, scen_only_buyer_c=True)

    res_ev = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(
            industry="electronics",
            disrupted_supplier_id="sup_a",
            component_id="comp_wafer",
            mode="evidence_only",
            required_spec_keywords=("EUV",),
        ),
    )
    assert res_ev["mode"] == "evidence_only"
    assert res_ev["totals_scenario_stress_test"] is None
    assert res_ev["totals_actual_evidence"]["affected_buyer_count"] == 2
    assert res_ev["totals_actual_evidence"]["disclosed_or_verified_relationships"] == 2
    assert res_ev["totals_actual_evidence"]["candidate_relationships_unverified"] == 0
    assert res_ev["totals_actual_evidence"]["excluded_financial_balance_sheet_records"] == 1
    assert res_ev["totals_actual_evidence"]["physical_shortage_calculable_from_real_data_only"] is False
    assert all(b["buyer_company_id"] != "buyer_scen" for b in res_ev["affected_buyers"])

    for buyer in res_ev["affected_buyers"]:
        assert buyer["demand"]["quantity"] is None
        assert buyer["inventory"]["usable_physical_quantity"] is None
        assert buyer["total_alternative_allocated"] == 0.0
        assert buyer["residual_unmet_demand"] is None
        assert buyer["shortage_status"] == "unknown_insufficient_operational_data"
    assert all(a["capacity_availability"] == "unknown" for a in res_ev["alternative_suppliers_assessed"])

    # In scenario_stress_test mode, buyer_scen enters ONLY totals_scenario_stress_test, never totals_actual_evidence
    res_sc = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(
            industry="electronics",
            disrupted_supplier_id="sup_a",
            component_id="comp_wafer",
            mode="scenario_stress_test",
            required_spec_keywords=("EUV",),
        ),
    )
    assert res_sc["totals_actual_evidence"]["affected_buyer_count"] == 2  # NOT 3!
    assert res_sc["totals_scenario_stress_test"]["total_affected_buyers_including_scenario"] == 3
    assert res_sc["totals_scenario_stress_test"]["scenario_relationships_used"] == 1


def test_alternative_supplier_successful_allocation_when_sufficient_and_qualified() -> None:
    """Qualified alternative with manufacturing plant, valid specs, and sufficient capacity satisfies all unmet demand."""
    bundle = _synthetic_bundle(sup_b_capacity=120000.0, sup_b_qualified_for_buyers=True, scen_only_buyer_c=False)
    res = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(
            industry="electronics",
            disrupted_supplier_id="sup_a",
            component_id="comp_wafer",
            mode="scenario_stress_test",
            required_spec_keywords=("EUV", "CoWoS"),
        ),
    )
    totals = res["totals_scenario_stress_test"]
    assert totals["total_scenario_demand"] == 90000.0
    assert totals["total_scenario_inventory_applied"] == 10000.0
    assert totals["total_alternative_capacity_allocated"] == 80000.0
    assert totals["total_residual_unmet_demand"] == 0.0

    for b in res["affected_buyers"]:
        assert (b["inventory"]["applied_quantity"] + b["total_alternative_allocated"] + b["residual_unmet_demand"]) == b["demand"]["quantity"]
    by_buyer = {b["buyer_company_id"]: b for b in res["affected_buyers"]}
    assert by_buyer["buyer_1"]["alternative_allocations"][0]["alternative_supplier_id"] == "sup_b"
    assert by_buyer["buyer_1"]["alternative_allocations"][0]["eligibility"] == "eligible"
    assert by_buyer["buyer_1"]["alternative_allocations"][0]["qualification_status"] == "qualified_disclosed"
    assert by_buyer["buyer_1"]["alternative_allocations"][0]["lead_time_days"] == 45.0
    assert by_buyer["buyer_2"]["alternative_allocations"][0]["remaining_pool_capacity"] == 40000.0


def test_alternative_supplier_insufficient_capacity_and_multi_buyer_competition() -> None:
    """Multiple competing buyers cannot exceed shared pooled capacity (55,000), and demand = inv + alt + residual."""
    bundle = _synthetic_bundle(sup_b_capacity=55000.0, sup_b_qualified_for_buyers=True, scen_only_buyer_c=False)
    res = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(
            industry="electronics",
            disrupted_supplier_id="sup_a",
            component_id="comp_wafer",
            mode="scenario_stress_test",
            required_spec_keywords=("EUV",),
        ),
    )
    totals = res["totals_scenario_stress_test"]
    # Buyer 1 needs 50,000 - 10,000 inv = 40,000 -> leaves 15,000 in sup_b pool
    # Buyer 2 needs 40,000 - 0 inv = 40,000 -> receives capped remaining 15,000, leaving 25,000 residual shortage
    assert totals["total_scenario_demand"] == 90000.0
    assert totals["total_scenario_inventory_applied"] == 10000.0
    assert totals["total_alternative_capacity_allocated"] == 55000.0
    assert totals["total_residual_unmet_demand"] == 25000.0
    assert (
        totals["total_scenario_inventory_applied"]
        + totals["total_alternative_capacity_allocated"]
        + totals["total_residual_unmet_demand"]
    ) == totals["total_scenario_demand"]

    by_buyer = {b["buyer_company_id"]: b for b in res["affected_buyers"]}
    assert by_buyer["buyer_1"]["total_alternative_allocated"] == 40000.0
    assert by_buyer["buyer_1"]["residual_unmet_demand"] == 0.0
    assert by_buyer["buyer_2"]["total_alternative_allocated"] == 15000.0
    assert by_buyer["buyer_2"]["residual_unmet_demand"] == 25000.0


def test_alternative_rejection_unqualified_incompatible_hq_and_unknown_capacity() -> None:
    """
    Missing qualification (by default), incompatible specs, HQ-only facilities, and unknown capacity
    must ALL allocate 0 units.
    """
    bundle = _synthetic_bundle(sup_b_capacity=120000.0, sup_b_qualified_for_buyers=False, scen_only_buyer_c=False)
    res = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(
            industry="electronics",
            disrupted_supplier_id="sup_a",
            component_id="comp_wafer",
            mode="scenario_stress_test",
            required_spec_keywords=("EUV", "CoWoS"),
        ),
    )
    totals = res["totals_scenario_stress_test"]
    assert totals["total_alternative_capacity_allocated"] == 0.0
    assert totals["total_residual_unmet_demand"] == 80000.0

    alts = {(a["buyer_company_id"], a["candidate_supplier_id"]): a for a in res["alternative_suppliers_assessed"]}
    assert alts[("buyer_1", "sup_b")]["eligibility"] == "conditionally_eligible"
    assert alts[("buyer_1", "sup_b")]["qualification_status"] == "unqualified"
    assert alts[("buyer_1", "sup_d_hq")]["eligibility"] == "ineligible"
    assert alts[("buyer_1", "sup_d_hq")]["headquarters_only"] is True
    assert alts[("buyer_1", "sup_e_nocowos")]["eligibility"] == "ineligible"
    assert alts[("buyer_1", "sup_e_nocowos")]["technical_spec_compatible"] is False
    assert alts[("buyer_1", "sup_c_unk")]["eligibility"] == "ineligible" or alts[("buyer_1", "sup_c_unk")]["capacity_availability"] == "unknown"


def test_invalid_unit_and_period_mismatch_rejected() -> None:
    """Mismatched scenario units or periods and invalid simulation period strings must raise ValueError / ScenarioConsistencyError."""
    bundle = _synthetic_bundle(scen_only_buyer_c=False)
    bundle.scenario_inventories[0] = InventoryRecord(
        inventory_id="scen_inv_b1",
        company_id="buyer_1",
        facility_id=None,
        item_id="comp_wafer",
        item_type="Mismatched stock",
        inventory_class="scenario_physical_stock",
        usable_for_physical_stock=True,
        quantity_or_value=10000.0,
        unit="seat_set",
        period="2026",
        measurement_status="scenario",
        source_id="src_phase_o1_scenario",
        retrieval_date="2026-12-17",
        provenance_note="Mismatched unit scenario test",
    )
    with pytest.raises(ScenarioConsistencyError):
        validate_scenario_consistency(
            companies=bundle.companies,
            products=bundle.products,
            components=bundle.components,
            bom_items=bundle.bom_items,
            real_relationships=bundle.relationships,
            scenario_relationships=bundle.scenario_relationships,
            scenario_capabilities=bundle.scenario_capabilities,
            scenario_inventories=bundle.scenario_inventories,
            scenario_requirements=bundle.scenario_requirements,
            strict=True,
        )

    bundle_q4 = _synthetic_bundle(scen_only_buyer_c=False)
    bundle_q4.scenario_inventories[0] = InventoryRecord(
        inventory_id="scen_inv_b1",
        company_id="buyer_1",
        facility_id=None,
        item_id="comp_wafer",
        item_type="Wrong period stock",
        inventory_class="scenario_physical_stock",
        usable_for_physical_stock=True,
        quantity_or_value=10000.0,
        unit="wafer_300mm",
        period="2026-Q4",
        measurement_status="scenario",
        source_id="src_phase_o1_scenario",
        retrieval_date="2026-12-17",
        provenance_note="Mismatched period scenario test",
    )
    with pytest.raises(ScenarioConsistencyError):
        run_operational_simulation(
            bundle_q4,
            OperationalSimulationRequest(
                disrupted_supplier_id="sup_a",
                component_id="comp_wafer",
                mode="scenario_stress_test",
            ),
        )

    # Invalid period string rejected in evidence_only mode too
    bundle_ok = _synthetic_bundle(scen_only_buyer_c=False)
    with pytest.raises(ValueError):
        run_operational_simulation(
            bundle_ok,
            OperationalSimulationRequest(
                disrupted_supplier_id="sup_a",
                component_id="comp_wafer",
                mode="evidence_only",
                period="bad-period-text",
            ),
        )
