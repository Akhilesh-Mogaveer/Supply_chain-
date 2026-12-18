"""Comprehensive Phase O4 API hardening, schema, error handling, empty-dataset, concurrency, and regression tests."""

from __future__ import annotations

import shutil
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_ROOT = Path(__file__).resolve().parents[2]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402
from sccs.network.build_network import build_network  # noqa: E402


def _copy_structural_store(tmp_path: Path) -> Path:
    repo_root = Path(__file__).resolve().parents[3]
    data_dir = tmp_path / "data"
    shutil.copytree(repo_root / "data" / "processed", data_dir / "processed")
    shutil.copytree(repo_root / "data" / "raw", data_dir / "raw")
    return data_dir


def test_o4_contracts_filtering_pagination_and_swagger_docs() -> None:
    """Verify Phase O4 response schemas, filtering, limit/offset pagination, and OpenAPI docs."""
    app = create_app()
    with TestClient(app) as client:
        # Swagger /docs & /openapi.json reflect all 6 operational routes cleanly
        r_docs = client.get("/docs")
        assert r_docs.status_code == 200
        schema = client.get("/openapi.json").json()
        for path_suffix in (
            "/api/v1/operational/overview",
            "/api/v1/operational/companies",
            "/api/v1/operational/catalog",
            "/api/v1/operational/scenarios/validate",
            "/api/v1/operational/compatibility",
            "/api/v1/operational/simulate",
        ):
            assert path_suffix in schema["paths"]

        # 1. Overview structured fields
        r_ov = client.get("/api/v1/operational/overview")
        assert r_ov.status_code == 200
        ov = r_ov.json()["data"]
        assert ov["phase"] == "O4"
        assert ov["supported_industries"] == [
            "electronics",
            "automotive",
            "pharmaceuticals",
            "food_agriculture",
        ]
        assert ov["pilot_company_count"] == 30
        assert ov["facility_coverage"]["headquarters_legal_facilities"] == 30
        assert ov["facility_coverage"]["manufacturing_or_processing_facilities"] == 21
        assert ov["physical_inventory_availability"]["availability_status"] == "unavailable_in_real_data"
        assert ov["physical_inventory_availability"]["real_usable_record_count"] == 0
        assert ov["supplier_capacity_availability"]["availability_status"] == "unavailable_in_real_data"
        assert ov["buyer_demand_availability"]["availability_status"] == "unavailable_in_real_data"
        assert ov["scenario_consistency"]["validation_status"] == "valid"
        assert ov["scenario_consistency"]["valid_pathway_count"] == 5
        assert ov["scenario_consistency"]["invalid_pathway_count"] == 0
        assert len(ov["data_quality"]["warnings"]) >= 3

        # 2. Companies pagination & exact ID filtering
        r_pg1 = client.get("/api/v1/operational/companies?limit=5&offset=0")
        r_pg2 = client.get("/api/v1/operational/companies?limit=5&offset=5")
        assert r_pg1.status_code == 200 and r_pg2.status_code == 200
        d1, d2 = r_pg1.json()["data"], r_pg2.json()["data"]
        assert d1["total_count"] == 30 and d1["returned_count"] == 5
        assert d2["total_count"] == 30 and d2["returned_count"] == 5
        assert {x["company_id"] for x in d1["items"]}.isdisjoint({x["company_id"] for x in d2["items"]})

        r_cid = client.get("/api/v1/operational/companies?company_id=nvda")
        assert r_cid.status_code == 200
        assert r_cid.json()["data"]["total_count"] == 1
        assert r_cid.json()["data"]["items"][0]["company_id"] == "nvda"

        # 3. Catalog filtering, BOM distinction, & include_scenario=false toggle
        r_cat_real = client.get("/api/v1/operational/catalog?industry=pharmaceuticals&include_scenario=false")
        assert r_cat_real.status_code == 200
        cat_pharma = r_cat_real.json()["data"]
        assert cat_pharma["scenario_pathway_count"] == 0
        assert cat_pharma["scenario_pathways"] == []
        assert cat_pharma["formulation_composition_count"] == 48
        assert all(link["is_procurement_contract"] is False for link in cat_pharma["product_component_links"])

        r_cat_comp = client.get("/api/v1/operational/catalog?component_id=comp_auto_inverter")
        assert r_cat_comp.status_code == 200
        assert r_cat_comp.json()["data"]["component_count"] == 1
        assert r_cat_comp.json()["data"]["scenario_pathway_count"] == 1

        # 4. Scenarios validation detailed counts
        r_val = client.get("/api/v1/operational/scenarios/validate")
        assert r_val.status_code == 200
        val = r_val.json()["data"]
        assert val["validation_status"] == "valid"
        assert val["component_mismatch_count"] == 0
        assert val["unit_mismatch_count"] == 0
        assert val["period_mismatch_count"] == 0
        assert val["missing_record_count"] == 0


