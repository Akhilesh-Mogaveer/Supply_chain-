"""Run SCCS Phase 2 advanced network analysis from the repository root."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sccs.network.network_analysis import run_advanced_network_analysis


if __name__ == "__main__":
    run_advanced_network_analysis()
