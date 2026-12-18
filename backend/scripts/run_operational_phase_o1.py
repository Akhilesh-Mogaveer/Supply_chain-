"""
CLI entrypoint for SCCS Operational Intelligence Phase O1 acquisition, validation, and reporting.

Usage from repository root:
  python backend/scripts/run_operational_phase_o1.py
  python backend/scripts/run_operational_phase_o1.py --offline-normalize
  python backend/scripts/run_operational_phase_o1.py --reports-only
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sccs_operational.acquisition import acquire_and_process_phase_o1  # noqa: E402
from sccs_operational.profiling import profile_operational_datasets  # noqa: E402
from sccs_operational.reporting import write_phase_o1_reports  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Run SCCS Operational Intelligence Phase O1 pipeline.")
    parser.add_argument(
        "--offline-normalize",
        action="store_true",
        help="Reprocess existing files in data/operational/raw/ without making external HTTP calls.",
    )
    parser.add_argument(
        "--reports-only",
        action="store_true",
        help="Validate existing data/operational/processed/ and scenarios/ and regenerate reports only.",
    )
    args = parser.parse_args()

    if args.reports_only:
        bundle = profile_operational_datasets()
        paths = write_phase_o1_reports(bundle)
    else:
        bundle = acquire_and_process_phase_o1(download_live=not args.offline_normalize)
        paths = write_phase_o1_reports(bundle)

    cov = bundle.coverage_summary
    qual = bundle.quality_summary
    print("Companies acquired:", cov["actual_companies_total"], "/", cov["target_pilot_companies_total"])
    print("Industry breakdown:", cov["company_counts_by_industry"])
    print("Processed entity counts:", cov["entity_counts_processed"])
    print("Quality status:", qual["overall_status"], "| Errors:", qual["total_validation_errors"])
    print("Reports:", {k: str(v) for k, v in paths.items()})


if __name__ == "__main__":
    main()
