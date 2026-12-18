# SCCS Operational Intelligence — Phase O1 Architecture & Compatibility Report

## 1. Repository Inspection Summary

This report documents the baseline SCCS architecture inspected prior to Phase O1 operational intelligence implementation, confirming strict preservation boundaries around Phases 1–7A.

| Layer | Location | Current Baseline | Phase O1 Impact |
| --- | --- | --- | --- |
| Core Structural Engine (Phases 1–6) | `backend/sccs/` | NetworkX/SciPy/Pandas unweighted directed graph (`250` nodes, `445` edges `supplier_id -> customer_id`), BFS simulator, resilience, risk intelligence, and validation. | **Preserved unmodified.** Zero changes to existing scientific algorithms or modules. |
| FastAPI Application (Phase 7A) | `backend/app/` | REST API (`/api/v1/*`) wrapping structural engine services and serialized `results/`. | **Preserved unmodified.** Existing routes, schemas, and responses remain unchanged. |
| Existing Structural Datasets | `data/raw/`, `data/processed/` | `sectivia-companies.csv`, `sectivia-relations.csv`, `clean_companies.csv` (`250` rows), `clean_relations.csv` (`445` rows). | **Preserved unmodified.** |
| Existing Structural Reports | `results/` | Phase-segregated artifacts under `analysis/`, `simulation/`, `resilience/`, `multi_disruption/`, `risk_intelligence/`, `validation/`. | **Preserved unmodified.** |
| React Frontend (Phase 7B + Unslop) | `frontend/` | Landing page + 8 interactive modules verified on desktop and mobile. | **Preserved unmodified.** No frontend pages added in Phase O1. |
| Test Suites | `backend/tests/`, `frontend/src/test/` | `44` backend pytest tests (`+9` subtests) and `3` frontend Vitest tests. | All existing tests preserved; new Phase O1 operational unit/integration tests added separately. |

---

## 2. Reusable Structures & Identity Alignment

### Structural Dataset Columns (`clean_companies.csv` & `clean_relations.csv`)
- **Companies (`250` rows):** `id` (lowercase ticker/short slug), `name`, `country`, `sector` (`ai`, `medicin`, `energi`, `forsvar`, `finans`, `quantum`), `segment`.
- **Relations (`445` rows):** `supplier_id`, `supplier_name`, `customer_id`, `customer_name` (unweighted binary edges).
- **Path & Config Reuse:** Root resolution follows `pathlib`-based project root discovery (`data/` + `backend/` anchors), keeping Windows and Linux paths portable.

### Avoiding Duplicate Companies Across the 30-Company Pilot
Out of the `30` approved pilot companies (`8` Electronics, `8` Automotive, `7` Pharmaceuticals, `7` Food & Agriculture):
- **`15` companies match existing entities in `data/processed/clean_companies.csv`** reliably and reuse the exact `id` (`company_id` = `structural_company_id`):
  - **Electronics (`7` reused + `1` new):** `nvda`, `amd`, `intc`, `mu`, `txn`, `avgo`, `dell` reused; `tsm` (TSMC) added as new operational entity.
  - **Automotive (`1` reused + `7` new):** `tsla` (Tesla) reused; `f`, `gm`, `tm`, `aptv`, `bwa`, `lea`, `alv` added as new operational entities.
  - **Pharmaceuticals (`7` reused + `0` new):** `pfe`, `jnj`, `mrk`, `lly`, `tmo`, `wst`, `mck` all match existing `medicin` companies.
  - **Food & Agriculture (`0` reused + `7` new):** `adm`, `bg`, `tsn`, `de`, `ntr`, `ctva`, `pep` added cleanly without ID collisions.
- Every operational company schema stores `company_id`, `structural_company_id` (nullable FK to `clean_companies.csv`), and `identity_match_status` (`matched_existing` vs `new_operational_entity`), guaranteeing zero duplicate records when bridging operational layers with structural topology in later phases.

---

## 3. Isolated Phase O1 Layout

To prevent touching Phases 1–6 modules or existing datasets/results:
- **Python Operational Package:** `backend/sccs_operational/` (`schemas.py`, `registry.py`, `ingestion.py`, `profiling.py`, `reporting.py`, `acquisition.py`, `paths.py`), sibling to `backend/sccs/`.
- **Operational Data Store:**
  - `data/operational/raw/` — Immutable original downloaded artifacts (GLEIF, SEC EDGAR, OpenFDA, NHTSA vPIC, UN Comtrade, plus acquisition logs).
  - `data/operational/processed/` — Schema-validated normalized CSV datasets with strict evidence provenance.
  - `data/operational/scenarios/` — Strictly segregated `scenario-only` / `scenario` datasets separated from observed records.
  - `data/operational/reports/` — Generated Phase O1 coverage and data quality deliverables (`source_coverage.json`, `data_quality.json`, `acquisition_summary.md`).

---

## 4. Public Source Accessibility Probe (Pre-Acquisition)

Live connectivity checks confirmed direct open public API access for:
- **GLEIF API (`api.gleif.org`):** `HTTP 200` (CC0 public legal entity identifiers, jurisdictions, headquarters addresses).
- **SEC EDGAR API (`data.sec.gov`):** `HTTP 200` (public US GAAP/20-F issuer submissions, SIC codes, XBRL financial/inventory facts).
- **OpenFDA (`api.fda.gov`):** `HTTP 200` (public FDA NDC pharmaceutical products, dosage forms, active ingredients, and food enforcement/product metadata).
- **UN Comtrade Public Preview (`comtradeapi.un.org`):** `HTTP 200` (public HS commodity import/export flows across electronics, automotive, pharmaceutical, and agri-food codes).
- **Open Supply Hub (`opensupplyhub.org/api/facilities/`):** `HTTP 401` (requires registered authentication token for API downloads; logged as `manual_acquisition_required` without bypassing access controls).
