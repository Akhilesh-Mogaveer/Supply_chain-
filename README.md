# Supply Chain Cascade Simulator (SCCS)

A modular Python network science and disruption simulation platform for analyzing structural exposure, supplier redundancy, multi-supplier cascade overlap, explainable risk intelligence, and validation robustness on directed supply-chain networks.

---

## Project Structure

```text
Supply_chain-/
├── data/
│   ├── raw/                  # Immutable Sectivia raw CSV datasets
│   └── processed/            # Cleaned company (250) and relation (445) CSVs
├── sccs/
│   ├── data_processing/      # Dataset inspection, cleaning, and validation
│   ├── network/              # Directed graph construction and centrality analysis
│   ├── simulation/           # Single- and multi-supplier disruption engines
│   ├── resilience/           # Phase 3 structural supplier resilience analysis
│   ├── risk_intelligence/    # Phase 5 criticality, vulnerability, recommendations, warnings
│   ├── validation/           # Phase 6 sensitivity, proxy, tie, and synthetic validation
│   ├── visualization/        # Standalone network visualization script
│   └── utils/                # Centralized project-root, data, and results path helpers
├── scripts/                  # Convenient CLI entry points runnable from repo root
├── tests/
│   ├── unit/                 # Synthetic graph and mathematical unit tests
│   └── integration/          # Real 250-node / 445-edge network and report tests
├── results/
│   ├── analysis/             # Phase 2 global metrics & centrality deliverables
│   ├── simulation/           # Initial single-supplier simulation deliverables
│   ├── resilience/           # Phase 3 structural resilience deliverables
│   ├── multi_disruption/     # Phase 4 simultaneous multi-disruption deliverables
│   ├── risk_intelligence/    # Phase 5 risk ranking, recommendations, and warnings
│   └── validation/           # Phase 6 validation and robustness reports
├── docs/
│   └── architecture.md       # System architecture and future Phase 7 API/UI boundary
├── .github/workflows/ci.yml  # GitHub Actions automated test workflow
├── AGENTS.md                 # Portable AI coding assistant guidelines
├── pyproject.toml            # Python package configuration
└── README.md
```

---

## Installation

Requires Python 3.11+ (tested on Python 3.13).

```bash
pip install -e .
```

Or install runtime dependencies directly:

```bash
pip install networkx pandas matplotlib
```

---

## Dataset Locations

- **Raw datasets**: `data/raw/sectivia-companies.csv` and `data/raw/sectivia-relations.csv`
- **Processed datasets**: `data/processed/clean_companies.csv` (`250` companies) and `data/processed/clean_relations.csv` (`445` directed `supplier_id -> customer_id` edges)

---

## Execution Commands

Run all entry points from the repository root:

```bash
# Phase 2: Network topology & centrality analysis
python scripts/run_network_analysis.py

# Single-supplier disruption simulation (benchmark suite or specific company)
python scripts/run_single_disruption.py --company Nvidia
python scripts/run_single_disruption.py --suite

# Phase 3: Structural resilience analysis (Amazon, Microsoft, Nvidia, Intel)
python scripts/run_resilience_analysis.py

# Phase 4: Multiple simultaneous supplier disruption analysis
python scripts/run_multi_disruption.py

# Phase 5: Risk intelligence, scenario recommendation, & early warnings
python scripts/run_risk_intelligence.py

# Phase 6: Risk intelligence validation & robustness testing
python scripts/run_validation_analysis.py
```

---

## Test Commands

Run the full unit and integration test suite (`33` tests across Phases 3–6):

```bash
python -m unittest discover -s tests -v
```

Run unit or integration tests individually:

```bash
python -m unittest discover -s tests/unit -v
python -m unittest discover -s tests/integration -v
```

---

## Results Locations

- `results/analysis/` — Degree, betweenness, WCC/SCC, MPCI, and network summary JSON/CSVs/PNGs
- `results/simulation/` — Legacy single-supplier BFS cascade outputs
- `results/resilience/` — Phase 3 structural resilience CSVs, JSON, and PNGs
- `results/multi_disruption/` — Phase 4 multi-supplier exposure, overlap, and comparison deliverables
- `results/risk_intelligence/` — Phase 5 criticality/vulnerability rankings, recommended scenarios, and structural early warnings
- `results/validation/` — Phase 6 weight sensitivity, concentration proxy comparisons, synthetic robustness checks, and audit reports

---

## Scientific Scope & Limitations

The dataset represents unweighted binary recorded supplier-to-customer links (`250` nodes, `445` edges). It does not contain transaction volumes, procurement spend, inventory buffers, lead times, supplier capacities, contract substitutability, or real-time disruption probabilities. All resilience, criticality, and vulnerability outputs represent structural graph properties—not operational failure predictions or financial loss estimates.
