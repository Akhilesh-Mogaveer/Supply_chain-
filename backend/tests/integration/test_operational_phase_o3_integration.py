"""Integration & API audit tests for Phase O3 operational engine, isolation, 4 industries, and 250/445 preservation."""

from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_ROOT = Path(__file__).resolve().parents[2]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.main import create_app  # noqa: E402
from sccs.network.build_network import build_network  # noqa: E402
from sccs_operational.profiling import profile_operational_datasets  # noqa: E402
from sccs_operational.scenario_validation import validate_scenario_consistency  # noqa: E402
from sccs_operational.simulator import (  # noqa: E402
    OperationalSimulationRequest,
    run_operational_simulation,
)


def test_live_scenario_data_consistency_across_all_pathways() -> None:
    """All 5 Phase O3 scenario pathways pass strict unit, component, period, and relationship validation."""
    bundle = profile_operational_datasets()
    assert len(bundle.companies) == 30
    consistency = validate_scenario_consistency(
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
    assert consistency.is_valid
    assert len(consistency.pathways) == 5
    gm_req = next(r for r in bundle.scenario_requirements if r.buyer_company_id == "gm")
    assert gm_req.component_id == "comp_auto_inverter"
    assert gm_req.unit == "inverter_unit"


def test_tsmc_nvda_and_micron_nvda_disruptions() -> None:
    """Verify Electronics TSMC EUV wafer and Micron HBM memory disruptions across both modes."""
    bundle = profile_operational_datasets()

    tsm_ev = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(
            industry="electronics",
            disrupted_facility_id="fac_tsm_hsinchu_fab",
            component_id="comp_semi_logic_wafer_euv",
            mode="evidence_only",
            required_spec_keywords=("EUV", "CoWoS"),
        ),
    )
    assert tsm_ev["disruption_target"]["disrupted_supplier_id"] == "tsm"
    assert tsm_ev["disruption_target"]["disrupted_facility_manufacturing_capable"] is True
    assert tsm_ev["totals_scenario_stress_test"] is None
    assert tsm_ev["totals_actual_evidence"]["affected_buyer_count"] == 2

    tsm_sc = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(
            industry="electronics",
            disrupted_supplier_id="tsm",
            component_id="comp_semi_logic_wafer_euv",
            mode="scenario_stress_test",
            required_spec_keywords=("EUV", "CoWoS"),
        ),
    )
    assert tsm_sc["totals_scenario_stress_test"]["total_scenario_demand"] == 90000.0
    assert tsm_sc["totals_scenario_stress_test"]["total_scenario_inventory_applied"] == 15000.0
    assert tsm_sc["totals_scenario_stress_test"]["total_alternative_capacity_allocated"] == 0.0
    assert tsm_sc["totals_scenario_stress_test"]["total_residual_unmet_demand"] == 75000.0

    mu_sc = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(
            industry="electronics",
            disrupted_supplier_id="mu",
            component_id="comp_semi_hbm_dram",
            mode="scenario_stress_test",
        ),
    )
    assert mu_sc["totals_scenario_stress_test"]["total_scenario_demand"] == 60000.0
    assert mu_sc["totals_scenario_stress_test"]["total_scenario_inventory_applied"] == 24000.0
    assert mu_sc["totals_scenario_stress_test"]["total_residual_unmet_demand"] == 36000.0
    by_buyer = {b["buyer_company_id"]: b for b in mu_sc["affected_buyers"]}
    assert by_buyer["nvda"]["relationship_evidence_status"] == "disclosed"
    assert by_buyer["amd"]["relationship_evidence_status"] == "candidate"


