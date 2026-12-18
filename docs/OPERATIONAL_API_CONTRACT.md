# SCCS Operational Intelligence API Contract (Phase O4)

This document specifies the implemented REST API under `/api/v1/operational` for the Supply Chain Cascade Simulator (SCCS) Operational Intelligence Engine (`backend/app/api/v1/endpoints/operational.py`).

All operational endpoints share the standard SCCS response envelope:

```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": {},
  "meta": {}
}
```

Interactive OpenAPI/Swagger documentation is served at `/docs` and `/openapi.json`.

---

## Provenance, Status Enums & Scientific Guardrails

### `evidence_status`
- `verified`: Confirmed directly from an authoritative public regulatory or identity registry (e.g., GLEIF LEI, openFDA NDC, NHTSA vPIC).
- `disclosed`: Directly extracted from an official SEC EDGAR Form 10-K / 20-F / 10-Q disclosure with source URL, excerpt, and filing date.
- `candidate`: Inherited from the baseline SCCS unweighted topological dataset (`clean_relations.csv`); never silently promoted to `disclosed` or `verified`.
- `scenario-only`: Synthetic stress-test assumption stored under `data/operational/scenarios/`; never counts toward real-world evidence totals.

### `measurement_status`
- `verified`: Authoritative physical/registry measurement (e.g., openFDA dosage strength).
- `disclosed`: Disclosed numeric value in SEC filings (note: SEC balance-sheet inventory in `USD` is strictly classified as `financial_balance_sheet` and blocked from physical unit stock math).
- `scenario`: Explicit hypothetical capacity, stock buffer, lead time, or demand input for `scenario_stress_test` mode only.
- `unknown`: Measurement absent in public disclosures; treated as `0` allocatable supply (never unlimited capacity).

### `CompatibilityStatus` (`eligibility`)
- `eligible`: Component/category compatible + required technical specs satisfied + verified manufacturing facility + buyer qualification (`qualified_disclosed`) + known/scenario capacity available.
- `conditionally_eligible`: Component/category compatible + required specs satisfied + verified manufacturing facility, but lacks direct buyer qualification (`unqualified` or `candidate_unverified`) and/or known capacity. Allocates `0` units by default (`allow_conditional_alternatives=false`).
- `ineligible`: Category mismatch, missing required technical specification, or non-manufacturing headquarters (`headquarters_legal`).
- `unknown`: Producer evidence exists without facility records (`0` facilities recorded); cannot verify manufacturing readiness.

### `evidence_only` vs. `scenario_stress_test` Simulation Modes
- **`evidence_only`**: Consumes `verified`, `disclosed`, and (optionally) `candidate` records only. Excludes all `scenario-only` records, excludes `USD` balance-sheet inventory, excludes `headquarters_legal` sites as producers, refuses to allocate unknown capacities, and leaves physical demand and residual shortages as `null` (`unknown_insufficient_operational_data`).
- **`scenario_stress_test`**: Enforces pre-run component, unit, and period consistency, then applies explicit scenario buffers (`scenario_physical_stock`), buyer demands, and alternative supplier capacities within pooled capacity limits. All scenario quantities are isolated under `totals_scenario_stress_test` with provenance labels (`SCENARIO_STRESS_TEST_HYPOTHETICAL_ASSUMPTIONS`) and never modify `totals_actual_evidence`.

---

## Endpoints

### 1. `GET /api/v1/operational/overview`

Returns dataset coverage across the 4 industries and 30 pilot companies, real vs. scenario availability statuses, data quality summary, and scenario consistency status.

**Query Parameters**
- `refresh` (`boolean`, default `false`): Force cache reload from CSV files on disk.

