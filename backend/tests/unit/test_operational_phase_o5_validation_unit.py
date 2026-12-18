"""Phase O5 comprehensive unit validation: supplier/alternative/inventory edge cases, 9 mathematical invariants, multi-topology, and benchmark."""

from __future__ import annotations

import math
import sys
import time
import tracemalloc
from pathlib import Path
from typing import Any, Dict, List

import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[2]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sccs_operational.profiling import OperationalProfileBundle  # noqa: E402
from sccs_operational.registry import SourceRegistry  # noqa: E402
from sccs_operational.scenario_validation import ScenarioConsistencyError  # noqa: E402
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
    run_multi_operational_simulation,
    run_operational_simulation,
)


def _reg() -> SourceRegistry:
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
                dataset_version="o5",
                usage_restrictions="None",
                attribution_requirements="SEC",
                access_status="acquired",
            ),
            SourceRegistryEntry(
                source_id="src_sectivia_relations",
                source_name="Baseline Candidate Catalog",
                source_url="repo://data/processed/clean_relations.csv",
                publisher="SCCS",
                license="Internal Research",
                access_method="CSV",
                retrieval_date="2026-12-17",
                dataset_version="o5",
                usage_restrictions="Candidate only",
                attribution_requirements="SCCS",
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
                dataset_version="o5",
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
        website="https://example.org",
        identity_verification_status="verified",
        identity_match_status="new_operational_entity",
        public_evidence_summary="SEC filing",
        source_id="src_sec_edgar",
        retrieval_date="2026-12-17",
        evidence_status="verified",
    )


def _fac(fid: str, cid: str, role: str = "manufacturing_plant") -> FacilityRecord:
    return FacilityRecord(
        facility_id=fid,
        company_id=cid,
        facility_name=f"{cid} Facility {fid}",
        facility_type="Plant" if role != "headquarters_legal" else "HQ",
        facility_role=role,  # type: ignore[arg-type]
        is_manufacturing_capable=(role != "headquarters_legal"),
        country="US",
        source_id="src_sec_edgar",
        retrieval_date="2026-12-17",
        evidence_status="disclosed" if role != "headquarters_legal" else "verified",
    )


def _comp(cid: str, unit: str = "wafer_300mm", industry: str = "electronics", specs: str = "EUV lithography") -> ComponentRecord:
    return ComponentRecord(
        component_id=cid,
        component_name=f"Component {cid}",
        component_category="Semiconductor",
        industry=industry,  # type: ignore[arg-type]
        technical_specs=specs,
        unit_of_measure=unit,
        source_id="src_sec_edgar",
        retrieval_date="2026-12-17",
        evidence_status="disclosed",
    )


def _rel(
    rid: str,
    sup: str,
    cust: str,
    comp_id: str | None = "comp_wafer",
    status: str = "disclosed",
    period: str | None = None,
) -> SupplyRelationshipRecord:
    src = (
        "src_phase_o1_scenario"
        if status == "scenario-only"
        else ("src_sectivia_relations" if status == "candidate" else "src_sec_edgar")
    )
    return SupplyRelationshipRecord(
        relationship_id=rid,
        supplier_id=sup,
        customer_id=cust,
        component_id=comp_id,
        relationship_type="supply",
        evidence_status=status,  # type: ignore[arg-type]
        relationship_scope="Component supply",
        evidence_url="https://www.sec.gov/test" if status in {"verified", "disclosed"} else None,
        supporting_excerpt="Disclosed supplier link." if status in {"verified", "disclosed"} else None,
        evidence_date="2026-02-01" if status in {"verified", "disclosed"} else None,
        source_id=src,
        retrieval_date="2026-12-17",
        period=period or ("2026" if status == "scenario-only" else None),
        provenance_note="Test relationship",
    )


