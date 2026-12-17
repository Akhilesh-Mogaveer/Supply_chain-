"""Run SCCS Phase 3 structural resilience analysis from the repository root."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sccs.resilience.resilience_analysis import print_resilience_report, run_resilience_analysis


if __name__ == "__main__":
    output = run_resilience_analysis()
    print_resilience_report(output["comparative_df"], output["output_dir"])