**Example Response (`200 OK`, truncated summary)**
```json
{
  "success": true,
  "message": "Operational overview retrieved successfully",
  "data": {
    "phase": "O4",
    "supported_industries": ["electronics", "automotive", "pharmaceuticals", "food_agriculture"],
    "pilot_company_count": 30,
    "target_pilot_company_count": 30,
    "facility_coverage": {
      "total_facilities": 52,
      "headquarters_legal_facilities": 30,
      "manufacturing_or_processing_facilities": 21,
      "distribution_facilities": 1,
      "facilities_with_unknown_capacity": 52
    },
    "relationship_evidence_counts": {
      "evidence_backed_total": 25,
      "verified_count": 0,
      "disclosed_count": 7,
      "candidate_count": 18,
      "scenario_only_count": 1
    },
    "physical_inventory_availability": {
      "availability_status": "unavailable_in_real_data",
      "real_usable_record_count": 0,
      "real_non_physical_or_unknown_count": 30,
      "scenario_only_record_count": 6,
      "note": "Corporate SEC XBRL USD inventory balances are strictly excluded from physical unit calculations."
    },
    "scenario_consistency": {
      "validation_status": "valid",
      "is_valid": true,
      "valid_pathway_count": 5,
      "invalid_pathway_count": 0,
      "pathway_count": 5,
      "error_count": 0,
      "warning_count": 1
    }
  },
  "meta": {}
}
```

---

### 2. `GET /api/v1/operational/companies`

Returns paginated pilot companies with separate manufacturing vs. headquarters facility counts and relationship evidence breakdown. Never classifies headquarters as manufacturing plants.

**Query Parameters**
- `industry` (`electronics` | `automotive` | `pharmaceuticals` | `food_agriculture`, optional)
- `company_id` (`string`, optional): Exact pilot company ID match (case-insensitive).
- `search` (`string`, optional): Substring filter across `company_id` and `official_name`.
- `limit` (`integer`, default `50`, `1 <= limit <= 250`)
- `offset` (`integer`, default `0`, `offset >= 0`)

**Example Request**
`GET /api/v1/operational/companies?industry=automotive&limit=2&offset=0`

**Example Response (`200 OK`)**
```json
{
  "success": true,
  "message": "Operational companies retrieved successfully",
  "data": {
    "total_count": 8,
    "total_companies": 8,
    "limit": 2,
    "offset": 0,
    "returned_count": 2,
    "items": [
      {
        "company_id": "tsla",
        "official_name": "Tesla, Inc.",
        "industry": "automotive",
        "business_role": "Battery Electric Vehicle & Energy Systems OEM",
        "country": "USA",
        "structural_company_id": "tsla",
        "identity_match_status": "matched_existing",
        "lei": "54930043XZGB27CTOV49",
        "cik": "0001318605",
        "manufacturing_facility_count": 4,
        "headquarters_facility_count": 1,
        "distribution_facility_count": 0,
        "verified_or_disclosed_outgoing_relationships": 0,
        "disclosed_outgoing_relationships": 0,
        "candidate_outgoing_relationships": 0,
        "scenario_only_outgoing_relationships": 0
      }
    ]
  },
  "meta": {}
}
```

---

### 3. `GET /api/v1/operational/catalog`

Returns products, components, product-to-component links (`product_component_links`) with explicit `bom_type` separation (`formulation_composition` vs. `manufacturing_procurement_bom`), and segregated `scenario_pathways`. Never treats pharmaceutical OpenFDA drug compositions as procurement contracts (`is_procurement_contract: false`).

**Query Parameters**
- `industry` (`IndustryType`, optional)
- `product_id` (`string`, optional)
- `component_id` (`string`, optional)
- `include_scenario` (`boolean`, default `true`): Set `false` to hide all `scenario_pathways`.

---

### 4. `GET /api/v1/operational/scenarios/validate`

Validates component IDs, units, periods, and cross-table pathway coherence across scenario CSVs without mutating or repairing source files.

**Query Parameters**
- `refresh` (`boolean`, default `false`)

**Response Fields (`data`)**
- `validation_status`: `"valid"` | `"invalid"`
- `is_valid`: boolean
- `valid_pathway_count`, `invalid_pathway_count`, `pathway_count`: integers
- `error_count`, `warning_count`: integers
- `component_mismatch_count`, `unit_mismatch_count`, `period_mismatch_count`, `missing_record_count`: integers
- `component_mismatches`, `unit_mismatches`, `period_mismatches`, `missing_relationship_or_capability_records`, `errors`, `warnings`: string arrays
- `pathways`: array of validated `ScenarioPathwayItem` objects

---

