# Supply Chain Cascade Simulator (SCCS)

A modular Python network science and disruption simulation platform for analyzing structural exposure, supplier redundancy, multi-supplier cascade overlap, explainable risk intelligence, and validation robustness on directed supply-chain networks.

---

## Project Structure

```text
Supply_chain-/
├── backend/
│   ├── app/                  # FastAPI REST API (main, v1 endpoints, core, schemas, services, utils)
│   ├── sccs/                 # Core analytical Python engine (Phases 1–6)
│   ├── scripts/              # Convenient CLI entry points
│   ├── tests/                # 33 scientific regression tests + backend unit & FastAPI integration tests
│   ├── requirements.txt      # Backend API and scientific engine dependencies
│   ├── pyproject.toml        # Python package & pytest configuration
│   ├── .env.example          # Non-secret backend configuration template
│   └── README.md             # Backend architecture and API endpoint documentation
├── data/
│   ├── raw/                  # Immutable Sectivia raw CSV datasets
│   └── processed/            # Cleaned company (250) and relation (445) CSVs
├── results/
│   ├── analysis/             # Phase 2 global metrics & centrality deliverables
│   ├── simulation/           # Initial single-supplier simulation deliverables
│   ├── resilience/           # Phase 3 structural resilience deliverables
│   ├── multi_disruption/     # Phase 4 simultaneous multi-disruption deliverables
│   ├── risk_intelligence/    # Phase 5 risk ranking, recommendations, and warnings
│   └── validation/           # Phase 6 validation and robustness reports
├── docs/
│   └── architecture.md       # System architecture and future Phase 7B React boundary
├── .github/workflows/ci.yml  # GitHub Actions automated test workflow
├── AGENTS.md                 # Portable AI coding assistant guidelines
└── README.md
```

---

## Installation

Requires Python 3.11+ (tested on Python 3.13).

```bash
pip install -r backend/requirements.txt
pip install -e ./backend --no-deps
```

Or install directly from `backend/pyproject.toml`:

```bash
pip install -e "./backend[dev]"
```

---

## Starting the FastAPI Backend

Run from the repository root:

```bash
python -m uvicorn app.main:app --app-dir backend --reload
```

- **Swagger UI**: `http://127.0.0.1:8000/docs`
- **OpenAPI JSON**: `http://127.0.0.1:8000/openapi.json`
- See [backend/README.md](backend/README.md) for full endpoint documentation and `.env` settings.

---

## Dataset Locations

- **Raw datasets**: `data/raw/sectivia-companies.csv` and `data/raw/sectivia-relations.csv`
- **Processed datasets**: `data/processed/clean_companies.csv` (`250` companies) and `data/processed/clean_relations.csv` (`445` directed `supplier_id -> customer_id` edges)

---

## Execution Commands

Run all entry points from the repository root:

```bash
# Phase 2: Network topology & centrality analysis
python backend/scripts/run_network_analysis.py

# Single-supplier disruption simulation (benchmark suite or specific company)
python backend/scripts/run_single_disruption.py --company Nvidia
python backend/scripts/run_single_disruption.py --suite

# Phase 3: Structural resilience analysis (Amazon, Microsoft, Nvidia, Intel)
python backend/scripts/run_resilience_analysis.py

# Phase 4: Multiple simultaneous supplier disruption analysis
python backend/scripts/run_multi_disruption.py

# Phase 5: Risk intelligence, scenario recommendation, & early warnings
python backend/scripts/run_risk_intelligence.py

# Phase 6: Risk intelligence validation & robustness testing
python backend/scripts/run_validation_analysis.py
```

---

## Test Commands

Run all scientific regression tests and FastAPI backend tests:

```bash
python -m pytest backend/tests -v
```

Run the 33 core `unittest` scientific regression tests individually:

```bash
python -m unittest discover -s backend/tests -v
python -m unittest discover -s backend/tests/unit -v
python -m unittest discover -s backend/tests/integration -v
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
