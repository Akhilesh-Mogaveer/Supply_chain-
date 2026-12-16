# Supply Chain Cascade Simulator (SCCS) — Architecture Overview

## 1. Current Python Architecture (Phases 0–6)

SCCS is organized as an independent, modular Python analytical package (`sccs`) backed by immutable CSV datasets (`data/`), reproducible CLI runners (`scripts/`), phase-segregated output artifacts (`results/`), and automated `unittest` verification (`tests/`).

### Dependency Layering (Acyclic Package Graph)

```text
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
2. **Centralized Path Resolution**: `sccs.utils.paths` resolves `data/raw/`, `data/processed/`, and `results/<phase>/` relative to the repository root via `pathlib`, ensuring consistent execution from any working directory.
3. **Single Source of Truth for Algorithms**: Single- and multi-supplier BFS cascade propagation and affected-set resilience classification live exclusively in `sccs.simulation.disruption_simulator.DisruptionSimulator` and are reused by `resilience`, `risk_intelligence`, and `validation`.
4. **Scientific Integrity Boundaries**: The graph models unweighted binary supply dependencies only; structural scores in `[0, 100]` and resilience classifications never imply capacity sufficiency, operational failure, or financial loss.

---

## 2. Planned Phase 7+ Integration (React Frontend & FastAPI Backend)

> **Status**: Not yet implemented (`frontend/` and `backend/` are intentionally absent in Phase 0).

When Phase 7 begins, `sccs` will serve as the pure analytical core imported by a thin web API layer:

- **`backend/` (Planned — FastAPI)**: Will expose REST/JSON endpoints wrapping `sccs.network`, `sccs.simulation`, `sccs.resilience`, and `sccs.risk_intelligence` without modifying core graph algorithms or mutating shared graph state.
- **`frontend/` (Planned — React)**: Will consume `backend/` JSON endpoints to render interactive cascade graphs, scenario comparisons, criticality/vulnerability rankings, and structural early warnings alongside explicit scientific limitation notes.
