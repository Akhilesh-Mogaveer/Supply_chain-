# SCCS Deployment, Data Provenance & Operations Guide

## 1. Environment Configuration & Secret Safety

SCCS requires **no runtime secrets or external paid API keys** to serve the REST API and React console. Non-secret configuration templates are tracked in:
- [`backend/.env.example`](../backend/.env.example) (all settings prefixed with `SCCS_`)
- [`frontend/.env.example`](../frontend/.env.example) (`VITE_API_BASE_URL`)

`.gitignore` ignores `.env`, `backend/.env`, `backend/.env.*`, `frontend/.env`, and `frontend/.env.*` while keeping `*.env.example` templates tracked.

### Backend Settings (`backend/.env` / Environment Variables)

| Variable | Default | Purpose | Production Guidance |
| --- | --- | --- | --- |
| `SCCS_ENVIRONMENT` | `development` | Environment label exposed in `/api/v1/health` | Set to `production` |
| `SCCS_DEBUG` | `false` | Enables debug flags | Keep `false` in production |
| `SCCS_LOG_LEVEL` | `INFO` | Python logging level (`INFO`, `WARNING`, `ERROR`) | `INFO` or `WARNING` |
| `SCCS_API_V1_PREFIX` | `/api/v1` | FastAPI API prefix | Leave `/api/v1` unless gateway rewrites |
| `SCCS_CORS_ORIGINS` | Localhost origins (`3000`, `5173`) | Comma-separated or JSON list of allowed frontend origins | Replace with exact production origin(s), e.g. `["https://sccs.example.com"]` |
| `SCCS_CORS_ALLOW_CREDENTIALS` | `true` | Allow credentials on non-wildcard CORS origins | Automatically disabled if `*` is present in `CORS_ORIGINS` |
| `SCCS_ENABLE_CACHE` | `true` | Signature-validated graph & CSV/JSON read cache (`EngineRegistry`) | Keep `true` |
| `SCCS_DEFAULT_PAGE_SIZE` | `50` | Default pagination size | Tune within `1..MAX_PAGE_SIZE` |
| `SCCS_MAX_PAGE_SIZE` | `250` | Upper bound for paginated endpoints | Prevent unbounded memory responses |
| `SCCS_MAX_MULTI_DISRUPTION_TARGETS` | `25` | Maximum targets in multi-disruption / comparison payloads | Protects worker threads from combinatorial blowup |
| `SCCS_DATA_DIR` | Repo `../data` | Override root `data/` path | Mount read-only volume in containers |
| `SCCS_RESULTS_DIR` | Repo `../results` | Override root `results/` path | Mount read-only volume in containers |

### Frontend Settings (`frontend/.env`)

- Leave `VITE_API_BASE_URL` unset when serving frontend static files behind a reverse proxy or Vite dev proxy routing `/api/*` to the FastAPI backend.
- Set `VITE_API_BASE_URL=https://api.example.com` at build time (`npm --prefix frontend run build`) if the API is hosted on a separate origin (must also be listed in `SCCS_CORS_ORIGINS`).

---

## 2. Production Build & Startup Commands

### Backend (FastAPI + Uvicorn)

Install backend runtime dependencies from the repository root:

```bash
pip install -e ./backend
# Or with test dependencies:
pip install -e "./backend[dev]"
```

Run FastAPI in production (multiple worker processes behind TLS termination / Nginx / Caddy / cloud load balancer):

```bash
python -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000 --workers 2
```

Verify liveness/readiness:

```bash
curl -fsS http://127.0.0.1:8000/api/v1/health
```

Expected healthy checks:
- `data.status == "healthy"`
- `data.engine_available == true`
- `data.datasets_available == true`
- `data.master_graph_nodes == 250`
- `data.master_graph_edges == 445`

### Frontend (React + TypeScript + Vite)

```bash
npm --prefix frontend ci
npm --prefix frontend run build
```

Production static assets are emitted to `frontend/dist/` (`index.html` + hashed `assets/*.js`, `assets/*.css`, hero image). Preview locally with:

```bash
npm --prefix frontend run preview -- --host 127.0.0.1 --port 4173
```

---

## 3. Dataset Sources & Provenance Summary

### Structural Baseline (`data/raw/`, `data/processed/`)

- `data/raw/sectivia-companies.csv`, `data/raw/sectivia-relations.csv`: Raw baseline corporate entity & binary supplier-customer links.
- `data/processed/clean_companies.csv` (`250` nodes) and `data/processed/clean_relations.csv` (`445` directed `supplier_id -> customer_id` edges).
- Verified reports archived under `results/{analysis,simulation,resilience,multi_disruption,risk_intelligence,validation}/`.

### Operational Pilot Registry (`data/operational/processed/source_registry.csv`)

| Source ID | Publisher | License / Restrictions | Provenance Usage |
| --- | --- | --- | --- |
| `src_gleif_api` | GLEIF | CC0 1.0 Universal | Legal identity & LEI verification (`30` companies) |
| `src_sec_edgar` | U.S. SEC EDGAR | Public Domain (`<=10 req/s` User-Agent) | Form 10-K/20-F customer disclosures (`relationships`) & XBRL inventory balances (`29` USD excluded from physical stock) |
| `src_openfda_ndc` | U.S. FDA openFDA | CC0 1.0 Universal (clinical caveat) | Drug product & `formulation_composition` NDC ingredient records |
| `src_nhtsa_vpic` | U.S. DOT NHTSA | Public Domain | Automotive WMI / manufacturer verification |
| `src_un_comtrade_preview` | UN Statistics Division | Open Public Preview (`500` records/call) | Macro HS agricultural commodity trade context |
| `src_sectivia_relations` | SCCS Baseline | Internal Research Dataset | Inherited structural edges strictly classified as `candidate` |
| `src_open_supply_hub` | Open Supply Hub | CC BY-SA 4.0 (Auth required) | Documented manual acquisition status (anonymous GET 401); no scraping |
| `src_phase_o1_scenario` | SCCS Research Harness | `SCENARIO-ONLY` | Segregated synthetic stress-test assumptions under `data/operational/scenarios/` (`5` valid pathways) |

---

## 4. Comprehensive Testing & Verification Commands

Run all commands from the repository root (`Supply_chain-`):

```bash
# 1. Core 33 structural regression tests (unittest)
python -m unittest discover -s backend/tests -v

# 2. Full backend regression suite (81 pytest tests covering Phases 1–6 + Phases O1–O6 + FastAPI APIs)
python -m pytest backend/tests -v

# 3. Frontend TypeScript compile, production bundle, and linter
npm --prefix frontend run build
npm --prefix frontend run lint

# 4. Frontend Vitest component & integration suite (29 tests across 5 test files)
npm --prefix frontend run test
```