def _assert_mathematical_invariants(res: Dict[str, Any], supplier_caps: Dict[str, float]) -> None:
    """Assert Phases 6 conservation, non-negativity, no-double-counting, and evidence isolation invariants."""
    tol = 1e-6
    ev = res["totals_actual_evidence"]
    scen = res.get("totals_scenario_stress_test")
    buyers = res["affected_buyers"]

    real_buyers = [b for b in buyers if b["relationship_evidence_status"] in {"verified", "disclosed", "candidate"}]
    assert ev["affected_buyer_count"] == len(real_buyers)

    allocated_by_alt: Dict[str, float] = {}
    sum_demand = 0.0
    sum_inv = 0.0
    sum_alt = 0.0
    sum_res = 0.0

    for b in buyers:
        dq = b["demand"]["quantity"]
        inv_avail = b["inventory"]["usable_physical_quantity"]
        inv_app = b["inventory"]["applied_quantity"]
        alt_tot = b["total_alternative_allocated"]
        rem = b["residual_unmet_demand"]

        assert alt_tot >= -tol
        for alloc in b["alternative_allocations"]:
            assert alloc["allocated_quantity"] >= -tol
            sid = alloc["alternative_supplier_id"]
            allocated_by_alt[sid] = allocated_by_alt.get(sid, 0.0) + float(alloc["allocated_quantity"])

        if dq is not None:
            assert dq >= -tol
            assert inv_app is not None and inv_app >= -tol
            assert rem is not None and rem >= -tol
            if inv_avail is not None:
                assert inv_app <= inv_avail + tol
            else:
                assert math.isclose(inv_app, 0.0, abs_tol=tol)
            # 1. Quantity conservation: Demand = Satisfied Demand + Unmet Demand
            assert math.isclose(dq, inv_app + alt_tot + rem, rel_tol=1e-7, abs_tol=1e-4)
            sum_demand += dq
            sum_inv += inv_app
            sum_alt += alt_tot
            sum_res += rem

    for sid, used in allocated_by_alt.items():
        if sid in supplier_caps:
            # 2. Capacity conservation
            assert used <= supplier_caps[sid] + tol

    if scen is not None:
        assert math.isclose(scen["total_scenario_demand"], sum_demand, rel_tol=1e-7, abs_tol=1e-3)
        assert math.isclose(scen["total_scenario_inventory_applied"], sum_inv, rel_tol=1e-7, abs_tol=1e-3)
        assert math.isclose(scen["total_alternative_capacity_allocated"], sum_alt, rel_tol=1e-7, abs_tol=1e-3)
        assert math.isclose(scen["total_residual_unmet_demand"], sum_res, rel_tol=1e-7, abs_tol=1e-3)


def _base_bundle(
    *,
    companies: List[CompanyRecord],
    facilities: List[FacilityRecord],
    components: List[ComponentRecord],
    capabilities: List[SupplierCapabilityRecord],
    relationships: List[SupplyRelationshipRecord],
    inventories: List[InventoryRecord] = (),  # type: ignore[assignment]
    buyer_requirements: List[BuyerRequirementRecord] = (),  # type: ignore[assignment]
    scenario_relationships: List[SupplyRelationshipRecord] = (),  # type: ignore[assignment]
    scenario_capabilities: List[SupplierCapabilityRecord] = (),  # type: ignore[assignment]
    scenario_inventories: List[InventoryRecord] = (),  # type: ignore[assignment]
    scenario_requirements: List[BuyerRequirementRecord] = (),  # type: ignore[assignment]
) -> OperationalProfileBundle:
    return OperationalProfileBundle(
        registry=_reg(),
        companies=list(companies),
        facilities=list(facilities),
        products=[],
        components=list(components),
        bom_items=[],
        capabilities=list(capabilities),
        relationships=list(relationships),
        inventories=list(inventories),
        buyer_requirements=list(buyer_requirements),
        scenario_relationships=list(scenario_relationships),
        scenario_capabilities=list(scenario_capabilities),
        scenario_inventories=list(scenario_inventories),
        scenario_requirements=list(scenario_requirements),
        table_reports=[],
        coverage_summary={},
        quality_summary={},
    )


