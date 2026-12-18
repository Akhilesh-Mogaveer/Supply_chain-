"""Integration tests verifying Phase O1 outputs, 30-company multi-industry master, and repo invariants."""

from __future__ import annotations

import json
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[2]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sccs.network.build_network import build_network  # noqa: E402
from sccs_operational.paths import get_operational_root  # noqa: E402
from sccs_operational.profiling import profile_operational_datasets  # noqa: E402


def test_phase_o1_operational_store_and_reports_valid() -> None:
    """Verify actual data/operational/ deliverables pass all validation, license, and separation checks."""
    op_root = get_operational_root()
    for sub in ("raw", "processed", "scenarios", "reports"):
        assert (op_root / sub).is_dir(), f"Missing directory: {op_root / sub}"

    bundle = profile_operational_datasets()
    cov = bundle.coverage_summary
    qual = bundle.quality_summary

    assert cov["target_pilot_companies_total"] == 30
    assert cov["actual_companies_total"] == 30
    assert cov["company_counts_by_industry"]["electronics"]["actual"] == 8
    assert cov["company_counts_by_industry"]["automotive"]["actual"] == 8
    assert cov["company_counts_by_industry"]["pharmaceuticals"]["actual"] == 7
    assert cov["company_counts_by_industry"]["food_agriculture"]["actual"] == 7

    assert cov["structural_identity_reuse"]["matched_existing_structural_companies"] == 15
    assert cov["structural_identity_reuse"]["new_operational_entities"] == 15

    assert qual["overall_status"] == "passed"
    assert qual["total_validation_errors"] == 0
    assert qual["total_duplicate_ids"] == 0
    assert qual["total_scenario_contamination_errors"] == 0

    for fname in ("source_coverage.json", "data_quality.json", "acquisition_summary.md"):
        assert (op_root / "reports" / fname).is_file()

    cov_json = json.loads((op_root / "reports" / "source_coverage.json").read_text(encoding="utf-8"))
    assert cov_json["phase"] == "O1"
    assert cov_json["coverage"]["entity_counts_processed"]["facilities"] >= 30
    assert cov_json["coverage"]["entity_counts_processed"]["products"] > 0
    assert cov_json["coverage"]["entity_counts_processed"]["components"] > 0


def test_existing_structural_master_graph_untouched_by_phase_o1() -> None:
    """Ensure Phase O1 leaves the existing 250-node, 445-edge SCCS structural graph unmodified."""
    graph = build_network()
    assert graph.number_of_nodes() == 250
    assert graph.number_of_edges() == 445
