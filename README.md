# Supply Chain Cascade Simulator (SCCS)

An enterprise supply-chain analytics and disruption simulation platform uniting three analytical systems — **Structural Network Intelligence (Phases 1–6)**, **Multi-Industry Operational Intelligence (Phases O1–O5)**, and **Combined Entity Reconciliation (Phase O6)** — exposed via a **FastAPI** REST API (`29` endpoints) and interactive **React + TypeScript + Vite** console (*The Systemic Contagion Atlas*).

---

## Project Structure

```text
Supply_chain-/
├── backend/
│   ├── app/                  # FastAPI REST API (main, v1 endpoints, core, schemas, services, utils)
│   ├── sccs/                 # Structural Engine (Phases 1–6: topology, BFS, resilience, criticality, validation)
│   ├── sccs_operational/     # Operational Engine (Phases O1–O5: source registry, BOMs, compatibility, dual-mode sim)
│   ├── sccs_combined/        # Combined Intelligence Layer (Phase O6: strict LEI/CIK mapping & comparison)
│   ├── scripts/              # Reproducible CLI runners for structural & operational pipelines
│   ├── tests/                # 81 pytest unit & integration tests (includes 33 core structural unittest checks)
│   ├── pyproject.toml        # Editable/wheel package configuration
│   ├── requirements.txt      # Python runtime & test dependencies
│   └── .env.example          # Non-secret backend configuration template
├── frontend/
│   ├── src/                  # React 19 + TypeScript + Tailwind v4 UI across Structural (8), Operational (9), Combined (6) routes
│   ├── src/test/             # Vitest component & integration suite (29 tests across 5 test files)
│   ├── vite.config.ts        # Vite 8 build, Vitest config & `/api` proxy
│   └── .env.example          # Non-secret frontend environment template
├── data/
│   ├── raw/                  # Immutable Sectivia raw datasets
│   ├── processed/            # Structural network CSVs (250 companies, 445 directed supplier_id -> customer_id edges)
│   └── operational/          # 30-company multi-industry operational data (processed/, scenarios/, raw/, reports/)
├── results/                  # Preserved Phase 1–6 reports (analysis, simulation, resilience, multi_disruption, risk_intelligence, validation)
├── docs/
│   ├── architecture.md               # System architecture, engine methodology & scientific limitations
│   ├── OPERATIONAL_API_CONTRACT.md   # Operational API enum & schema specification
│   └── DEPLOYMENT_AND_OPERATIONS.md  # Production setup, env vars, data provenance & verification commands
└── README.md
```

---

## Quickstart & Local Setup

**Prerequisites**: Python `3.11+` (tested on Python `3.13`), Node.js `20+` and `npm`.

### 1. Backend Installation & Startup

```bash
pip install -e "./backend[dev]"
python -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

- **Health Check**: `http://127.0.0.1:8000/api/v1/health`
- **Swagger / OpenAPI**: `http://127.0.0.1:8000/docs` and `/openapi.json`
- Full API reference: [`backend/README.md`](backend/README.md) & [`docs/OPERATIONAL_API_CONTRACT.md`](docs/OPERATIONAL_API_CONTRACT.md)

### 2. Frontend Installation & Startup

```bash
npm --prefix frontend install
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173
```

Open `http://127.0.0.1:5173/` (Vite proxies `/api/*` to `http://127.0.0.1:8000` automatically).

---

## Analysis CLI Scripts

Run from the repository root:

```bash
# Structural Engine (Phases 2–6)
python backend/scripts/run_network_analysis.py
python backend/scripts/run_single_disruption.py --company Nvidia
python backend/scripts/run_resilience_analysis.py
python backend/scripts/run_multi_disruption.py
python backend/scripts/run_risk_intelligence.py
python backend/scripts/run_validation_analysis.py

# Operational Engine (Phases O1–O3)
python backend/scripts/run_operational_phase_o1.py
python backend/scripts/run_operational_phase_o2.py
python backend/scripts/run_operational_phase_o3.py
```

---

## Verification & Testing

```bash
# Core 33 structural regression tests + full 81-test backend suite
python -m unittest discover -s backend/tests -v
python -m pytest backend/tests -v

# Frontend production build, oxlint & 29-test Vitest suite
npm --prefix frontend run build
npm --prefix frontend run lint
npm --prefix frontend run test
```

See [`docs/DEPLOYMENT_AND_OPERATIONS.md`](docs/DEPLOYMENT_AND_OPERATIONS.md) for deployment checklists, `.env` variables, and dataset source provenance.

---

## Scientific Integrity & Known Limitations

- **Structural Network (`250` nodes, `445` edges)**: Unweighted binary dependencies without volume, spend, capacity, or failure probabilities. Structural scores in `[0, 100]` indicate graph centrality/exposure, never operational failures or financial losses.
- **Operational Pilot (`30` companies across `4` industries)**: Disclosed SEC filings cover corporate relationships (`25` real links) and company-level financial inventory (`29` USD records strictly excluded from physical stock). Physical demand and supplier capacity are undisclosed in public filings; `evidence_only` mode leaves unknown metrics as `unknown`/`null`.
- **Segregated Scenario Data**: Synthetic buffers, capacities, and buyer requirements under `data/operational/scenarios/` only execute in `scenario_stress_test` mode and never alter real-evidence totals.
- **Cross-Engine Reconciliation**: `15` matched companies, `235` baseline companies outside the pilot, and `15` operational firms outside the baseline graph (`265` reconciled entities; no heuristic fuzzy name merging).