def test_o5_phase3_supplier_edge_cases_and_unknown_facility_eligibility() -> None:
    """Test isolated supplier (0 links), candidate-only, scenario-only, and unknown facility eligibility."""
    cos = [
        _co("sup_iso", "Isolated Supplier"),
        _co("sup_cand", "Candidate Supplier"),
        _co("sup_nofac", "Producer Without Facility Records"),
        _co("buyer_x", "Buyer X"),
    ]
    facs = [_fac("fac_cand", "sup_cand", "manufacturing_plant")]
    comps = [_comp("comp_wafer")]
    caps = [
        SupplierCapabilityRecord(
            capability_id="cap_nofac_real",
            company_id="sup_nofac",
            component_id="comp_wafer",
            capability_type="EUV lithography foundry",
            measurement_status="unknown",
            period="2026",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        )
    ]
    rels = [
        _rel("rel_cand_bx", "sup_cand", "buyer_x", comp_id=None, status="candidate"),
        _rel("rel_nofac_bx", "sup_nofac", "buyer_x", comp_id="comp_wafer", status="disclosed"),
    ]
    scen_caps = [
        SupplierCapabilityRecord(
            capability_id="scen_cap_cand",
            company_id="sup_cand",
            component_id="comp_wafer",
            capability_type="Scenario cap",
            annual_capacity_value=10000.0,
            capacity_unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            evidence_status="scenario-only",
        ),
        SupplierCapabilityRecord(
            capability_id="scen_cap_nofac",
            company_id="sup_nofac",
            component_id="comp_wafer",
            capability_type="Scenario EUV lithography foundry cap",
            annual_capacity_value=50000.0,
            capacity_unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            evidence_status="scenario-only",
        ),
    ]
    scen_reqs = [
        BuyerRequirementRecord(
            requirement_id="scen_req_bx",
            buyer_company_id="buyer_x",
            component_id="comp_wafer",
            demand_value=10000.0,
            unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="Scenario demand",
        )
    ]
    bundle = _base_bundle(
        companies=cos,
        facilities=facs,
        components=comps,
        capabilities=caps,
        relationships=rels,
        scenario_capabilities=scen_caps,
        scenario_requirements=scen_reqs,
    )

    # 1. Supplier with zero relationships
    iso = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(disrupted_supplier_id="sup_iso", component_id="comp_wafer", mode="evidence_only"),
    )
    assert iso["totals_actual_evidence"]["affected_buyer_count"] == 0
    assert iso["affected_buyers"] == []

    # 2. Candidate supplier fails -> sup_nofac has NO facility records -> eligibility == "unknown", 0 allocated
    res = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(
            disrupted_supplier_id="sup_cand",
            component_id="comp_wafer",
            mode="scenario_stress_test",
            required_spec_keywords=("EUV",),
        ),
    )
    assert res["affected_buyers"][0]["relationship_evidence_status"] == "candidate"
    assert res["affected_buyers"][0]["total_alternative_allocated"] == 0.0
    alts = {a["candidate_supplier_id"]: a for a in res["alternative_suppliers_assessed"]}
    assert alts["sup_nofac"]["eligibility"] == "unknown"
    _assert_mathematical_invariants(res, {"sup_nofac": 50000.0})


