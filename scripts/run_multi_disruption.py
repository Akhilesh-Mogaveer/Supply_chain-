"""Run SCCS Phase 4 multiple simultaneous supplier disruption analysis from the repository root."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sccs.simulation.multi_disruption_analysis import (
    print_multi_disruption_report,
    run_multi_disruption_analysis,
)


if __name__ == "__main__":
    output = run_multi_disruption_analysis()
    print_multi_disruption_report(output["summary_df"], output["output_dir"])
