# Supply Chain Cascade Simulator (SCCS) — System Architecture & Methodology

SCCS is a multi-engine supply-chain analytics platform combining **Structural Network Intelligence (`backend/sccs`)**, **Product-Aware Operational Disruption Intelligence (`backend/sccs_operational`)**, and a **Combined Reconciliation Layer (`backend/sccs_combined`)**, served through a versioned **FastAPI (`backend/app`)** backend and consumed by a **React + TypeScript + Vite (`frontend/`)** console (*The Systemic Contagion Atlas*).

---

## 1. End-to-End Architecture & Layering

```text
frontend/ (React 19, TypeScript, Vite 8, Tailwind CSS v4)
   ├── Structural Intelligence    (8 modules)  ──► /api/v1/{health,network,companies,risks,simulations,scenarios,resilience,validation}
   ├── Operational Intelligence   (9 routes)   ──► /api/v1/operational/{overview,companies,catalog,scenarios/validate,compatibility,simulate}
   └── Combined Intelligence      (6 routes)   ──► /api/v1/combined/{overview,company/{id},exposure,components,data-quality,compare}
                    │
                    ▼  HTTP JSON Envelope ({success, message, data, meta})
backend/app/ (FastAPI, Pydantic v2, anyio worker offloading, EngineRegistry cache)
   ├── services/network_service, simulation_service, resilience_service, criticality_service, vulnerability_service, scenario_service, validation_service
   ├── services/operational_service
   └── services/combined_service
        │                        │                        │
        ▼                        ▼                        ▼
backend/sccs/          backend/sccs_operational/    backend/sccs_combined/
(Phases 1–6)           (Phases O1–O5)             (Phase O6)
- build_network()      - ingestion & profiling    - verified LEI/CIK/ID mapping
- network_analysis     - source_registry          - structural exposure extraction
- DisruptionSimulator  - compatibility engine     - operational impact extraction
- resilience_analysis  - scenario_validation      - side-by-side comparison
- risk_intelligence    - product/component BFS &    (NO artificial composite score)
- validation_analysis    pooled capacity allocation
        │                        │
        ▼                        ▼
data/raw/ & data/processed/   data/operational/{processed,scenarios,reports}/
(250 nodes, 445 edges)        (30 pilot firms, 4 industries, 8 sources)
```

---

## 2. Structural Engine Methodology (`backend/sccs/`, Phases 1–6)

1. **Directed Graph Construction (`sccs/network/build_network.py`)**:
   - Loads `data/processed/clean_companies.csv` (`250` companies) and `data/processed/clean_relations.csv` (`445` directed `supplier_id -> customer_id` edges) into a read-only NetworkX `DiGraph`.
   - Every scenario clones `master_graph.copy()` so `master_graph` strictly preserves `250` nodes and `445` edges after every simulation.
2. **BFS Disruption Cascades (`sccs/simulation/disruption_simulator.py`)**:
   - Single-supplier and simultaneous multi-supplier BFS traversal calculates shortest downstream cascade depth, direct (`depth = 1`) vs. indirect (`depth >= 2`) exposure, union reachability without double-counting overlapping buyers, and disruption source attribution.
3. **Structural Resilience (`sccs/resilience/resilience_analysis.py`)**:
   - Defines the **complete affected set** $A = \{S\} \cup \text{Downstream}(G, S)$ (single or multi-source).
   - For each exposed downstream company $v$, classifies recorded suppliers $u \in \text{Pred}_G(v)$ outside $A$ as unaffected structural alternatives (`Has Unaffected Recorded Supplier` vs. `No Unaffected Recorded Supplier`).
4. **Criticality, Vulnerability & Scenario Intelligence (`sccs/risk_intelligence/`)**:
   - Computes normalized criticality score $C_{\text{crit}}(u) \in [0, 100]$:
     $$C_{\text{crit}}(u) = 100\bigl(0.30\,R + 0.25\,U_0 + 0.20\,PR_{\text{rev}} + 0.15\,B + 0.10\,D_{\max}\bigr)$$
     combining downstream reachability $R$, zero-unaffected-supplier share $U_0$, reverse-graph PageRank $PR_{\text{rev}}$, betweenness centrality $B$, and normalized maximum cascade depth $D_{\max}$.
   - Evaluates structural concentration proxies ($1 / \text{in-degree}(v)$ and equal-share HHI proxy), recommends curated multi-disruption strategies, and flags structural early warnings.