def test_o4_error_validation_malformed_inputs_and_empty_leak_free() -> None:
    """Test all invalid inputs, 400/404/422 responses, and confirm zero path or traceback leakage."""
    app = create_app()
    with TestClient(app) as client:
        # 422 checks: bad pagination, bad industry, blank required fields, malformed JSON body
        bad_422_requests = [
            ("GET", "/api/v1/operational/companies?limit=0", None),
            ("GET", "/api/v1/operational/companies?limit=251", None),
            ("GET", "/api/v1/operational/companies?offset=-1", None),
            ("GET", "/api/v1/operational/companies?industry=space_tech", None),
            ("GET", "/api/v1/operational/catalog?industry=space_tech", None),
            ("POST", "/api/v1/operational/compatibility", {"buyer_company_id": "   ", "component_id": "comp_auto_inverter"}),
            ("POST", "/api/v1/operational/simulate", {"mode": "fake_mode", "disrupted_supplier_id": "tsm", "component_id": "comp_semi_logic_wafer_euv"}),
        ]
        for method, url, body in bad_422_requests:
            resp = client.request(method, url, json=body)
            assert resp.status_code == 422, f"Expected 422 for {method} {url}, got {resp.status_code}"
            assert resp.json()["success"] is False

        malformed = client.post(
            "/api/v1/operational/simulate",
            content="{not-valid-json",
            headers={"Content-Type": "application/json"},
        )
        assert malformed.status_code == 422

        # 400 business logic checks: missing target, empty strings, buyer==supplier, incompatible pair, bad period
        bad_400_requests = [
            ("POST", "/api/v1/operational/simulate", {"disrupted_supplier_id": "   ", "component_id": "comp_auto_inverter"}),
            ("POST", "/api/v1/operational/simulate", {"disrupted_supplier_id": "tsm"}),
            ("POST", "/api/v1/operational/simulate", {"disrupted_supplier_id": "tsm", "component_id": "comp_semi_logic_wafer_euv", "period": "invalid-period"}),
            ("POST", "/api/v1/operational/simulate", {"disrupted_supplier_id": "bwa", "component_id": "comp_semi_logic_wafer_euv"}),
            ("POST", "/api/v1/operational/compatibility", {"buyer_company_id": "nvda", "component_id": "comp_semi_logic_wafer_euv", "disrupted_supplier_id": "nvda"}),
            ("POST", "/api/v1/operational/compatibility", {"buyer_company_id": "nvda", "component_id": "comp_semi_logic_wafer_euv", "disrupted_supplier_id": "bwa"}),
        ]
        for method, url, body in bad_400_requests:
            resp = client.request(method, url, json=body)
            assert resp.status_code == 400, f"Expected 400 for {method} {url} {body}, got {resp.status_code}"
            txt = resp.text
            assert ":\\" not in txt and "Traceback" not in txt

        # 404 unknown resource checks
        bad_404_requests = [
            ("POST", "/api/v1/operational/simulate", {"disrupted_facility_id": "fac_unknown_999", "component_id": "comp_auto_inverter"}),
            ("POST", "/api/v1/operational/simulate", {"disrupted_supplier_id": "tsm", "product_id": "prod_unknown_999"}),
            ("POST", "/api/v1/operational/simulate", {"disrupted_supplier_id": "tsm", "component_id": "comp_unknown_999"}),
            ("POST", "/api/v1/operational/simulate", {"disrupted_supplier_id": "unknown_sup", "component_id": "comp_auto_inverter"}),
            ("POST", "/api/v1/operational/compatibility", {"buyer_company_id": "unknown_buyer", "component_id": "comp_auto_inverter"}),
        ]
        for method, url, body in bad_404_requests:
            resp = client.request(method, url, json=body)
            assert resp.status_code == 404, f"Expected 404 for {method} {url} {body}, got {resp.status_code}"


