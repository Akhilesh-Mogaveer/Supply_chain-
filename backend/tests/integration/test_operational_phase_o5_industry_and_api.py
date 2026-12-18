"""Phase O5 four-industry validation matrix, live API error/contract verification, and structural 250/445 guard."""

from __future__ import annotations

import math
import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_ROOT = Path(__file__).resolve().parents[2]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.main import create_app  # noqa: E402
from sccs.network.build_network import build_network  # noqa: E402
from sccs_operational.profiling import profile_operational_datasets  # noqa: E402
from sccs_operational.simulator import (  # noqa: E402
    OperationalSimulationRequest,
    run_operational_simulation,
)


def _check_balance_invariants(payload: dict) -> None:
    tol = 1e-6
    ev = payload["totals_actual_evidence"]
    scen = payload.get("totals_scenario_stress_test")
    buyers = payload["affected_buyers"]

    real_only = [b for b in buyers if b["relationship_evidence_status"] in {"verified", "disclosed", "candidate"}]
    assert ev["affected_buyer_count"] == len(real_only)
    assert ev["physical_shortage_calculable_from_real_data_only"] is False
    assert ev["verified_physical_inventory_quantity"] is None

    if payload["mode"] == "evidence_only":
        assert scen is None
        for b in buyers:
            assert b["demand"]["quantity"] is None
            assert b["inventory"]["usable_physical_quantity"] is None
            assert b["residual_unmet_demand"] is None
            assert b["total_alternative_allocated"] == 0.0
    else:
        assert scen is not None
        s_dem = s_inv = s_alt = s_res = 0.0
        for b in buyers:
            dq = b["demand"]["quantity"]
            inv_app = b["inventory"]["applied_quantity"]
            alt = b["total_alternative_allocated"]
            res = b["residual_unmet_demand"]
            if dq is not None:
                assert inv_app is not None and res is not None
                assert math.isclose(dq, inv_app + alt + res, rel_tol=1e-7, abs_tol=1e-4)
                s_dem += dq
                s_inv += inv_app
                s_alt += alt
                s_res += res
        assert math.isclose(scen["total_scenario_demand"], s_dem, rel_tol=1e-7, abs_tol=1e-3)
        assert math.isclose(scen["total_scenario_inventory_applied"], s_inv, rel_tol=1e-7, abs_tol=1e-3)
        assert math.isclose(scen["total_alternative_capacity_allocated"], s_alt, rel_tol=1e-7, abs_tol=1e-3)
        assert math.isclose(scen["total_residual_unmet_demand"], s_res, rel_tol=1e-7, abs_tol=1e-3)


