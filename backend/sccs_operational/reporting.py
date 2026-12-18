"""Report generation for Phase O1 coverage, data quality, and acquisition summaries."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, Optional

from sccs_operational.paths import get_operational_subdir
from sccs_operational.profiling import OperationalProfileBundle


def write_phase_o1_reports(
    bundle: OperationalProfileBundle,
    raw_manifest: Optional[dict] = None,
    base_dir: Optional[Path] = None,
) -> Dict[str, Path]:
    """Write `source_coverage.json`, `data_quality.json`, and `acquisition_summary.md`."""
    reports_dir = get_operational_subdir("reports", base_dir=base_dir)

    cov_path = reports_dir / "source_coverage.json"
    qual_path = reports_dir / "data_quality.json"
    md_path = reports_dir / "acquisition_summary.md"

    coverage_payload = {
        "phase": "O1",
        "scope": "Accelerated Multi-Industry Operational Foundation (30 Companies, 4 Industries)",
        "coverage": bundle.coverage_summary,
        "raw_downloads": raw_manifest or {},
    }
    cov_path.write_text(json.dumps(coverage_payload, indent=2), encoding="utf-8")

    qual_path.write_text(json.dumps(bundle.quality_summary, indent=2), encoding="utf-8")

    cov = bundle.coverage_summary
    qual = bundle.quality_summary
    ind_rows = "\n".join(
        f"| `{ind}` | {vals['target']} | {vals['actual']} |"
        for ind, vals in cov["company_counts_by_industry"].items()
    )
    src_rows = "\n".join(
        f"| `{s['source_id']}` | {s['publisher']} | {s['license']} | `{s['access_status']}` | {s['retrieval_date']} |"
        for s in cov["source_registry_summary"]["sources"]
    )

    counts = cov["entity_counts_processed"]
    unknowns = cov["unknown_or_missing_operational_fields"]
    rels = cov["relationship_breakdown"]
    scen = cov["scenario_segregated_counts"]

    md_lines = [
        "# SCCS Operational Intelligence — Phase O1 Acquisition & Coverage Summary",
        "",
        "## 1. Pilot Company Coverage (Target vs. Actual)",
        "",
        f"- **Target Pilot Companies:** `{cov['target_pilot_companies_total']}`",
        f"- **Actual Acquired Companies:** `{cov['actual_companies_total']}`",
        f"- **Matched Existing Structural Entities (`clean_companies.csv`):** `{cov['structural_identity_reuse']['matched_existing_structural_companies']}`",
        f"- **New Operational Entities:** `{cov['structural_identity_reuse']['new_operational_entities']}`",
        "",
        "| Industry | Target | Actual |",
        "| --- | ---: | ---: |",
        ind_rows,
        "",
        "## 2. Processed Operational Entities vs. Scenario-Only Records",
        "",
        "| Entity Type | Processed Real Records | Segregated Scenario Records |",
        "| --- | ---: | ---: |",
        f"| Facilities | {counts['facilities']} | 0 |",
        f"| Products | {counts['products']} | 0 |",
        f"| Components | {counts['components']} | 0 |",
        f"| Product BOM Items | {counts['product_bom_items']} | 0 |",
        f"| Supplier Capabilities | {counts['supplier_capabilities']} | {scen['scenario_supplier_capabilities']} |",
        f"| Supply Relationships (Evidence-Backed vs Scenario) | {rels['evidence_backed_total']} | {rels['scenario_only_total']} |",
        f"| Inventory | {counts['inventory']} | {scen['scenario_inventory']} |",
        f"| Buyer Requirements | {counts['buyer_requirements']} | {scen['scenario_buyer_requirements']} |",
        "",
        "## 3. Data Quality & Unknown Measurement Accounting",
        "",
        f"- **Validation Status:** `{qual['overall_status']}` (`{qual['total_validation_errors']}` validation errors, `{qual['total_duplicate_ids']}` duplicate keys, `{qual['total_scenario_contamination_errors']}` scenario-contamination errors)",
        f"- **Disclosed Inventory Records (`USD`, SEC XBRL):** `{unknowns['disclosed_inventory_records']}`",
        f"- **Inventory Records Marked `unknown`:** `{unknowns['inventory_with_unknown_quantity']}`",
        f"- **Facilities with Unknown Capacity (`capacity_status = unknown`):** `{unknowns['facilities_with_unknown_capacity']}`",
        f"- **BOM Items with Unknown Per-Unit Mass (`measurement_status = unknown`):** `{unknowns['bom_items_with_unknown_quantity']}`",
        f"- **Supplier Capabilities / Buyer Demands in Processed Store:** `{unknowns['processed_supplier_capabilities_actual']}` / `{unknowns['processed_buyer_requirements_actual']}` (never fabricated when absent from public sources)",
        "",
        "## 4. Source Registry, Licenses & Acquisition Access Status",
        "",
        "| Source ID | Publisher | License | Access Status | Retrieval Date |",
        "| --- | --- | --- | --- | --- |",
        src_rows,
        "",
        "### Authentication / Access Limitations Recorded",
        "- **Open Supply Hub (`https://opensupplyhub.org/`):** Anonymous API queries to `/api/facilities/` returned `HTTP 401` (API token / account authentication required). Logged accurately as `manual_acquisition_required`; official portal URL preserved for manual download.",
    ]

    md_path.write_text("\n".join(md_lines) + "\n", encoding="utf-8")

    return {
        "source_coverage": cov_path,
        "data_quality": qual_path,
        "acquisition_summary": md_path,
    }
