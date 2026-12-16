"""Run SCCS Phase 5 risk intelligence & scenario analysis from the repository root."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sccs.risk_intelligence.risk_intelligence import (
    print_risk_intelligence_summary,
    run_risk_intelligence,
)


if __name__ == "__main__":
    output = run_risk_intelligence()
    print_risk_intelligence_summary(output)
