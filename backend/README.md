# SCCS FastAPI Backend

The FastAPI backend exposes all three Supply Chain Cascade Simulator (SCCS) analytical packages — **Structural (`sccs`)**, **Operational (`sccs_operational`)**, and **Combined Reconciliation (`sccs_combined`)** — over `29` versioned REST API endpoints under `/api/v1`.

---

## Architecture

```text
backend/
├── app/
│   ├── main.py                  # FastAPI app factory, lifespan startup, CORS middleware, exception handlers
│   ├── api/v1/
│   │   ├── router.py            # /api/v1 router aggregating all 11 endpoint modules
│   │   └── endpoints/           # health, network, companies, criticality, vulnerability, simulations, scenarios, resilience, validation, operational, combined
│   ├── core/                    # Settings (backend/.env), signature-validated EngineRegistry cache, structured logging, leak-free error envelope
│   ├── schemas/                 # Pydantic request & response schemas (common, network, company, simulation, risk, scenario, validation, operational, combined)
│   ├── services/                # Thin read-only wrappers calling sccs.*, sccs_operational.*, sccs_combined.* & verified results/
│   └── utils/                   # Cross-platform Path resolution & JSON helpers
├── sccs/                        # Phases 1–6 structural network topology, BFS simulation, resilience, risk & validation engine
├── sccs_operational/            # Phases O1–O5 multi-industry operational ingestion, source registry, compatibility & dual-mode simulation engine
├── sccs_combined/               # Phase O6 strict LEI/CIK/ID reconciliation & side-by-side exposure engine
├── scripts/                     # CLI runners for Phases 2–6 and Operational Phases O1–O3
├── tests/                       # 81 pytest tests (including 33 core structural unittest checks + O1–O6 + FastAPI TestClient suites)
├── requirements.txt             # Backend runtime & test dependencies
├── pyproject.toml               # Python package definition (includes app*, sccs*, sccs_operational*, sccs_combined*)
└── .env.example                 # Non-secret environment configuration template
```

### Runtime Safety & Isolation
- **Read-Only Master Graph**: `EngineRegistry` loads `data/processed/clean_companies.csv` (`250` nodes) and `clean_relations.csv` (`445` directed `supplier_id -> customer_id` edges) once and validates file signatures (`mtime_ns`, byte size).
- **Graph Isolation & Async Offloading**: Simulations and combined matrix endpoints clone `master_graph.copy()` per call and run CPU-bound calculations inside `anyio.to_thread.run_sync`.
- **Evidence vs. Scenario Separation**: `evidence_only` and real `combined` defaults never incorporate `data/operational/scenarios/` records or convert `USD` financial inventory balances into physical stock.

---

## Installation & Configuration

From the repository root (Python 3.11+ required, verified on Python 3.13):

```bash
pip install -e "./backend[dev]"
```

Optional overrides: copy `backend/.env.example` to `backend/.env` (`backend/.env` is gitignored). See [`docs/DEPLOYMENT_AND_OPERATIONS.md`](../docs/DEPLOYMENT_AND_OPERATIONS.md) for all `SCCS_*` environment variables and production startup instructions.

---

## Running the Backend API

```bash
# Development (auto-reload)
python -m uvicorn app.main:app --app-dir backend --reload

# Production example
python -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000 --workers 2
```

- **Swagger UI**: `http://127.0.0.1:8000/docs`
- **ReDoc**: `http://127.0.0.1:8000/redoc`
- **OpenAPI JSON**: `http://127.0.0.1:8000/openapi.json`

---

## API Endpoints (`29` routes under `/api/v1`)