def test_automotive_pharma_and_food_bunge_isolation() -> None:
    """
    Verify Automotive inverter, Pharma OpenFDA formulation handling, and Bunge scenario-only isolation:
    even in scenario_stress_test mode, Bunge real evidence count MUST stay 0.
    """
    bundle = profile_operational_datasets()

    bwa_sc = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(
            industry="automotive",
            disrupted_supplier_id="bwa",
            component_id="comp_auto_inverter",
            mode="scenario_stress_test",
        ),
    )
    bwa_totals = bwa_sc["totals_scenario_stress_test"]
    assert bwa_totals["total_scenario_demand"] == 300000.0
    assert bwa_totals["total_scenario_inventory_applied"] == 32500.0
    assert bwa_totals["total_residual_unmet_demand"] == 267500.0
    assert bwa_totals["unit"] == "inverter_unit"

    pfe_form = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(
            industry="pharmaceuticals",
            disrupted_supplier_id="pfe",
            product_id="prod_pfe_0069_6180",
            mode="evidence_only",
        ),
    )
    assert len(pfe_form["formulation_dependencies"]) >= 2
    assert pfe_form["totals_actual_evidence"]["physical_shortage_calculable_from_real_data_only"] is False

    # Food & Agriculture: evidence_only returns 0 buyers; scenario_stress_test keeps totals_actual_evidence at 0!
    food_ev = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(
            industry="food_agriculture",
            disrupted_supplier_id="bg",
            component_id="comp_food_raw_oilseed_grain",
            mode="evidence_only",
        ),
    )
    assert food_ev["totals_actual_evidence"]["affected_buyer_count"] == 0
    assert len(food_ev["affected_buyers"]) == 0
    assert food_ev["totals_scenario_stress_test"] is None

    food_sc = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(
            industry="food_agriculture",
            disrupted_supplier_id="bg",
            component_id="comp_food_raw_oilseed_grain",
            mode="scenario_stress_test",
        ),
    )
    assert food_sc["totals_actual_evidence"]["affected_buyer_count"] == 0
    assert food_sc["totals_actual_evidence"]["disclosed_or_verified_relationships"] == 0
    assert food_sc["totals_actual_evidence"]["candidate_relationships_unverified"] == 0
    assert food_sc["totals_scenario_stress_test"]["total_affected_buyers_including_scenario"] == 1
    assert food_sc["totals_scenario_stress_test"]["scenario_relationships_used"] == 1
    assert food_sc["totals_scenario_stress_test"]["total_residual_unmet_demand"] == 44000000.0
    assert food_sc["totals_scenario_stress_test"]["unit"] == "bushel"


