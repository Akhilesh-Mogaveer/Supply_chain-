# Supply Chain Cascade Simulator (SCCS) — AI Development Guidelines

These project guidelines apply to all AI coding assistants and sessions working on this repository. They are self-contained, portable across machines and conversations, and provide **prompt-level guidance only** (unlike host-level hook enforcement in `gravitas-native`, markdown instructions do not block tool calls automatically).

---

## 1. Repository Architecture & Folder Responsibilities

- **`data/raw/` & `data/processed/`**: Read-only Sectivia datasets (`250` companies, `445` directed `supplier_id -> customer_id` edges).
- **`backend/app/`**: FastAPI Phase 7A backend (`main.py`, `api/v1/`, `core/`, `schemas/`, `services/`, `utils/`). Services wrap `sccs.*` engines and verified `results/` reports without duplicating scientific logic.
- **`backend/sccs/utils/paths.py`**: Centralized `pathlib` helpers (`get_project_root`, `resolve_processed_data_paths`, `resolve_raw_data_paths`, `get_results_dir`). Always use these instead of fragile relative paths.
- **`backend/sccs/data_processing/`**: Raw inspection, cleaning, and integrity scripts (`clean_companies`, `clean_data`, `check_relationships`, `validate_data`, `inspect_companies`, `inspect_data`).
- **`backend/sccs/network/`**: `build_network.py` (graph construction, `250` nodes / `445` edges) and `network_analysis.py` (degree, betweenness, WCC/SCC, DAG checks, MPCI).
- **`backend/sccs/simulation/`**: `disruption_simulator.py` (`DisruptionSimulator` single & multi-supplier BFS engines) and `multi_disruption_analysis.py` (Phase 4 experiments).
- **`backend/sccs/resilience/`**: `resilience_analysis.py` (Phase 3 structural resilience orchestration).
- **`backend/sccs/risk_intelligence/`**: `risk_intelligence.py` (Phase 5 criticality, vulnerability, recommendations, comparison, and early warnings).
- **`backend/sccs/validation/`**: `validation_analysis.py` (Phase 6 weight sensitivity, concentration proxies, tie audit, and synthetic robustness checks).
- **`backend/sccs/visualization/`**: `visualize_network.py` standalone graph plot.
- **`backend/scripts/`**: Runnable CLI wrappers from the repo root.
- **`backend/tests/`**: `unittest` scientific regression suite (`33` tests) and `pytest` backend unit/API tests (`python -m pytest backend/tests -v` or `python -m unittest discover -s backend/tests -v`).
- **`results/`**: Phase-specific outputs (`analysis/`, `simulation/`, `resilience/`, `multi_disruption/`, `risk_intelligence/`, `validation/`).
- **`docs/`**: Technical architecture documentation (`docs/architecture.md`).

---

## 2. Import Conventions

- Use absolute `sccs.*` imports across packages, scripts, and tests (e.g., `from sccs.network.build_network import build_network`, `from sccs.simulation.disruption_simulator import DisruptionSimulator`).
- Keep `sccs/` modules free of circular imports:
  `utils` -> `network` -> `simulation` -> `resilience` / `risk_intelligence` -> `validation`.
- Do not duplicate graph loading, BFS reachability, or supplier classification logic; reuse `build_network()` and `DisruptionSimulator`.

---

## 3. Data, Graph & Results Preservation Rules

- **Master Graph Immutability**: Never mutate `master_graph` (`250` nodes, `445` edges). Always clone (`master_graph.copy()`) for scenario operations and verify node/edge counts remain unchanged after every simulation.
- **Preserve Existing Datasets & Outputs**: Do not modify `data/raw/`, `data/processed/`, or existing phase outputs under `results/` (`analysis/`, `simulation/`, `resilience/`, `multi_disruption/`, `risk_intelligence/`, `validation/`) unless explicitly instructed.
- **No Fabricated Data or Claims**: All edges are unweighted binary dependencies. Never invent capacities, shares, volumes, failure probabilities, operational failures, or financial losses. Clearly distinguish topological exposure, structural resilience, and equal-share proxies from operational continuity.

---

## 4. Testing Requirements

- Run `python -m pytest backend/tests -v` (or `python -m unittest discover -s backend/tests -v`) after any change to `backend/sccs/` or `backend/app/`.
- Place synthetic/math unit tests in `backend/tests/unit/` and real-network / API integration tests in `backend/tests/integration/`.
- Include master-graph invariant assertions (`250` nodes, `445` edges) for any new graph or simulation feature.
- Report only directly observed test outputs, file paths, and metrics.

---

## 5. Rules for Future React & FastAPI Integration (Phase 7+)

- **Core Independence**: Keep the `sccs` Python package strictly decoupled from HTTP frameworks (`FastAPI`, `Pydantic` web schemas) and frontend tooling (`React`, `Node`).
- **Thin API Layer**: Future `backend/` endpoints must import and invoke `sccs.*` services/engines rather than duplicating graph, simulation, or scoring logic.
- **Contract-First Visualization**: Future `frontend/` components must surface scientific assumptions and limitations alongside metrics and never present structural scores as failure probabilities or financial losses.

---

## 6. Optional Generic Gravitas Core Setup (New Laptop)

This `AGENTS.md` is automatically discovered from the repository root without extra tooling. If you also want the generic `gravitas` workflow skill installed globally on a new machine, run:

```bash
npx skills add udaysharmadev/Gravitas --skill gravitas --agent antigravity --yes
```
