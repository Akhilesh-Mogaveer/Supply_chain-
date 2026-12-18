"""Integration tests verifying Phase O2 data corrections, compatibility output, and 30/250/445 preservation."""

from __future__ import annotations

import json
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[2]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sccs.network.build_network import build_network  # noqa: E402
from sccs_operational.compatibility import evaluate_physical_inventory  # noqa: E402
from sccs_operational.paths import get_operational_root  # noqa: E402
from sccs_operational.profiling import profile_operational_datasets  # noqa: E402


def test_phase_o2_corrected_classifications_and_report() -> None:
    """Verify live processed datasets enforce all Phase O2 semantic fixes cleanly."""
    bundle = profile_operational_datasets()
    assert bundle.quality_summary["overall_status"] == "passed"
    assert bundle.quality_summary["total_validation_errors"] == 0
    assert bundle.coverage_summary["actual_companies_total"] == 30

    # 1. Headquarters vs manufacturing facilities
    hq_facs = [f for f in bundle.facilities if f.facility_role == "headquarters_legal"]
    mfg_facs = [f for f in bundle.facilities if f.is_manufacturing_capable]
    assert len(hq_facs) == 30
    assert all(not f.is_manufacturing_capable for f in hq_facs)
    assert len(mfg_facs) >= 20

    # 2. Financial balance-sheet inventory separated from physical stock
    fin_inv = [i for i in bundle.inventories if i.inventory_class == "financial_balance_sheet"]
    assert len(fin_inv) == 29
    assert all(not i.usable_for_physical_stock for i in bundle.inventories)

    nvda_real = evaluate_physical_inventory("nvda", bundle.inventories, include_scenario=False)
    assert nvda_real.availability_status == "unknown"
    assert nvda_real.excluded_financial_records == 1

    # 3. BOM composition vs procurement BOM
    form_boms = [b for b in bundle.bom_items if b.bom_type == "formulation_composition"]
    proc_boms = [b for b in bundle.bom_items if b.bom_type == "manufacturing_procurement_bom"]
    assert len(form_boms) == 48
    assert len(proc_boms) >= 4

    # 4. Disclosed vs candidate relationships
    disclosed = [r for r in bundle.relationships if r.evidence_status == "disclosed"]
    candidates = [r for r in bundle.relationships if r.evidence_status == "candidate"]
    assert len(disclosed) >= 7
    assert len(candidates) == 18  # 19 baseline candidate edges minus mu->nvda corroborated by NVDA 10-K
    assert all(r.evidence_url and r.supporting_excerpt and r.evidence_date for r in disclosed)

    # 5. Compatibility report JSON present and valid
    rep_path = get_operational_root() / "reports" / "phase_o2_compatibility_report.json"
    assert rep_path.is_file()
    rep = json.loads(rep_path.read_text(encoding="utf-8"))
    assert rep["phase"] == "O2"
    assert rep["quality_status"] == "passed"


def test_structural_engine_preserved_after_phase_o2() -> None:
    """Confirm existing 250-node, 445-edge structural graph remains intact."""
    graph = build_network()
    assert graph.number_of_nodes() == 250
    assert graph.number_of_edges() == 445