def test_o5_four_industry_live_matrix_evidence_vs_scenario() -> None:
    """Validate all 4 industries across evidence_only and scenario_stress_test via live API & engine."""
    app = create_app()
    cases = [
        # Electronics — TSMC wafer
        ("electronics", "tsm", "comp_semi_logic_wafer_euv", None, ["EUV", "CoWoS"], 2, 2, 90000.0, 15000.0, 75000.0),
        # Electronics — Micron HBM
        ("electronics", "mu", "comp_semi_hbm_dram", None, [], 3, 3, 60000.0, 24000.0, 36000.0),
        # Automotive — BorgWarner inverter
        ("automotive", "bwa", "comp_auto_inverter", None, [], 2, 2, 300000.0, 32500.0, 267500.0),
        # Pharmaceuticals — West elastomeric containment (candidate-only real link + scenario demand)
        ("pharmaceuticals", "wst", "comp_pharma_elastomer_containment", None, [], 4, 4, 45000000.0, 5000000.0, 40000000.0),
        # Food & Agriculture — Bunge grain/oilseed (0 real evidence buyers; 1 scenario-only buyer)
        ("food_agriculture", "bg", "comp_food_raw_oilseed_grain", None, [], 0, 1, 56000000.0, 12000000.0, 44000000.0),
    ]

    with TestClient(app) as client:
        for ind, sup, comp, prod, kws, exp_real_buyers, exp_scen_buyers, exp_dem, exp_inv, exp_res in cases:
            # Evidence-only
            r_ev = client.post(
                "/api/v1/operational/simulate",
                json={
                    "industry": ind,
                    "disrupted_supplier_id": sup,
                    "component_id": comp,
                    "product_id": prod,
                    "mode": "evidence_only",
                    "required_spec_keywords": kws,
                },
            )
            assert r_ev.status_code == 200
            ev_payload = r_ev.json()["data"]
            _check_balance_invariants(ev_payload)
            assert ev_payload["totals_actual_evidence"]["affected_buyer_count"] == exp_real_buyers

            # Scenario stress-test
            r_sc = client.post(
                "/api/v1/operational/simulate",
                json={
                    "industry": ind,
                    "disrupted_supplier_id": sup,
                    "component_id": comp,
                    "product_id": prod,
                    "mode": "scenario_stress_test",
                    "required_spec_keywords": kws,
                },
            )
            assert r_sc.status_code == 200
            sc_payload = r_sc.json()["data"]
            _check_balance_invariants(sc_payload)
            assert sc_payload["totals_actual_evidence"]["affected_buyer_count"] == exp_real_buyers
            tot_sc = sc_payload["totals_scenario_stress_test"]
            assert tot_sc["total_affected_buyers_including_scenario"] == exp_scen_buyers
            assert tot_sc["total_scenario_demand"] == exp_dem
            assert tot_sc["total_scenario_inventory_applied"] == exp_inv
            assert tot_sc["total_alternative_capacity_allocated"] == 0.0
            assert tot_sc["total_residual_unmet_demand"] == exp_res

            # Verify reproducibility across repeated identical API calls
            r_sc2 = client.post(
                "/api/v1/operational/simulate",
                json={
                    "industry": ind,
                    "disrupted_supplier_id": sup,
                    "component_id": comp,
                    "product_id": prod,
                    "mode": "scenario_stress_test",
                    "required_spec_keywords": kws,
                },
            )
            assert r_sc2.json()["data"] == sc_payload

        # Pharmaceutical OpenFDA NDC product simulation retains formulation separation without scenario shortages
        r_pharma_prod = client.post(
            "/api/v1/operational/simulate",
            json={
                "industry": "pharmaceuticals",
                "disrupted_supplier_id": "pfe",
                "product_id": "prod_pfe_0069_6180",
                "mode": "scenario_stress_test",
            },
        )
        assert r_pharma_prod.status_code == 200
        ph = r_pharma_prod.json()["data"]
        assert len(ph["formulation_dependencies"]) == 2
        assert ph["totals_scenario_stress_test"]["scenario_data_available_for_target"] is False
        assert ph["totals_scenario_stress_test"]["total_scenario_demand"] == 0.0

        # Structural regression checks preserved cleanly
        r_net = client.get("/api/v1/network/summary")
        assert r_net.status_code == 200
        assert r_net.json()["data"]["total_nodes"] == 250
        assert r_net.json()["data"]["total_edges"] == 445

        r_multi = client.post("/api/v1/simulations/multiple", json={"target_company_ids": ["amzn", "msft"]})
        assert r_multi.status_code == 200
        assert r_multi.json()["data"]["master_graph_nodes_after"] == 250
        assert r_multi.json()["data"]["master_graph_edges_after"] == 445

    g = build_network()
    assert g.number_of_nodes() == 250
    assert g.number_of_edges() == 445


def test_o5_direct_unit_and_period_rejection_against_live_store() -> None:
    """Reject incompatible periods against live operational store cleanly without mutating CSVs."""
    bundle = profile_operational_datasets()
    res_ev_2025 = run_operational_simulation(
        bundle,
        OperationalSimulationRequest(
            industry="electronics",
            disrupted_supplier_id="tsm",
            component_id="comp_semi_logic_wafer_euv",
            mode="evidence_only",
            period="2025",
        ),
    )
    assert res_ev_2025["totals_actual_evidence"]["affected_buyer_count"] == 2

    from sccs_operational.scenario_validation import ScenarioConsistencyError
    import pytest

    with pytest.raises(ScenarioConsistencyError):
        run_operational_simulation(
            bundle,
            OperationalSimulationRequest(
                industry="electronics",
                disrupted_supplier_id="tsm",
                component_id="comp_semi_logic_wafer_euv",
                mode="scenario_stress_test",
                period="2025",
            ),
        )
