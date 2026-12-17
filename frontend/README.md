# SCCS React + TypeScript + Vite + Tailwind Frontend

Enterprise dark-theme supply-chain analytics platform for the **Supply Chain Cascade Simulator (SCCS)**, styled with Tailwind CSS v4 (`Archivo` + `Public Sans` + `JetBrains Mono`) and connected directly to the FastAPI `/api/v1/*` backend.

## Architecture & Modules

- **Supply Chain Landing Page**: Full-bleed editorial global cascade atlas backdrop (`src/assets/supply-chain-hero.jpg`), animated supply route pulses, staggered kinetic headline typography, live FastAPI network baseline readout, interactive 4-stage BFS propagation diagram, and scroll-triggered module launchpad.
- **8 Enterprise Intelligence Console Modules**:
  1. **Executive Intelligence Dashboard**: Master topology KPIs, Top 10 Critical Suppliers chart, 250-company Criticality vs. Vulnerability scatter plot, curated Phase 5 scenarios, and most structurally vulnerable firms.
  2. **Supply Chain Network Explorer**: Interactive HTML5 Canvas directed graph (`supplier_id -> customer_id`) with pan, zoom, reset, search highlight, sector filter, and keyboard-accessible directory table.
  3. **Disruption Simulation Workbench**: Single-supplier BFS (`POST /api/v1/simulations/single`) and simultaneous multi-supplier (`POST /api/v1/simulations/multiple`) scenarios with cascade subgraph overlay and exposed downstream table.
  4. **Risk Intelligence Center**: Supplier Criticality rankings with per-firm weighted contribution breakdown plus Structural Vulnerability rankings (`1 / in_degree` concentration proxy).
  5. **Scenario Intelligence**: Phase 5 curated multi-disruption strategies and consistent scenario comparison (`GET /api/v1/scenarios/*`).
  6. **Structural Resilience Analysis**: Phase 3 tier-by-tier redundancy audits (`GET /api/v1/resilience/{company_id}`) for benchmark suppliers (`Amazon`, `Microsoft`, `Nvidia`, `Intel`) or any firm.
  7. **Model Validation & Stability**: Phase 6 Spearman $\rho$ sensitivity charts across 6 weight configurations, synthetic robustness checks (`10 / 10`), and paginated rank stability table.
  8. **Company Intelligence Inspector**: Deep-dive company profile view (`GET /api/v1/companies/{id}`) and non-blocking slide-over inspector drawer across all modules.

## Local Development

1. Start the FastAPI backend from the repository root:
   ```bash
   python -m uvicorn app.main:app --app-dir backend --reload
   ```
2. Install frontend packages and start the Vite dev server (proxies `/api/*` to `http://127.0.0.1:8000`):
   ```bash
   npm --prefix frontend install
   npm --prefix frontend run dev
   ```
3. Build, lint, and test:
   ```bash
   npm --prefix frontend run build
   npm --prefix frontend run lint
   npm --prefix frontend run test
   ```