5. **Model Validation (`sccs/validation/validation_analysis.py`)**:
   - Evaluates 6 weighting perturbations (baseline, equal, reach-heavy, unbuffered-heavy, centrality-heavy, depth-heavy), Spearman rank correlations across Top 10 / Top 20 sets, inverse supplier count vs. equal-share normalized HHI proxies, and synthetic invariance checks.

---

## 3. Operational Engine Methodology (`backend/sccs_operational/`, Phases O1–O5)

1. **Multi-Industry Pilot Coverage (`30` companies across `4` industries)**:
   - `electronics` (`8`), `automotive` (`8`), `pharmaceuticals` (`7`), and `food_agriculture` (`7`).
   - Distinguishes registered `headquarters_legal` addresses from physical manufacturing/processing facilities (`52` facility records total).
2. **Strict Provenance & Measurement Enums**:
   - **Evidence status**: `verified` (authoritative registry), `disclosed` (SEC EDGAR filing with URL/excerpt/date), `candidate` (baseline `clean_relations.csv` unweighted structural link), and `scenario-only` (segregated hypothetical stress-test input).
   - **Physical Stock vs. Financial USD Separation**: `29` SEC XBRL `USD` inventory records are classified as `financial_balance_sheet` with `usable_for_physical_stock = false` and strictly excluded from physical unit calculations (`29` excluded).
   - **Formulation vs. Procurement BOMs**: OpenFDA drug-ingredient records are tagged `formulation_composition` and never treated as commercial B2B procurement supplier links.
3. **Compatibility & Dual-Mode Disruption Simulator**:
   - Evaluates alternative suppliers (`eligible`, `conditionally_eligible`, `ineligible`, `unknown`) across component/category match, technical specification keywords, verified manufacturing sites (HQ-only rejected), buyer qualification, and known vs. `unknown` capacity (never assuming unlimited capacity).
   - **`evidence_only` mode**: Uses `verified`/`disclosed`/`candidate` links only; ignores `scenario-only` tables; keeps missing physical capacity/demand/inventory `unknown` without computing artificial physical shortages.
   - **`scenario_stress_test` mode**: Validates component, unit, period, and pathway coherence first (`validate_scenario_consistency`), deducts scenario physical stock once per `(buyer_id, component_id)`, allocates shared supplier capacity pools deterministically without over-allocation, and isolates scenario totals under `totals_scenario_stress_test`.

---

## 4. Combined Intelligence Methodology (`backend/sccs_combined/`, Phase O6)

- **Strict Entity Reconciliation (`entity_mapping.py`)**: Reconciles the `250` structural graph nodes and `30` operational pilot firms via explicit identifier matching (`15` matched across both engines, `250` unmatched single-engine entities: `235` structural-only outside the pilot + `15` operational-only not in the baseline graph; `0` ambiguous; `0` requires-review). Never merges companies by fuzzy name similarity alone.
- **No Blended Composite Score**: Structural metrics (`Crit`, `Out`, `In`, `Resilience`) and operational metrics (`disclosed`/`candidate` links, manufacturing sites, component alternative scarcity, USD exclusions) remain explicitly separated side by side under evidence-describing classifications (`structural_and_operational_exposure`, `structural_exposure_only`, `operational_exposure_only`, `insufficient_operational_evidence`, `insufficient_structural_evidence`, `no_detected_exposure`).
- **Answers Analytical Questions Q1–Q6**: Reconciles topological hubs vs. disclosed product exposure, limited-alternative components (`7 / 46` components with zero qualified real alternatives), structural-only vs. operational-only gaps, scenario stress outcomes (`SCENARIO_ONLY`), and USD/candidate evidence boundaries.

---

## 5. Known Scientific Limitations & Assumptions

- **Binary Structural Topology**: Baseline graph edges (`250` nodes, `445` edges) carry no transaction volumes, procurement spend, contract share, or failure probabilities. Structural criticality and resilience scores `[0, 100]` never measure operational continuity or dollar losses.
- **Operational Pilot Sparsity**: Real buyer physical demand (`0` real records) and verified supplier unit capacities are mostly undisclosed in public filings; consequently `evidence_only` simulations report unknown physical shortages honestly rather than synthesizing demand.
- **Equal-Share & Candidate Boundaries**: Phase 6 HHI proxies assume equal supplier shares strictly as structural sensitivity checks; `11` pilot companies currently have candidate-only structural links with zero verified commercial product relationships.
- **Synthetic Scenario Assumptions**: Any nonzero physical shortage or alternative supplier allocation originates solely from `data/operational/scenarios/` when explicitly running `mode="scenario_stress_test"` (`5` coherent validated pathways across electronics, automotive, and food/agriculture).