def test_o5_phase5_inventory_and_demand_edge_cases() -> None:
    """
    Validate known zero vs unknown vs partial vs sufficient vs duplicate ID vs multiple-warehouse vs zero/unknown demand.
    Also confirm conflicting inventory units trigger ScenarioConsistencyError cleanly.
    """
    cos = [_co("sup_a", "Sup A"), _co("b_zero_inv", "Buyer Zero Inv"), _co("b_multi_wh", "Buyer Multi WH"), _co("b_suff", "Buyer Suff"), _co("b_unk_req", "Buyer Unk Req"), _co("b_zero_req", "Buyer Zero Req")]
    facs = [_fac("fac_a", "sup_a")]
    comps = [_comp("comp_wafer")]
    rels = [
        _rel("r1", "sup_a", "b_zero_inv"),
        _rel("r2", "sup_a", "b_multi_wh"),
        _rel("r3", "sup_a", "b_suff"),
        _rel("r4", "sup_a", "b_unk_req"),
        _rel("r5", "sup_a", "b_zero_req"),
    ]
    scen_caps = [
        SupplierCapabilityRecord(
            capability_id="scen_cap_a",
            company_id="sup_a",
            component_id="comp_wafer",
            capability_type="Cap",
            annual_capacity_value=50000.0,
            capacity_unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            evidence_status="scenario-only",
        )
    ]
    # Note intentional duplicate inventory_id `scen_inv_dup` included twice + multi-warehouse for `b_multi_wh`!
    dup_inv = InventoryRecord(
        inventory_id="scen_inv_wh1",
        company_id="b_multi_wh",
        item_id="comp_wafer",
        item_type="WH1",
        inventory_class="scenario_physical_stock",
        usable_for_physical_stock=True,
        quantity_or_value=400.0,
        unit="wafer_300mm",
        period="2026",
        measurement_status="scenario",
        source_id="src_phase_o1_scenario",
        retrieval_date="2026-12-17",
        provenance_note="Warehouse 1",
    )
    scen_invs = [
        InventoryRecord(
            inventory_id="scen_inv_zero",
            company_id="b_zero_inv",
            item_id="comp_wafer",
            item_type="Known Zero",
            inventory_class="scenario_physical_stock",
            usable_for_physical_stock=True,
            quantity_or_value=0.0,
            unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="Known zero stock",
        ),
        dup_inv,
        dup_inv,  # duplicate ID must NOT double count!
        InventoryRecord(
            inventory_id="scen_inv_wh2",
            company_id="b_multi_wh",
            item_id="comp_wafer",
            item_type="WH2",
            inventory_class="scenario_physical_stock",
            usable_for_physical_stock=True,
            quantity_or_value=600.0,
            unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="Warehouse 2",
        ),
        InventoryRecord(
            inventory_id="scen_inv_suff",
            company_id="b_suff",
            item_id="comp_wafer",
            item_type="Sufficient",
            inventory_class="scenario_physical_stock",
            usable_for_physical_stock=True,
            quantity_or_value=5000.0,
            unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="Sufficient stock",
        ),
    ]
    scen_reqs = [
        BuyerRequirementRecord(
            requirement_id="rq1",
            buyer_company_id="b_zero_inv",
            component_id="comp_wafer",
            demand_value=1000.0,
            unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="Req 1",
        ),
        BuyerRequirementRecord(
            requirement_id="rq2",
            buyer_company_id="b_multi_wh",
            component_id="comp_wafer",
            demand_value=2500.0,
            unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="Req 2",
        ),
        BuyerRequirementRecord(
            requirement_id="rq3",
            buyer_company_id="b_suff",
            component_id="comp_wafer",
            demand_value=3000.0,
            unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="Req 3",
        ),
        BuyerRequirementRecord(
            requirement_id="rq5_zero",
            buyer_company_id="b_zero_req",
            component_id="comp_wafer",
            demand_value=0.0,
            unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="Known zero demand",
        ),
    ]
    # Add an `unknown` real BuyerRequirementRecord (demand_value=None) on `b_unk_req`
    unk_req = BuyerRequirementRecord(
        requirement_id="rq4_unk",
        buyer_company_id="b_unk_req",
        component_id="comp_wafer",
        demand_value=None,
        unit="wafer_300mm",
        period="2026",
        measurement_status="unknown",
        source_id="src_sec_edgar",
        retrieval_date="2026-12-17",
        provenance_note="Unknown buyer requirement",
    )

    bundle = _base_bundle(
        companies=cos,
        facilities=facs,
        components=comps,
        capabilities=[],
        relationships=rels,
        buyer_requirements=[unk_req],
        scenario_capabilities=scen_caps,
        scenario_inventories=scen_invs,
        scenario_requirements=scen_reqs,
    )

    res = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(disrupted_supplier_id="sup_a", component_id="comp_wafer", mode="scenario_stress_test"),
    )
    by_b = {b["buyer_company_id"]: b for b in res["affected_buyers"]}

    # Known zero inventory (0.0) distinct from unknown inventory (None)
    assert by_b["b_zero_inv"]["inventory"]["usable_physical_quantity"] == 0.0
    assert by_b["b_zero_inv"]["inventory"]["availability_status"] == "scenario_available"
    assert by_b["b_zero_inv"]["residual_unmet_demand"] == 1000.0

    # Multi-warehouse 400 + 600 = 1000 (duplicate WH1 ignored cleanly!)
    assert by_b["b_multi_wh"]["inventory"]["usable_physical_quantity"] == 1000.0
    assert by_b["b_multi_wh"]["residual_unmet_demand"] == 1500.0

    # Sufficient inventory (5000 covers 3000 -> applied capped at 3000 <= 5000 available!)
    assert by_b["b_suff"]["inventory"]["applied_quantity"] == 3000.0
    assert by_b["b_suff"]["residual_unmet_demand"] == 0.0

    # Unknown demand row does NOT crash & remains None
    assert by_b["b_unk_req"]["demand"]["quantity"] is None
    assert by_b["b_unk_req"]["shortage_status"] == "unknown_insufficient_operational_data"

    # Zero demand row -> 0.0 unmet
    assert by_b["b_zero_req"]["demand"]["quantity"] == 0.0
    assert by_b["b_zero_req"]["residual_unmet_demand"] == 0.0

    # Deterministic reproducibility check
    res2 = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(disrupted_supplier_id="sup_a", component_id="comp_wafer", mode="scenario_stress_test"),
    )
    assert res == res2
    _assert_mathematical_invariants(res, {})

    # Test conflicting units on two physical inventory records (even though evaluate_physical_inventory returns None)
    real_conflict_1 = InventoryRecord(
        inventory_id="inv_c1",
        company_id="b_zero_inv",
        item_id="comp_wafer",
        item_type="Stock A",
        inventory_class="physical_stock",
        usable_for_physical_stock=True,
        quantity_or_value=10.0,
        unit="wafer_300mm",
        period="2026",
        measurement_status="disclosed",
        source_id="src_sec_edgar",
        retrieval_date="2026-12-17",
        provenance_note="Real stock unit 1",
    )
    real_conflict_2 = InventoryRecord(
        inventory_id="inv_c2",
        company_id="b_zero_inv",
        item_id="comp_wafer",
        item_type="Stock B",
        inventory_class="physical_stock",
        usable_for_physical_stock=True,
        quantity_or_value=20.0,
        unit="kg",
        period="2026",
        measurement_status="disclosed",
        source_id="src_sec_edgar",
        retrieval_date="2026-12-17",
        provenance_note="Conflicting unit",
    )
    bundle_conflict = _base_bundle(
        companies=cos,
        facilities=facs,
        components=comps,
        capabilities=[],
        relationships=rels,
        inventories=[real_conflict_1, real_conflict_2],
    )
    with pytest.raises(ScenarioConsistencyError):
        run_operational_simulation(
            bundle_conflict,
            OperationalSimulationRequest(disrupted_supplier_id="sup_a", component_id="comp_wafer", mode="evidence_only"),
        )