def test_operational_api_endpoints_contracts_errors_and_structural_preservation() -> None:
    """Audit all six /api/v1/operational/* routes, error codes (400/404/422), and 250/445 structural preservation."""
    app = create_app()
    with TestClient(app) as client:
        # 1. GET /overview
        r_ov = client.get("/api/v1/operational/overview")
        assert r_ov.status_code == 200
        ov_data = r_ov.json()["data"]
        assert ov_data["phase"] == "O4"
        assert ov_data["scenario_consistency"]["is_valid"] is True
        assert ov_data["data_corrections"]["financial_balance_sheet_inventories"] == 29
        assert ov_data["data_corrections"]["usable_physical_inventories_real"] == 0

        # 2. GET /companies (full, industry filter, search, invalid industry -> 422)
        r_all = client.get("/api/v1/operational/companies")
        assert r_all.status_code == 200
        assert r_all.json()["data"]["total_companies"] == 30

        r_auto = client.get("/api/v1/operational/companies?industry=automotive&search=bwa")
        assert r_auto.status_code == 200
        assert r_auto.json()["data"]["total_companies"] == 1
        assert r_auto.json()["data"]["items"][0]["company_id"] == "bwa"

        assert client.get("/api/v1/operational/companies?industry=aerospace").status_code == 422

        # 3. GET /catalog & GET /scenarios/validate
        r_cat = client.get("/api/v1/operational/catalog?industry=electronics")
        assert r_cat.status_code == 200
        assert r_cat.json()["data"]["scenario_pathway_count"] == 2

        r_val = client.get("/api/v1/operational/scenarios/validate")
        assert r_val.status_code == 200
        assert r_val.json()["data"]["pathway_count"] == 5
        assert r_val.json()["data"]["error_count"] == 0

        # 4. POST /compatibility (valid + unknown buyer/component/disrupted supplier -> 404)
        r_comp = client.post(
            "/api/v1/operational/compatibility",
            json={
                "buyer_company_id": "nvda",
                "component_id": "comp_semi_logic_wafer_euv",
                "disrupted_supplier_id": "tsm",
                "required_spec_keywords": ["EUV", "CoWoS"],
                "include_scenario": False,
            },
        )
        assert r_comp.status_code == 200
        intc_row = next(c for c in r_comp.json()["data"]["candidates"] if c["candidate_supplier_id"] == "intc")
        assert intc_row["eligibility"] == "ineligible"
        assert intc_row["capacity_availability"] == "unknown"

        assert (
            client.post(
                "/api/v1/operational/compatibility",
                json={"buyer_company_id": "missing_co", "component_id": "comp_auto_inverter"},
            ).status_code
            == 404
        )
        assert (
            client.post(
                "/api/v1/operational/compatibility",
                json={"buyer_company_id": "nvda", "component_id": "missing_comp"},
            ).status_code
            == 404
        )
        assert (
            client.post(
                "/api/v1/operational/compatibility",
                json={
                    "buyer_company_id": "nvda",
                    "component_id": "comp_semi_logic_wafer_euv",
                    "disrupted_supplier_id": "nonexistent_sup",
                },
            ).status_code
            == 404
        )

        # 5. POST /simulate (evidence_only vs scenario separation + 400/404/422 errors)
        r_bg_ev = client.post(
            "/api/v1/operational/simulate",
            json={
                "industry": "food_agriculture",
                "disrupted_supplier_id": "bg",
                "component_id": "comp_food_raw_oilseed_grain",
                "mode": "evidence_only",
            },
        )
        assert r_bg_ev.status_code == 200
        assert r_bg_ev.json()["data"]["totals_actual_evidence"]["affected_buyer_count"] == 0
        assert r_bg_ev.json()["data"]["totals_scenario_stress_test"] is None

        r_bg_sc = client.post(
            "/api/v1/operational/simulate",
            json={
                "industry": "food_agriculture",
                "disrupted_supplier_id": "bg",
                "component_id": "comp_food_raw_oilseed_grain",
                "mode": "scenario_stress_test",
            },
        )
        assert r_bg_sc.status_code == 200
        assert r_bg_sc.json()["data"]["totals_actual_evidence"]["affected_buyer_count"] == 0
        assert r_bg_sc.json()["data"]["totals_scenario_stress_test"]["total_residual_unmet_demand"] == 44000000.0

        # Invalid period, incompatible supplier-component, wrong industry -> 400
        assert (
            client.post(
                "/api/v1/operational/simulate",
                json={
                    "disrupted_supplier_id": "tsm",
                    "component_id": "comp_semi_logic_wafer_euv",
                    "mode": "evidence_only",
                    "period": "bad-period",
                },
            ).status_code
            == 400
        )
        assert (
            client.post(
                "/api/v1/operational/simulate",
                json={
                    "disrupted_supplier_id": "tsm",
                    "component_id": "comp_semi_logic_wafer_euv",
                    "mode": "scenario_stress_test",
                    "period": "2027",
                },
            ).status_code
            == 400
        )
        assert (
            client.post(
                "/api/v1/operational/simulate",
                json={
                    "disrupted_supplier_id": "bwa",
                    "component_id": "comp_semi_logic_wafer_euv",
                    "mode": "evidence_only",
                },
            ).status_code
            == 400
        )
        assert (
            client.post(
                "/api/v1/operational/simulate",
                json={
                    "disrupted_supplier_id": "unknown_co",
                    "component_id": "comp_auto_inverter",
                    "mode": "evidence_only",
                },
            ).status_code
            == 404
        )
        assert (
            client.post(
                "/api/v1/operational/simulate",
                json={
                    "disrupted_supplier_id": "tsm",
                    "component_id": "comp_semi_logic_wafer_euv",
                    "mode": "invalid_mode",
                },
            ).status_code
            == 422
        )

        # 6. Existing structural endpoints untouched
        r_net = client.get("/api/v1/network/summary")
        assert r_net.status_code == 200
        assert r_net.json()["data"]["total_nodes"] == 250
        assert r_net.json()["data"]["total_edges"] == 445

        r_struct_sim = client.post("/api/v1/simulations/single", json={"target_company_id": "nvda"})
        assert r_struct_sim.status_code == 200
        assert r_struct_sim.json()["data"]["master_graph_nodes_after"] == 250
        assert r_struct_sim.json()["data"]["master_graph_edges_after"] == 445

    g = build_network()
    assert g.number_of_nodes() == 250
    assert g.number_of_edges() == 445