def test_o4_empty_datasets_and_explicit_cache_reload(tmp_path: Path) -> None:
    """Handle empty operational CSV tables cleanly without division errors, and test explicit refresh & invalidation."""
    data_dir = _copy_structural_store(tmp_path)
    op_proc = data_dir / "operational" / "processed"
    op_scen = data_dir / "operational" / "scenarios"
    op_proc.mkdir(parents=True)
    op_scen.mkdir(parents=True)

    # Copy minimal registry + empty headers across all remaining CSVs
    repo_op = Path(__file__).resolve().parents[3] / "data" / "operational"
    shutil.copy2(repo_op / "processed" / "source_registry.csv", op_proc / "source_registry.csv")
    for csv_path in (repo_op / "processed").glob("*.csv"):
        if csv_path.name == "source_registry.csv":
            continue
        header_only = csv_path.read_text(encoding="utf-8").splitlines()[0] + "\n"
        (op_proc / csv_path.name).write_text(header_only, encoding="utf-8")
    for csv_path in (repo_op / "scenarios").glob("*.csv"):
        header_only = csv_path.read_text(encoding="utf-8").splitlines()[0] + "\n"
        (op_scen / csv_path.name).write_text(header_only, encoding="utf-8")

    custom_app = create_app(Settings(DATA_DIR=data_dir))
    with TestClient(custom_app) as client:
        r_ov = client.get("/api/v1/operational/overview")
        assert r_ov.status_code == 200
        assert r_ov.json()["data"]["pilot_company_count"] == 0
        assert r_ov.json()["data"]["facility_coverage"]["total_facilities"] == 0
        assert r_ov.json()["data"]["scenario_consistency"]["is_valid"] is True

        r_cos = client.get("/api/v1/operational/companies")
        assert r_cos.status_code == 200 and r_cos.json()["data"]["total_count"] == 0

        r_cat = client.get("/api/v1/operational/catalog")
        assert r_cat.status_code == 200 and r_cat.json()["data"]["product_count"] == 0

        r_val = client.get("/api/v1/operational/scenarios/validate")
        assert r_val.status_code == 200 and r_val.json()["data"]["pathway_count"] == 0

        # Mutate scenario CSV with a broken unit/component row and verify refresh=true & signature detect it
        (op_scen / "scenario_inventory.csv").write_text(
            "inventory_id,company_id,facility_id,item_id,item_type,inventory_class,usable_for_physical_stock,quantity_or_value,unit,period,measurement_status,source_id,retrieval_date,provenance_note\n"
            "scen_bad,nvda,fac_nvda_hq,comp_missing,Bad,scenario_physical_stock,True,10.0,wafer_300mm,2026,scenario,src_phase_o1_scenario,2026-12-17,bad\n",
            encoding="utf-8",
        )
        r_val2 = client.get("/api/v1/operational/scenarios/validate?refresh=true")
        assert r_val2.status_code == 200
        assert r_val2.json()["data"]["is_valid"] is False
        assert r_val2.json()["data"]["error_count"] >= 1


def test_o4_consecutive_concurrent_reads_and_structural_preservation() -> None:
    """Confirm concurrent read/simulation requests succeed safely without mutating shared or structural state."""
    app = create_app()
    with TestClient(app) as client:
        # Warm cache first
        assert client.get("/api/v1/operational/overview").status_code == 200

        def _worker(idx: int) -> bool:
            r1 = client.get("/api/v1/operational/overview")
            r2 = client.get("/api/v1/operational/companies?limit=10&offset=0")
            r3 = client.get("/api/v1/operational/catalog?industry=electronics")
            r4 = client.post(
                "/api/v1/operational/compatibility",
                json={
                    "buyer_company_id": "nvda",
                    "component_id": "comp_semi_logic_wafer_euv",
                    "disrupted_supplier_id": "tsm",
                    "required_spec_keywords": ["EUV", "CoWoS"],
                    "include_scenario": False,
                },
            )
            r5 = client.post(
                "/api/v1/operational/simulate",
                json={
                    "industry": "electronics",
                    "disrupted_supplier_id": "tsm",
                    "component_id": "comp_semi_logic_wafer_euv",
                    "mode": "evidence_only" if idx % 2 == 0 else "scenario_stress_test",
                },
            )
            return all(r.status_code == 200 for r in (r1, r2, r3, r4, r5))

        with ThreadPoolExecutor(max_workers=6) as pool:
            outcomes = list(pool.map(_worker, range(12)))
        assert all(outcomes)

        # Structural regression check
        r_net = client.get("/api/v1/network/summary")
        assert r_net.status_code == 200
        assert r_net.json()["data"]["total_nodes"] == 250
        assert r_net.json()["data"]["total_edges"] == 445

        r_sim = client.post("/api/v1/simulations/single", json={"target_company_id": "amzn"})
        assert r_sim.status_code == 200
        assert r_sim.json()["data"]["master_graph_nodes_after"] == 250
        assert r_sim.json()["data"]["master_graph_edges_after"] == 445

    graph = build_network()
    assert graph.number_of_nodes() == 250
    assert graph.number_of_edges() == 445