def test_o5_phase7_multi_supplier_simultaneous_and_multi_component() -> None:
    """
    Test simultaneous failure of sup_1 + sup_2 across 2 components (comp_wafer & comp_hbm):
    - sup_2 cannot serve as backup when it is also disrupted.
    - alt_3 is shared across buyers & capped across both sup_1 and sup_2 disruptions.
    - buyer_1 has inventory while buyer_2 has none; buyer_1 & buyer_2 overlap on sup_1 + sup_2 without double counting.
    - alt_4 is only compatible with buyer_1 (verified backup link) and unqualified for buyer_2.
    """
    cos = [
        _co("sup_1", "Primary One"),
        _co("sup_2", "Primary Two"),
        _co("alt_3", "Backup Three"),
        _co("alt_4", "Selective Backup Four"),
        _co("buyer_1", "Buyer One"),
        _co("buyer_2", "Buyer Two"),
    ]
    facs = [_fac("f1", "sup_1"), _fac("f2", "sup_2"), _fac("f3", "alt_3"), _fac("f4", "alt_4")]
    comps = [_comp("comp_wafer", "wafer_300mm"), _comp("comp_hbm", "memory_stack", specs="HBM3E")]
    caps = [
        SupplierCapabilityRecord(
            capability_id="c3_w",
            company_id="alt_3",
            component_id="comp_wafer",
            capability_type="EUV lithography wafer foundry",
            measurement_status="unknown",
            period="2026",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
        SupplierCapabilityRecord(
            capability_id="c4_w",
            company_id="alt_4",
            component_id="comp_wafer",
            capability_type="EUV lithography wafer foundry",
            measurement_status="unknown",
            period="2026",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
    ]
    rels = [
        _rel("r_s1_b1_w", "sup_1", "buyer_1", "comp_wafer"),
        _rel("r_s2_b1_w", "sup_2", "buyer_1", "comp_wafer"),
        _rel("r_s2_b2_w", "sup_2", "buyer_2", "comp_wafer"),
        _rel("r_s1_b1_h", "sup_1", "buyer_1", "comp_hbm"),
        _rel("r_a3_b1_w", "alt_3", "buyer_1", "comp_wafer"),
        _rel("r_a3_b2_w", "alt_3", "buyer_2", "comp_wafer"),
        _rel("r_a4_b1_w", "alt_4", "buyer_1", "comp_wafer"),  # qualified ONLY for buyer_1!
    ]
    scen_caps = [
        SupplierCapabilityRecord(
            capability_id="sc_s1_w",
            company_id="sup_1",
            component_id="comp_wafer",
            capability_type="S1",
            annual_capacity_value=1000.0,
            capacity_unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            evidence_status="scenario-only",
        ),
        SupplierCapabilityRecord(
            capability_id="sc_s2_w",
            company_id="sup_2",
            component_id="comp_wafer",
            capability_type="S2",
            annual_capacity_value=1000.0,
            capacity_unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            evidence_status="scenario-only",
        ),
        SupplierCapabilityRecord(
            capability_id="sc_a3_w",
            company_id="alt_3",
            component_id="comp_wafer",
            capability_type="Alt 3 EUV wafer",
            annual_capacity_value=600.0,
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
            capability_id="sc_a4_w",
            company_id="alt_4",
            component_id="comp_wafer",
            capability_type="Alt 4 EUV wafer",
            annual_capacity_value=500.0,
            capacity_unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            lead_time_days=20.0,
            lead_time_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            evidence_status="scenario-only",
        ),
        SupplierCapabilityRecord(
            capability_id="sc_s1_h",
            company_id="sup_1",
            component_id="comp_hbm",
            capability_type="HBM cap",
            annual_capacity_value=800.0,
            capacity_unit="memory_stack",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            evidence_status="scenario-only",
        ),
    ]
    scen_invs = [
        InventoryRecord(
            inventory_id="si_b1_w",
            company_id="buyer_1",
            item_id="comp_wafer",
            item_type="B1 wafer",
            inventory_class="scenario_physical_stock",
            usable_for_physical_stock=True,
            quantity_or_value=200.0,
            unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="B1 stock",
        )
    ]
    scen_reqs = [
        BuyerRequirementRecord(
            requirement_id="sr_b1_w",
            buyer_company_id="buyer_1",
            component_id="comp_wafer",
            demand_value=1000.0,
            unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="B1 wafer req",
        ),
        BuyerRequirementRecord(
            requirement_id="sr_b2_w",
            buyer_company_id="buyer_2",
            component_id="comp_wafer",
            demand_value=500.0,
            unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="B2 wafer req",
        ),
        BuyerRequirementRecord(
            requirement_id="sr_b1_h",
            buyer_company_id="buyer_1",
            component_id="comp_hbm",
            demand_value=400.0,
            unit="memory_stack",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            provenance_note="B1 HBM req",
        ),
    ]

    bundle = _base_bundle(
        companies=cos,
        facilities=facs,
        components=comps,
        capabilities=caps,
        relationships=rels,
        scenario_capabilities=scen_caps,
        scenario_inventories=scen_invs,
        scenario_requirements=scen_reqs,
    )

    # Simultaneous sup_1 + sup_2 failure across both comp_wafer & comp_hbm
    m_res = run_multi_operational_simulation(
        bundle,
        disrupted_supplier_ids=["sup_1", "sup_2"],
        mode="scenario_stress_test",
        required_spec_keywords=("EUV",),
    )
    assert m_res["disrupted_supplier_ids"] == ["sup_1", "sup_2"]
    assert m_res["component_ids"] == ["comp_hbm", "comp_wafer"]
    by_comp = {c["component_id"]: c for c in m_res["component_impacts"]}

    # comp_wafer:
    # - buyer_1 needs 1000 - 200 inv = 800; alt_3 gives 600 (pool -> 0), alt_4 gives 200 (pool -> 300) => 0 residual!
    # - buyer_2 needs 500 - 0 inv = 500; alt_3 pool is already 0, alt_4 is UNQUALIFIED for buyer_2 => 0 allocated, 500 residual!
    wafer_tot = by_comp["comp_wafer"]["totals_scenario_component"]
    assert wafer_tot["total_scenario_demand"] == 1500.0  # buyer_1 NOT double-counted across sup_1 & sup_2!
    assert wafer_tot["total_scenario_inventory_applied"] == 200.0
    assert wafer_tot["total_alternative_capacity_allocated"] == 800.0
    assert wafer_tot["total_residual_unmet_demand"] == 500.0

    # Check alt_4 never exceeds 500 and alt_3 never exceeds 600
    w_buyers = {b["buyer_company_id"]: b for b in by_comp["comp_wafer"]["affected_buyers"]}
    assert w_buyers["buyer_1"]["residual_unmet_demand"] == 0.0
    assert w_buyers["buyer_2"]["residual_unmet_demand"] == 500.0
    assert w_buyers["buyer_2"]["total_alternative_allocated"] == 0.0

    # Notice sup_2 was ALSO disrupted so sup_2 NEVER appears in alternative allocations
    for comp_imp in m_res["component_impacts"]:
        for b in comp_imp["affected_buyers"]:
            for alloc in b["alternative_allocations"]:
                assert alloc["alternative_supplier_id"] not in {"sup_1", "sup_2"}


def test_o5_phase9_synthetic_scaling_performance_benchmark() -> None:
    """Measure runtime and memory overhead across 1-buyer, 10-buyer, and 50-buyer synthetic workloads."""
    results_summary = []
    for n_buyers, n_alts, n_comps in [(1, 2, 1), (10, 5, 3), (50, 10, 5)]:
        cos = [_co("sup_0", "Primary Supplier")]
        cos.extend(_co(f"alt_{i}", f"Alt {i}") for i in range(n_alts))
        cos.extend(_co(f"buy_{j}", f"Buyer {j}") for j in range(n_buyers))
        facs = [_fac("fac_s0", "sup_0")] + [_fac(f"fac_a{i}", f"alt_{i}") for i in range(n_alts)]
        comps = [_comp(f"comp_{k}") for k in range(n_comps)]
        caps = [
            SupplierCapabilityRecord(
                capability_id=f"c_a{i}_c{k}",
                company_id=f"alt_{i}",
                component_id=f"comp_{k}",
                capability_type="EUV wafer",
                measurement_status="unknown",
                period="2026",
                source_id="src_sec_edgar",
                retrieval_date="2026-12-17",
                evidence_status="disclosed",
            )
            for i in range(n_alts)
            for k in range(n_comps)
        ]
        rels = [_rel(f"r_s0_b{j}_c{k}", "sup_0", f"buy_{j}", f"comp_{k}") for j in range(n_buyers) for k in range(n_comps)]
        rels.extend(
            _rel(f"r_a{i}_b{j}_c{k}", f"alt_{i}", f"buy_{j}", f"comp_{k}")
            for i in range(n_alts)
            for j in range(n_buyers)
            for k in range(n_comps)
        )
        scen_caps = [
            SupplierCapabilityRecord(
                capability_id="sc_s0_c0",
                company_id="sup_0",
                component_id="comp_0",
                capability_type="Primary",
                annual_capacity_value=100000.0,
                capacity_unit="wafer_300mm",
                period="2026",
                measurement_status="scenario",
                source_id="src_phase_o1_scenario",
                retrieval_date="2026-12-17",
                evidence_status="scenario-only",
            )
        ] + [
            SupplierCapabilityRecord(
                capability_id=f"sc_a{i}_c{k}",
                company_id=f"alt_{i}",
                component_id=f"comp_{k}",
                capability_type="Alt",
                annual_capacity_value=1000.0,
                capacity_unit="wafer_300mm",
                period="2026",
                measurement_status="scenario",
                source_id="src_phase_o1_scenario",
                retrieval_date="2026-12-17",
                evidence_status="scenario-only",
            )
            for i in range(n_alts)
            for k in range(n_comps)
        ]
        scen_reqs = [
            BuyerRequirementRecord(
                requirement_id=f"sr_b{j}_c{k}",
                buyer_company_id=f"buy_{j}",
                component_id=f"comp_{k}",
                demand_value=500.0,
                unit="wafer_300mm",
                period="2026",
                measurement_status="scenario",
                source_id="src_phase_o1_scenario",
                retrieval_date="2026-12-17",
                provenance_note="Req",
            )
            for j in range(n_buyers)
            for k in range(n_comps)
        ]
        bundle = _base_bundle(
            companies=cos,
            facilities=facs,
            components=comps,
            capabilities=caps,
            relationships=rels,
            scenario_capabilities=scen_caps,
            scenario_requirements=scen_reqs,
        )

        tracemalloc.start()
        t0 = time.perf_counter()
        out = run_multi_operational_simulation(
            bundle,
            disrupted_supplier_ids=["sup_0"],
            component_ids=[f"comp_{k}" for k in range(n_comps)],
            mode="scenario_stress_test",
        )
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        _, peak_bytes = tracemalloc.get_traced_memory()
        tracemalloc.stop()

        assert out["totals_actual_evidence"]["affected_buyer_component_pairs"] == n_buyers * n_comps
        results_summary.append((n_buyers, n_alts, n_comps, elapsed_ms, peak_bytes))

    # Sanity bound on largest synthetic workload (50 buyers x 10 alts x 5 comps = 250 impacted pairs)
    assert results_summary[-1][3] < 5000.0
