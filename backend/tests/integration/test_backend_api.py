"""Comprehensive FastAPI TestClient integration tests for all `/api/v1` endpoints."""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[2]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def _assert_envelope(body: dict, expect_success: bool = True) -> None:
    assert set(["success", "message", "data", "meta"]).issubset(body.keys())
    assert body["success"] is expect_success


def test_health_and_openapi_docs(api_client: TestClient):
    """Verify health endpoint, baseline dimensions, /docs, /openapi.json, and CORS headers."""
    resp = api_client.get("/api/v1/health", headers={"Origin": "http://localhost:5173"})
    assert resp.status_code == 200
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:5173"
    body = resp.json()
    _assert_envelope(body, True)
    data = body["data"]
    assert data["status"] == "healthy"
    assert data["engine_available"] is True
    assert data["datasets_available"] is True
    assert data["master_graph_nodes"] == 250
    assert data["master_graph_edges"] == 445

    assert api_client.get("/docs").status_code == 200
    openapi = api_client.get("/openapi.json")
    assert openapi.status_code == 200
    assert "/api/v1/simulations/single" in openapi.json()["paths"]


def test_network_summary_and_graph_serialization(api_client: TestClient):
    """Verify network summary and paginated/filtered graph serialization without invented fields."""
    sum_resp = api_client.get("/api/v1/network/summary")
    assert sum_resp.status_code == 200
    sum_body = sum_resp.json()
    _assert_envelope(sum_body)
    sdata = sum_body["data"]
    assert sdata["total_nodes"] == 250
    assert sdata["total_edges"] == 445
    assert sdata["is_directed"] is True

    graph_resp = api_client.get("/api/v1/network/graph?limit=25&offset=0")
    assert graph_resp.status_code == 200
    gdata = graph_resp.json()["data"]
    assert gdata["total_graph_nodes"] == 250
    assert gdata["total_graph_edges"] == 445
    assert gdata["returned_nodes"] == 25
    assert len(gdata["nodes"]) == 25
    assert all(
        {"company_id", "company_name", "criticality_score", "vulnerability_score"}.issubset(n.keys())
        for n in gdata["nodes"]
    )
    assert all(
        e["relationship_direction"] == "supplier_to_customer" for e in gdata["edges"]
    )


def test_companies_search_detail_and_404(api_client: TestClient):
    """Verify company pagination, search, detail profile, and 404 on unknown ID."""
    list_resp = api_client.get("/api/v1/companies?search=nvidia&page=1&page_size=10")
    assert list_resp.status_code == 200
    lbody = list_resp.json()
    _assert_envelope(lbody)
    assert any(item["company_id"] == "nvda" for item in lbody["data"])
    assert "pagination" in lbody["meta"]

    detail_resp = api_client.get("/api/v1/companies/nvda")
    assert detail_resp.status_code == 200
    detail = detail_resp.json()["data"]
    assert detail["company_id"] == "nvda"
    assert detail["company_name"] == "Nvidia"
    assert isinstance(detail["recorded_suppliers"], list)
    assert isinstance(detail["recorded_customers"], list)
    assert detail["network_metrics"]["total_degree"] == (
        detail["network_metrics"]["in_degree"] + detail["network_metrics"]["out_degree"]
    )
    assert detail["risk_information"]["supplier_criticality_score"] is not None

    missing_resp = api_client.get("/api/v1/companies/does_not_exist_xyz")
    assert missing_resp.status_code == 404
    _assert_envelope(missing_resp.json(), expect_success=False)


def test_criticality_and_vulnerability_endpoints(api_client: TestClient):
    """Verify criticality and vulnerability list filters, detail breakdowns, and 404 errors."""
    crit_list = api_client.get("/api/v1/risks/criticality?active_suppliers_only=true&page=1&page_size=15")
    assert crit_list.status_code == 200
    cdata = crit_list.json()["data"]
    assert len(cdata) == 15
    assert all(row["out_degree"] > 0 for row in cdata)

    crit_detail = api_client.get("/api/v1/risks/criticality/nvda")
    assert crit_detail.status_code == 200
    assert crit_detail.json()["data"]["company_id"] == "nvda"
    assert "weights_used" in crit_detail.json()["data"]

    vuln_list = api_client.get("/api/v1/risks/vulnerability?single_supplier_only=true&page=1&page_size=15")
    assert vuln_list.status_code == 200
    vdata = vuln_list.json()["data"]
    assert len(vdata) == 15
    assert all(row["is_single_recorded_supplier"] is True for row in vdata)

    vuln_detail = api_client.get("/api/v1/risks/vulnerability/nvda")
    assert vuln_detail.status_code == 200
    assert vuln_detail.json()["data"]["company_id"] == "nvda"
    assert isinstance(vuln_detail.json()["data"]["recorded_suppliers"], list)

    assert api_client.get("/api/v1/risks/criticality/unknown_id_123").status_code == 404
    assert api_client.get("/api/v1/risks/vulnerability/unknown_id_123").status_code == 404