### 5. `POST /api/v1/operational/compatibility`

Performs read-only alternative supplier compatibility assessment (`allocation_performed: false`, `capacity_allocated: 0.0`). Validates buyer, component, and optional disrupted supplier IDs (`404` if unknown, `400` if buyer equals disrupted supplier or supplier-component industry is incompatible).

**Request Body**
```json
{
  "buyer_company_id": "nvda",
  "component_id": "comp_semi_logic_wafer_euv",
  "disrupted_supplier_id": "tsm",
  "required_spec_keywords": ["EUV", "CoWoS"],
  "include_scenario": false
}
```

**Response Highlights (`200 OK`)**
- `status_counts`: `{ "eligible": 0, "conditionally_eligible": 0, "ineligible": 28, "unknown": 0 }`
- `allocation_performed`: `false`, `capacity_allocated`: `0.0`
- Each candidate in `candidates[]` includes `eligibility`, `technical_spec_compatible`, `has_manufacturing_facility`, `headquarters_only`, `capacity_availability`, `reasons[]`, and `evidence_provenance`.

---

### 6. `POST /api/v1/operational/simulate`

Executes product-aware operational disruption simulation along company-component-product pathways under `evidence_only` or `scenario_stress_test` mode.

**Request Body**
```json
{
  "industry": "automotive",
  "disrupted_supplier_id": "bwa",
  "component_id": "comp_auto_inverter",
  "mode": "scenario_stress_test",
  "period": "2026"
}
```

**Response Highlights (`200 OK`)**
- `totals_actual_evidence`: Counts only real `verified`/`disclosed`/`candidate` downstream links, `formulation_composition_references`, and `excluded_financial_balance_sheet_records`. Never includes `scenario-only` buyers.
- `totals_scenario_stress_test`: Present (`object`) only when `mode = "scenario_stress_test"`; `null` when `mode = "evidence_only"`. Enforces pooled capacity limits (`allocated <= available_capacity`), non-double-counting of buyer inventory, and exact demand balance (`demand = applied_inventory + allocated_alternatives + residual_unmet_demand`).

---

## Error Responses (`400`, `404`, `422`, `500`)

All error responses use the standard SCCS error envelope without leaking filesystem paths or stack traces:

- **`400 BAD REQUEST`** (`INVALID_SIMULATION_REQUEST`): Invalid period string, period mismatch, unit mismatch, incompatible supplier-component industry, or missing target identifier.
- **`404 NOT FOUND`** (`RESOURCE_NOT_FOUND`): Unknown `company_id`, `disrupted_supplier_id`, `disrupted_facility_id`, `component_id`, or `product_id`.
- **`422 UNPROCESSABLE CONTENT`** (`VALIDATION_ERROR`): Invalid enum (`industry`, `mode`), invalid pagination (`limit < 1` or `> 250`, `offset < 0`), blank required fields, or malformed JSON body.
- **`500 INTERNAL SERVER ERROR`** (`DATA_UNAVAILABLE` / `INTERNAL_SERVER_ERROR`): Missing operational store or sanitized unexpected error.

```json
{
  "success": false,
  "message": "Supplier 'bwa' (automotive) is incompatible with component 'comp_semi_logic_wafer_euv' (electronics).",
  "data": null,
  "meta": {
    "error_code": "INVALID_SIMULATION_REQUEST"
  }
}
```

---

## Frontend Integration Notes

1. **Strict TypeScript Mapping**: Render `totals_actual_evidence` and `totals_scenario_stress_test` in visually distinct badges/panels; never merge hypothetical scenario numbers into real evidence counters.
2. **Null Handling**: Always render `null` quantities (`demand.quantity`, `inventory.usable_physical_quantity`, `residual_unmet_demand`, `unmet_demand_pct`) as `"Unknown (Not Disclosed)"` — never coerce `null` to `0`.
3. **Pharmaceutical BOMs**: Check `bom_type === "formulation_composition"` and `is_procurement_contract === false` before rendering supplier-link affordances on `/catalog` or `/simulate`.
4. **Pagination**: Use `limit` & `offset` on `GET /api/v1/operational/companies` alongside `total_count` to paginate cleanly.
