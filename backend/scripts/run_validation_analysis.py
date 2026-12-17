"""Run SCCS Phase 6 risk intelligence validation & robustness testing from the repository root."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sccs.validation.validation_analysis import print_validation_summary, run_phase6_validation


if __name__ == "__main__":
    output = run_phase6_validation()
    print_validation_summary(output)
