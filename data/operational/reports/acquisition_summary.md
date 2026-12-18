# SCCS Operational Intelligence — Phase O1 Acquisition & Coverage Summary

## 1. Pilot Company Coverage (Target vs. Actual)

- **Target Pilot Companies:** `30`
- **Actual Acquired Companies:** `30`
- **Matched Existing Structural Entities (`clean_companies.csv`):** `15`
- **New Operational Entities:** `15`

| Industry | Target | Actual |
| --- | ---: | ---: |
| `electronics` | 8 | 8 |
| `automotive` | 8 | 8 |
| `pharmaceuticals` | 7 | 7 |
| `food_agriculture` | 7 | 7 |

## 2. Processed Operational Entities vs. Scenario-Only Records

| Entity Type | Processed Real Records | Segregated Scenario Records |
| --- | ---: | ---: |
| Facilities | 52 | 0 |
| Products | 46 | 0 |
| Components | 46 | 0 |
| Product BOM Items | 52 | 0 |
| Supplier Capabilities | 7 | 5 |
| Supply Relationships (Evidence-Backed vs Scenario) | 25 | 1 |
| Inventory | 30 | 6 |
| Buyer Requirements | 0 | 6 |

## 3. Data Quality & Unknown Measurement Accounting

- **Validation Status:** `passed` (`0` validation errors, `0` duplicate keys, `0` scenario-contamination errors)
- **Disclosed Inventory Records (`USD`, SEC XBRL):** `29`
- **Inventory Records Marked `unknown`:** `1`
- **Facilities with Unknown Capacity (`capacity_status = unknown`):** `52`
- **BOM Items with Unknown Per-Unit Mass (`measurement_status = unknown`):** `12`
- **Supplier Capabilities / Buyer Demands in Processed Store:** `7` / `0` (never fabricated when absent from public sources)

## 4. Source Registry, Licenses & Acquisition Access Status

| Source ID | Publisher | License | Access Status | Retrieval Date |
| --- | --- | --- | --- | --- |
| `src_gleif_api` | Global Legal Entity Identifier Foundation (GLEIF) | CC0 1.0 Universal (Public Domain Dedication) | `acquired` | 2026-12-17 |
| `src_sec_edgar` | U.S. Securities and Exchange Commission | Public Domain (U.S. Federal Government Work) | `acquired` | 2026-12-17 |
| `src_openfda_ndc` | U.S. Food and Drug Administration (FDA) | CC0 1.0 Universal (Public Domain) | `acquired` | 2026-12-17 |
| `src_nhtsa_vpic` | U.S. Department of Transportation — NHTSA | Public Domain (U.S. Federal Government Work) | `acquired` | 2026-12-17 |
| `src_un_comtrade_preview` | United Nations Statistics Division | UN Comtrade Open Public Preview (Max 500 records/call) | `acquired` | 2026-12-17 |
| `src_sectivia_relations` | Sectivia / SCCS Repository Baseline | Internal Research Dataset (Existing SCCS Baseline) | `acquired` | 2026-12-17 |
| `src_open_supply_hub` | Open Supply Hub | CC BY-SA 4.0 (Portal download / API token required) | `manual_acquisition_required` | 2026-12-17 |
| `src_phase_o1_scenario` | SCCS Phase O1 Research Harness | Internal Synthetic Scenario Only | `acquired` | 2026-12-17 |

### Authentication / Access Limitations Recorded
- **Open Supply Hub (`https://opensupplyhub.org/`):** Anonymous API queries to `/api/facilities/` returned `HTTP 401` (API token / account authentication required). Logged accurately as `manual_acquisition_required`; official portal URL preserved for manual download.