def test_single_and_multi_simulations_and_master_graph_immutability(api_client: TestClient):
    """Verify single & multi simulations, duplicate/invalid target errors, no double counting, and 250/445 invariance."""
    single_resp = api_client.post(
        "/api/v1/simulations/single",
        json={"target_company_id": "nvda", "scenario_id": "test_nvda"},
    )
    assert single_resp.status_code == 200
    sdata = single_resp.json()["data"]
    assert sdata["scenario_id"] == "test_nvda"
    assert sdata["target_company_id"] == "nvda"
    assert sdata["scenario_graph_removed_target"] is True
    assert sdata["total_downstream_reachable"] == (
        sdata["total_direct_customers"] + sdata["total_indirect_companies"]
    )
    assert sdata["master_graph_nodes_after"] == 250
    assert sdata["master_graph_edges_after"] == 445

    multi_resp = api_client.post(
        "/api/v1/simulations/multiple",
        json={"target_company_ids": ["amzn", "msft"], "scenario_id": "test_amzn_msft"},
    )
    assert multi_resp.status_code == 200
    mdata = multi_resp.json()["data"]
    assert mdata["scenario_id"] == "test_amzn_msft"
    assert mdata["scenario_graph_removed_all_targets"] is True
    exposed_ids = [
        r["company_id"]
        for r in (mdata["direct_exposed_companies"] + mdata["indirect_exposed_companies"])
    ]
    assert len(exposed_ids) == len(set(exposed_ids)) == mdata["total_unique_exposed"]
    assert mdata["double_counting_avoided"] == (
        mdata["sum_of_individual_exposures"] - mdata["total_unique_exposed"]
    )
    assert mdata["master_graph_nodes_after"] == 250
    assert mdata["master_graph_edges_after"] == 445

    # Duplicate target IDs -> 400
    dup_resp = api_client.post(
        "/api/v1/simulations/multiple",
        json={"target_company_ids": ["amzn", "Amazon"]},
    )
    assert dup_resp.status_code == 400
    _assert_envelope(dup_resp.json(), expect_success=False)

    # Empty target list -> 422 Pydantic validation error
    empty_resp = api_client.post("/api/v1/simulations/multiple", json={"target_company_ids": []})
    assert empty_resp.status_code == 422
    _assert_envelope(empty_resp.json(), expect_success=False)

    # Unknown company -> 404
    missing_single = api_client.post(
        "/api/v1/simulations/single", json={"target_company_id": "unknown_xyz"}
    )
    assert missing_single.status_code == 404
    missing_multi = api_client.post(
        "/api/v1/simulations/multiple", json={"target_company_ids": ["amzn", "unknown_xyz"]}
    )
    assert missing_multi.status_code == 404

    # Master graph invariant re-checked via /health
    health = api_client.get("/api/v1/health").json()["data"]
    assert health["master_graph_nodes"] == 250
    assert health["master_graph_edges"] == 445


def test_scenarios_and_resilience_endpoints(api_client: TestClient):
    """Verify recommended scenarios, comparison filtering, and Phase 3 resilience endpoint."""
    rec_resp = api_client.get("/api/v1/scenarios/recommended")
    assert rec_resp.status_code == 200
    rec_data = rec_resp.json()["data"]
    assert len(rec_data) >= 2
    first_id = rec_data[0]["scenario_id"]

    cmp_resp = api_client.get(f"/api/v1/scenarios/compare?scenario_ids={first_id}")
    assert cmp_resp.status_code == 200
    cmp_data = cmp_resp.json()["data"]
    assert len(cmp_data) == 1
    assert cmp_data[0]["scenario_id"] == first_id

    missing_cmp = api_client.get("/api/v1/scenarios/compare?scenario_ids=nonexistent_scen")
    assert missing_cmp.status_code == 404

    resil_resp = api_client.get("/api/v1/resilience/intc")
    assert resil_resp.status_code == 200
    rdata = resil_resp.json()["data"]
    assert rdata["target_id"] == "intc"
    assert rdata["total_downstream_reachable"] == (
        rdata["companies_with_unaffected_suppliers"] + rdata["companies_without_unaffected_suppliers"]
    )
    assert api_client.get("/api/v1/resilience/unknown_id_999").status_code == 404


def test_validation_endpoints_and_error_isolation(api_client: TestClient, tmp_path: Path):
    """Verify Phase 6 validation endpoints and safe JSON error responses without path/trace leaks."""
    val_sum = api_client.get("/api/v1/validation/summary")
    assert val_sum.status_code == 200
    assert val_sum.json()["data"]["metadata"]["master_graph_nodes_verified"] == 250

    stab = api_client.get("/api/v1/validation/rank-stability?consistently_top_10=true&page=1&page_size=10")
    assert stab.status_code == 200
    assert len(stab.json()["data"]) == 2
    assert all(row["consistently_top_10"] is True for row in stab.json()["data"])

    sens = api_client.get("/api/v1/validation/sensitivity")
    assert sens.status_code == 200
    assert sens.json()["data"][0]["weighting_scheme"] == "baseline"

    # When validation reports are absent in an empty results folder, return safe 500 without stack traces
    empty_results = tmp_path / "empty_results"
    empty_results.mkdir()
    app_no_val = create_app(Settings(RESULTS_DIR=empty_results))
    with TestClient(app_no_val) as empty_client:
        err = empty_client.get("/api/v1/validation/summary")
        assert err.status_code == 500
        err_body = err.json()
        _assert_envelope(err_body, expect_success=False)
        assert "Traceback" not in str(err_body)
        assert str(empty_results) not in str(err_body)
