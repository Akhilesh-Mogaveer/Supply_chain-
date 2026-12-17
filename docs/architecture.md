# Supply Chain Cascade Simulator (SCCS) — Architecture Overview

## 1. Current Python Architecture (Phases 0–7A)

All Python backend source code lives inside `backend/`:
- **`backend/app/` (Phase 7A — FastAPI)**: Thin HTTP/REST application layer (`main.py`, `api/v1/endpoints/`, `core/`, `schemas/`, `services/`, `utils/`) exposing the SCCS engine under `/api/v1` and OpenAPI docs at `/docs`.
- **`backend/sccs/` (Phases 1–6 — Core Engine)**: Pure analytical NetworkX/Pandas/SciPy package backed by shared CSV datasets (`data/`) and phase-segregated deliverables (`results/`).
- **`backend/scripts/`**: Reproducible CLI entry points runnable from the repository root (`python backend/scripts/run_*.py`).
- **`backend/tests/`**: `33` scientific regression tests (`unittest`) plus backend unit and FastAPI `TestClient` integration tests (`pytest`).

### Dependency Layering (Acyclic Package Graph)

```text
backend/app/ (FastAPI HTTP, schemas, services, config)
       │
       ▼
sccs.utils.paths
       │
       ├──► sccs.data_processing (raw inspection, cleaning, validation)
       │
       └──► sccs.network (build_network, network_analysis)
                   │
                   └──► sccs.simulation (DisruptionSimulator, multi_disruption_analysis)
                               │
                               ├──► sccs.resilience (Phase 3 structural resilience)
                               │
                               └──► sccs.risk_intelligence (Phase 5 scoring, scenarios, warnings)
                                           │
                                           └──► sccs.validation (Phase 6 sensitivity & robustness)
```

### Key Architectural Invariants

1. **Read-Only Master Graph**: `sccs.network.build_network.build_network()` loads `data/processed/clean_companies.csv` and `data/processed/clean_relations.csv` into an `nx.DiGraph` (`250` nodes, `445` directed `supplier_id -> customer_id` edges). Every disruption simulation clones `master_graph.copy()` and removes disrupted node(s) on the isolated scenario graph, leaving `master_graph` strictly unmodified.
2. **Centralized Path Resolution**: `sccs.utils.paths` and `app.utils.path_utils` resolve `data/raw/`, `data/processed/`, and `results/<phase>/` relative to the repository root via `pathlib`, ensuring consistent cross-platform execution from any working directory.
3. **Single Source of Truth for Algorithms**: Single- and multi-supplier BFS cascade propagation and affected-set resilience classification live exclusively in `sccs.simulation.disruption_simulator.DisruptionSimulator` and are reused by `resilience`, `risk_intelligence`, `validation`, and `backend/app/services/`.
4. **Scientific Integrity Boundaries**: The graph models unweighted binary supply dependencies only; structural scores in `[0, 100]` and resilience classifications never imply capacity sufficiency, operational failure, or financial loss.

---

## 2. Planned Phase 7B Integration (React Frontend)

> **Status**: FastAPI backend implemented in `backend/` (Phase 7A); React `frontend/` intentionally deferred to Phase 7B.

- **`backend/` (Implemented — FastAPI)**: Exposes `/api/v1/*` REST/JSON endpoints wrapping `sccs.network`, `sccs.simulation`, `sccs.resilience`, `sccs.risk_intelligence`, and verified `results/` artifacts without modifying core graph algorithms or mutating shared graph state.
- **`frontend/` (Planned — React)**: Will consume `backend/` JSON endpoints to render interactive cascade graphs, scenario comparisons, criticality/vulnerability rankings, and structural early warnings alongside explicit scientific limitation notes.
