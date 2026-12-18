"""
CLI entrypoint for SCCS Operational Intelligence Phase O2 enrichment and compatibility evaluation.

Usage from repository root:
  python backend/scripts/run_operational_phase_o2.py --fetch-sec
  python backend/scripts/run_operational_phase_o2.py
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sccs_operational.enrichment_o2 import run_phase_o2_enrichment  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Run SCCS Phase O2 operational enrichment.")
    parser.add_argument(
        "--fetch-sec",
        action="store_true",
        help="Fetch additional SEC 10-K prose excerpts if not already cached in data/operational/raw/.",
    )
    args = parser.parse_args()

    report = run_phase_o2_enrichment(fetch_live_sec_prose=args.fetch_sec)
    print("Phase O2 Quality:", report["quality_status"], "| Errors:", report["validation_errors"])
    print("Data Corrections:", report["data_corrections"])
    print("Physical Inventory Guard Demo:", report["physical_inventory_guard_demo"])


if __name__ == "__main__":
    main()