### System & Structural Intelligence (`17` endpoints)

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1/health` | API readiness, dataset availability, and master graph node/edge dimensions |
| `GET` | `/api/v1/network/summary` | Global network metrics (nodes, edges, density, components, DAG status) |
| `GET` | `/api/v1/network/graph` | Serialized nodes and directed edges (`limit`, `offset`, `sector`, `search`, `include_scores`) |
| `GET` | `/api/v1/companies` | Paginated, searchable, sortable company directory |
| `GET` | `/api/v1/companies/{company_id}` | Company profile, recorded suppliers/customers, network & risk metrics (`404` if missing) |
| `GET` | `/api/v1/risks/criticality` | Phase 5 supplier criticality ranking (`limit`/`offset`/filters) |
| `GET` | `/api/v1/risks/criticality/{company_id}` | Criticality factor decomposition for one company |
| `GET` | `/api/v1/risks/vulnerability` | Phase 5 structural vulnerability ranking |
| `GET` | `/api/v1/risks/vulnerability/{company_id}` | Structural vulnerability decomposition & supplier concentration proxies |
| `POST` | `/api/v1/simulations/single` | Single-supplier BFS disruption simulation |
| `POST` | `/api/v1/simulations/multiple` | Simultaneous multi-supplier disruption simulation (rejects duplicates / empty / unknown targets with `400`/`404`) |
| `GET` | `/api/v1/scenarios/recommended` | Phase 5 curated multi-supplier scenario recommendations |
| `GET` | `/api/v1/scenarios/compare` | Compare risk metrics across recommended scenario IDs |
| `GET` | `/api/v1/resilience/{company_id}` | Phase 3 unaffected recorded supplier analysis across cascade tiers |
| `GET` | `/api/v1/validation/summary` | Phase 6 weight perturbation, concentration proxy & synthetic robustness summary |
| `GET` | `/api/v1/validation/rank-stability` | Paginated ranking stability across 6 weighting schemes |
| `GET` | `/api/v1/validation/sensitivity` | Weight sensitivity & category transition table |

### Operational Intelligence (`6` endpoints — full contract in [`docs/OPERATIONAL_API_CONTRACT.md`](../docs/OPERATIONAL_API_CONTRACT.md))

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1/operational/overview` | 4-industry & 30-company coverage, provenance totals, data availability & consistency state |
| `GET` | `/api/v1/operational/companies` | Pilot firms with manufacturing-site vs. headquarters separation (`limit`/`offset`/filters) |
| `GET` | `/api/v1/operational/catalog` | Products, components, procurement vs. formulation BOMs & optional scenario pathways |
| `GET` | `/api/v1/operational/scenarios/validate` | Component, unit, period & pathway consistency audit |
| `POST` | `/api/v1/operational/compatibility` | Read-only alternative supplier compatibility assessment (`eligible`, `conditionally_eligible`, `ineligible`, `unknown`) |
| `POST` | `/api/v1/operational/simulate` | Dual-mode (`evidence_only` vs. `scenario_stress_test`) operational disruption simulation |

### Combined Intelligence (`6` endpoints)

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/v1/combined/overview` | Cross-engine entity reconciliation breakdown, evidence classifications & Q1–Q6 highlights |
| `GET` | `/api/v1/combined/company/{company_id}` | Combined dossier: LEI/CIK mapping proof, structural exposure, operational evidence & segregated scenarios (`404` if unknown) |
| `GET` | `/api/v1/combined/exposure` | Filterable, paginated reconciled matrix across `265` structural+pilot entities |
| `GET` | `/api/v1/combined/components` | Component alternative scarcity paired with structural buyer/supplier positions |
| `GET` | `/api/v1/combined/data-quality` | Cross-engine reconciliation audit, USD exclusions & scenario isolation diagnostics |
| `POST` | `/api/v1/combined/compare` | Side-by-side multi-company (`1–25` IDs) structural & operational comparison without merged scores |

### Standard Envelope & Error Codes

Every response uses `{"success": bool, "message": str, "data": ..., "meta": {...}}`. Expected HTTP domain error codes: `400 INVALID_SIMULATION_REQUEST`, `404 COMPANY_NOT_FOUND` / `RESOURCE_NOT_FOUND`, `422 VALIDATION_ERROR`, and sanitized `500 INTERNAL_SERVER_ERROR` / `DATA_UNAVAILABLE`.

---

## Running Tests

```bash
python -m pytest backend/tests -v
python -m unittest discover -s backend/tests -v
```
