"""Integration tests for SCCS Phase O6 Combined Intelligence & API (`/api/v1/combined`)."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.dependencies import EngineRegistry
from app.main import create_app
from app.services.combined_service import get_combined_snapshot
from sccs_combined.service import get_combined_overview


def test_real_dataset_reconciliation_and_preservation_invariants() -> None:
    """Verify full 250 structural + 30 operational reconciliation without mutating master_graph."""
    registry = EngineRegistry(Settings())
    G = registry.get_master_graph()
    assert G.number_of_nodes() == 250
    assert G.number_of_edges() == 445

    snapshot = get_combined_snapshot(registry, refresh=True)
    # Master graph strictly preserved
    assert G.number_of_nodes() == 250
    assert G.number_of_edges() == 445

    assert snapshot.structural_nodes_count == 250
    assert snapshot.structural_edges_count == 445
    assert snapshot.operational_companies_count == 30
    assert snapshot.mapping_status_counts == {
        "ambiguous": 0,
        "matched": 15,
        "requires_review": 0,
        "unmatched": 250,
    }
    assert len(snapshot.mappings) == 265

    overview = get_combined_overview(snapshot, include_scenario=True)
    assert overview.structural_network_nodes == 250
    assert overview.structural_network_edges == 445
    assert overview.operational_pilot_companies == 30
    assert overview.scenario_consistency_valid is True
    assert overview.components_with_limited_qualified_alternatives >= 1
    assert len(overview.question_highlights) == 6

    # Canonical case checks against real SCCS evidence
    nvda = snapshot.by_canonical_id_with_scenario["nvda"]
    assert nvda.comparison_classification == "structural_and_operational_exposure"
    assert nvda.entity_mapping.mapping_status == "matched"
    assert nvda.question_flags.is_structurally_central_with_disclosed_deps is True
    assert nvda.question_flags.is_structural_chokepoint_with_scenario_shortage is True
    assert nvda.operational_exposure is not None
    assert nvda.operational_exposure.financial_usd_inventory_records_excluded >= 1
    assert nvda.operational_exposure.physical_inventory_availability == "financial_disclosure_only_excluded"
    assert nvda.operational_exposure.scenario_outcomes is not None
    assert nvda.operational_exposure.scenario_outcomes.has_scenario_shortage is True

    # Ensure scenario outcomes stripped cleanly when include_scenario=False
    nvda_no_scen = snapshot.by_canonical_id_without_scenario["nvda"]
    assert nvda_no_scen.operational_exposure is not None
    assert nvda_no_scen.operational_exposure.scenario_outcomes is None

    # Broadcom matched structurally & operationally, with 0 operational dependencies recorded
    avgo = snapshot.by_canonical_id_without_scenario["avgo"]
    assert avgo.comparison_classification == "structural_exposure_only"

    # TSMC & BorgWarner: real operational dependencies outside the 250-company structural graph
    tsm = snapshot.by_canonical_id_without_scenario["tsm"]
    bwa = snapshot.by_canonical_id_without_scenario["bwa"]
    assert tsm.comparison_classification == "operational_exposure_only"
    assert bwa.comparison_classification == "operational_exposure_only"
    assert tsm.question_flags.has_operational_deps_low_structural_centrality is True

    # Amazon / Microsoft: high structural centrality outside the 30-company operational pilot
    amzn = snapshot.by_canonical_id_without_scenario["amzn"]
    assert amzn.comparison_classification == "insufficient_operational_evidence"
    assert amzn.question_flags.is_high_structural_insufficient_operational is True

    # Bunge: outside structural graph + 0 real procurement links; scenario-only stays segregated
    bg_no = snapshot.by_canonical_id_without_scenario["bg"]
    bg_yes = snapshot.by_canonical_id_with_scenario["bg"]
    assert bg_no.comparison_classification == "insufficient_structural_evidence"
    assert bg_no.operational_exposure is not None
    assert bg_no.operational_exposure.disclosed_or_verified_relationships_count == 0
    assert bg_yes.operational_exposure is not None
    assert bg_yes.operational_exposure.scenario_outcomes is not None
    assert bg_yes.operational_exposure.scenario_outcomes.scenario_only_relationships_count == 1


def test_combined_api_endpoints_and_regression_isolation(api_client: TestClient) -> None:
    """Exercise all 6 `/api/v1/combined` endpoints, filters, error cases, and O1-O5/structural APIs."""
    r_ov = api_client.get("/api/v1/combined/overview")
    assert r_ov.status_code == 200
    ov = r_ov.json()
    assert ov["success"] is True
    assert ov["data"]["structural_network_nodes"] == 250
    assert ov["data"]["structural_network_edges"] == 445
    assert ov["data"]["operational_pilot_companies"] == 30
    q5 = next(q for q in ov["data"]["question_highlights"] if q["question_id"] == "Q5")
    assert q5["count"] == 0  # include_scenario defaults to false

    r_ov_scen = api_client.get("/api/v1/combined/overview", params={"include_scenario": True})
    assert r_ov_scen.status_code == 200
    q5_s = next(q for q in r_ov_scen.json()["data"]["question_highlights"] if q["question_id"] == "Q5")
    assert q5_s["count"] >= 1
    assert "nvda" in q5_s["sample_entity_ids"]

    # Company endpoint (real evidence vs scenario)
    r_nvda = api_client.get("/api/v1/combined/company/nvda")
    assert r_nvda.status_code == 200
    assert r_nvda.json()["data"]["operational_exposure"]["scenario_outcomes"] is None

    r_nvda_scen = api_client.get("/api/v1/combined/company/nvda", params={"include_scenario": True})
    assert r_nvda_scen.status_code == 200
    scen_out = r_nvda_scen.json()["data"]["operational_exposure"]["scenario_outcomes"]
    assert scen_out["provenance_label"] == "SCENARIO_ONLY"
    assert scen_out["has_scenario_shortage"] is True

    # Unknown company -> clean leak-free 404
    r_404 = api_client.get("/api/v1/combined/company/unknown_co_xyz")
    assert r_404.status_code == 404
    assert r_404.json()["success"] is False

    # Exposure filtering & pagination
    r_exp = api_client.get(
        "/api/v1/combined/exposure",
        params={"industry": "electronics", "classification": "structural_and_operational_exposure", "limit": 20, "offset": 0},
    )
    assert r_exp.status_code == 200
    exp_data = r_exp.json()["data"]
    assert exp_data["include_scenario"] is False
    assert exp_data["total_count"] >= 5
    exp_ids = {item["canonical_entity_id"] for item in exp_data["items"]}
    assert {"nvda", "mu", "amd", "intc"}.issubset(exp_ids)

    # Components endpoint
    r_comp = api_client.get(
        "/api/v1/combined/components",
        params={"industry": "electronics", "limited_alternatives_only": True, "include_scenario": True},
    )
    assert r_comp.status_code == 200
    comp_items = r_comp.json()["data"]["items"]
    comp_ids = {item["component_id"] for item in comp_items}
    assert "comp_semi_logic_wafer_euv" in comp_ids
    euv_item = next(c for c in comp_items if c["component_id"] == "comp_semi_logic_wafer_euv")
    assert euv_item["has_limited_qualified_alternatives"] is True
    assert euv_item["scenario_shortage_observed"] is True

    # Data quality endpoint
    r_dq = api_client.get("/api/v1/combined/data-quality")
    assert r_dq.status_code == 200
    dq = r_dq.json()["data"]
    assert dq["total_reconciled_entities"] == 265
    assert dq["financial_usd_inventory_records_excluded"] > 0
    assert dq["scenario_consistency_status"] == "valid"

    # Compare endpoint
    r_cmp = api_client.post(
        "/api/v1/combined/compare",
        json={"company_ids": ["nvda", "mu", "tsm", "amzn"], "include_scenario": True},
    )
    assert r_cmp.status_code == 200
    cmp_data = r_cmp.json()["data"]
    assert len(cmp_data["compared_entities"]) == 4
    assert "comp_semi_hbm_dram" in cmp_data["shared_operational_components"] or "comp_semi_logic_wafer_euv" in cmp_data["shared_operational_components"]
    assert any(
        e["source_company_id"] == "mu" and e["target_company_id"] == "nvda"
        for e in cmp_data["direct_structural_edges_between_selected"]
    )

    # Error responses on POST /compare (400 duplicate, 404 unknown, 422 empty)
    assert api_client.post("/api/v1/combined/compare", json={"company_ids": ["nvda", "NVDA"]}).status_code == 400
    assert api_client.post("/api/v1/combined/compare", json={"company_ids": ["nvda", "bad_co"]}).status_code == 404
    assert api_client.post("/api/v1/combined/compare", json={"company_ids": []}).status_code == 422

    # Structural & operational endpoints still intact
    r_net = api_client.get("/api/v1/network/summary")
    assert r_net.status_code == 200
    assert r_net.json()["data"]["total_nodes"] == 250
    assert r_net.json()["data"]["total_edges"] == 445

    r_op = api_client.get("/api/v1/operational/overview")
    assert r_op.status_code == 200
    assert r_op.json()["data"]["pilot_company_count"] == 30


def test_combined_endpoints_concurrent_requests(api_client: TestClient) -> None:
    """Confirm combined read endpoints handle concurrent requests safely."""
    urls = [
        "/api/v1/combined/overview",
        "/api/v1/combined/company/nvda",
        "/api/v1/combined/exposure?limit=10",
        "/api/v1/combined/components?industry=automotive",
        "/api/v1/combined/data-quality",
    ]
    with ThreadPoolExecutor(max_workers=5) as pool:
        results = list(pool.map(api_client.get, urls))
    assert all(res.status_code == 200 and res.json()["success"] is True for res in results)
