# SCCS FastAPI Backend

The FastAPI backend exposes the **Supply Chain Cascade Simulator (SCCS)** analytical Python engine (`backend/sccs/`) over versioned REST APIs under `/api/v1`.

---

## Architecture

```text
backend/
├── app/
│   ├── main.py                  # FastAPI app factory, lifespan, CORS, error handlers
│   ├── api/v1/
│   │   ├── router.py            # /api/v1 router
│   │   └── endpoints/           # Health, network, companies, risks, simulations, scenarios, resilience, validation
│   ├── core/                    # Settings (.env), EngineRegistry cache, structured logging, safe exceptions
│   ├── schemas/                 # Pydantic request & response models
│   ├── services/                # Thin wrappers calling backend/sccs/* and reading verified reports
│   └── utils/                   # Cross-platform path & JSON serialization utilities
├── sccs/                        # Core SCCS analytical Python package (Phases 1–6)
├── scripts/                     # CLI runners for Phases 2–6
├── tests/                       # 33 core scientific regression tests + backend unit & FastAPI TestClient suites
├── requirements.txt             # Backend runtime & test dependencies (includes SciPy for nx.pagerank)
├── pyproject.toml               # Editable package & pytest configuration
└── .env.example                 # Non-secret environment configuration template
```

### Engine & Data Connection
- **Read-Only Master Graph**: `EngineRegistry` loads `data/processed/clean_companies.csv` (`250` companies) and `data/processed/clean_relations.csv` (`445` directed `supplier_id -> customer_id` edges) once via `sccs.network.build_network.build_network()`, verifying dataset file signatures (`mtime_ns`, byte size) for cache freshness.
- **Graph Isolation**: Disruption simulations (`POST /api/v1/simulations/single` and `/multiple`) delegate to `sccs.simulation.disruption_simulator.DisruptionSimulator`, which clones `master_graph.copy()` per scenario and runs off the asyncio event loop via `anyio.to_thread.run_sync`.
- **Report-First Reads**: Normal `GET` endpoints load verified outputs in `../results/` cleanly (with automatic live-engine fallback where appropriate, while `/api/v1/validation/*` reads Phase 6 reports read-only without heavy recomputation).

---

## Installation

From the repository root:

```bash
pip install -r backend/requirements.txt
pip install -e ./backend --no-deps
```

Or install directly from `backend/pyproject.toml`:

```bash
pip install -e "./backend[dev]"
```

### Environment Configuration

Copy `backend/.env.example` to `backend/.env` if overriding defaults:

- `SCCS_CORS_ORIGINS`: Comma-separated or JSON list of allowed frontend origins (default `http://localhost:3000`, `http://localhost:5173`, and `127.0.0.1` equivalents; never paired with wildcard `*` and credentials).
- `SCCS_ENABLE_CACHE`: Enable signature-validated in-memory caching (`true` by default).
- `SCCS_DATA_DIR` / `SCCS_RESULTS_DIR`: Optional directory overrides (defaults auto-resolve repo-root `data/` and `results/` via `pathlib`).

---

## Running the Backend API

From the repository root:

```bash
python -m uvicorn app.main:app --app-dir backend --reload
```

- **Swagger UI**: `http://127.0.0.1:8000/docs`
- **ReDoc**: `http://127.0.0.1:8000/redoc`
- **OpenAPI JSON**: `http://127.0.0.1:8000/openapi.json`

---

## API Endpoints (`/api/v1`)

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1/health` | API status, version, engine readiness, dataset availability, graph dimensions |
| `GET` | `/api/v1/network/summary` | Global network metrics (nodes, edges, density, components, DAG status) |
| `GET` | `/api/v1/network/graph` | Serialized nodes and directed edges (`limit`, `offset`, `sector`, `search`, `include_scores`) |
| `GET` | `/api/v1/companies` | Paginated, searchable, sortable company directory |
| `GET` | `/api/v1/companies/{company_id}` | Company profile, recorded suppliers/customers, network & risk metrics (`404` if missing) |
| `GET` | `/api/v1/risks/criticality` | Paginated, filterable Phase 5 supplier criticality ranking |
| `GET` | `/api/v1/risks/criticality/{company_id}` | Component breakdown & weighted contributions for a company |
| `GET` | `/api/v1/risks/vulnerability` | Paginated, filterable Phase 5 structural vulnerability ranking |
| `GET` | `/api/v1/risks/vulnerability/{company_id}` | Detailed structural vulnerability decomposition & recorded suppliers |
| `POST` | `/api/v1/simulations/single` | Single-supplier disruption simulation (`target_company_id`, optional `scenario_id`) |
| `POST` | `/api/v1/simulations/multiple` | Simultaneous multi-supplier simulation (`target_company_ids`, overlap, source attribution) |
| `GET` | `/api/v1/scenarios/recommended` | Phase 5 curated multi-supplier scenario recommendations |
| `GET` | `/api/v1/scenarios/compare` | Compare risk metrics across selected `scenario_ids` or `scenario_type` |
| `GET` | `/api/v1/resilience/{company_id}` | Phase 3 structural supplier redundancy breakdown for a company |
| `GET` | `/api/v1/validation/summary` | Phase 6 validation findings JSON |
| `GET` | `/api/v1/validation/rank-stability` | Paginated criticality ranking stability across 6 weighting schemes |
| `GET` | `/api/v1/validation/sensitivity` | Criticality weight sensitivity & category shift results |

All endpoints return a consistent JSON envelope:

```json
{
  "success": true,
  "message": "...",
  "data": {},
  "meta": {}
}
```

---

## Running Tests

From the repository root:

```bash
# Run all 33 scientific regression tests + backend unit & FastAPI TestClient integration tests
python -m pytest backend/tests -v

# Run the 33 core unittest scientific regression tests
python -m unittest discover -s backend/tests -v
```
