"""High-performance, read-only operational intelligence service layer wrapping `sccs_operational`."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from app.core.dependencies import EngineRegistry
from app.core.exceptions import (
    InvalidSimulationRequestError,
    ResourceDataUnavailableError,
    ResourceNotFoundError,
)
from sccs_operational.compatibility import assess_alternative_suppliers
from sccs_operational.profiling import OperationalProfileBundle, profile_operational_datasets
from sccs_operational.scenario_validation import (
    ScenarioConsistencyError,
    ScenarioConsistencyReport,
    validate_scenario_consistency,
)
from sccs_operational.schemas import CompanyRecord, ComponentRecord, IndustryType
from sccs_operational.simulator import (
    OperationalSimulationRequest,
    run_operational_simulation,
)

_OPERATIONAL_SNAPSHOT_KEY = "operational_service_snapshot_o4"

_PROCESSED_FILENAMES = (
    "source_registry.csv",
    "companies_master.csv",
    "facilities.csv",
    "products.csv",
    "components.csv",
    "product_bom_items.csv",
    "supplier_capabilities.csv",
    "supply_relationships.csv",
    "inventory.csv",
    "buyer_requirements.csv",
)
_SCENARIO_FILENAMES = (
    "scenario_supply_relationships.csv",
    "scenario_supplier_capabilities.csv",
    "scenario_inventory.csv",
    "scenario_buyer_requirements.csv",
)
_SUPPORTED_INDUSTRIES: Tuple[IndustryType, ...] = (
    "electronics",
    "automotive",
    "pharmaceuticals",
    "food_agriculture",
)


@dataclass(frozen=True)
class OperationalServiceSnapshot:
    """Immutable pre-indexed snapshot rebuilt only when backing operational CSVs change."""

    bundle: OperationalProfileBundle
    consistency: ScenarioConsistencyReport
    consistency_dict: Dict[str, Any]
    overview_dict: Dict[str, Any]
    company_items: Tuple[Dict[str, Any], ...]
    products_dicts: Tuple[Dict[str, Any], ...]
    components_dicts: Tuple[Dict[str, Any], ...]
    bom_dicts: Tuple[Dict[str, Any], ...]
    pathways_dicts: Tuple[Dict[str, Any], ...]
    company_map: Dict[str, CompanyRecord]
    component_map: Dict[str, ComponentRecord]


def _operational_root_for_registry(registry: EngineRegistry) -> Path:
    return registry.settings.resolved_data_dir / "operational"


def _watched_operational_files(op_root: Path) -> Tuple[Path, ...]:
    proc = op_root / "processed"
    scen = op_root / "scenarios"
    return tuple([proc / name for name in _PROCESSED_FILENAMES] + [scen / name for name in _SCENARIO_FILENAMES])


def _build_snapshot(project_root: Path) -> OperationalServiceSnapshot:
    bundle = profile_operational_datasets(base_dir=project_root)
    consistency = validate_scenario_consistency(
        companies=bundle.companies,
        products=bundle.products,
        components=bundle.components,
        bom_items=bundle.bom_items,
        real_relationships=bundle.relationships,
        scenario_relationships=bundle.scenario_relationships,
        scenario_capabilities=bundle.scenario_capabilities,
        scenario_inventories=bundle.scenario_inventories,
        scenario_requirements=bundle.scenario_requirements,
        strict=False,
    )
    consistency_dict = consistency.to_dict()
    for p in consistency_dict["pathways"]:
        p["provenance_label"] = "SCENARIO_ONLY"

    # Pre-index facilities & relationships per company in O(F + R)
    fac_counts: Dict[str, Dict[str, int]] = {}
    for f in bundle.facilities:
        bucket = fac_counts.setdefault(f.company_id, {"mfg": 0, "hq": 0, "dist": 0})
        if f.is_manufacturing_capable:
            bucket["mfg"] += 1
        elif f.facility_role == "headquarters_legal":
            bucket["hq"] += 1
        elif f.facility_role == "distribution_warehouse":
            bucket["dist"] += 1

    rel_out_counts: Dict[str, Dict[str, int]] = {}
    for r in bundle.relationships:
        bucket = rel_out_counts.setdefault(r.supplier_id, {"verified_or_disclosed": 0, "candidate": 0})
        if r.evidence_status in {"verified", "disclosed"}:
            bucket["verified_or_disclosed"] += 1
        elif r.evidence_status == "candidate":
            bucket["candidate"] += 1

    scen_rel_out: Dict[str, int] = Counter(r.supplier_id for r in bundle.scenario_relationships)

    company_items = tuple(
        {
            "company_id": co.company_id,
            "official_name": co.official_name,
            "industry": co.industry,
            "business_role": co.business_role,
            "country": co.country,
            "structural_company_id": co.structural_company_id,
            "identity_match_status": co.identity_match_status,
            "lei": co.lei,
            "cik": co.cik,
            "manufacturing_facility_count": fac_counts.get(co.company_id, {}).get("mfg", 0),
            "headquarters_facility_count": fac_counts.get(co.company_id, {}).get("hq", 0),
            "distribution_facility_count": fac_counts.get(co.company_id, {}).get("dist", 0),
            "verified_or_disclosed_outgoing_relationships": rel_out_counts.get(co.company_id, {}).get("verified_or_disclosed", 0),
            "disclosed_outgoing_relationships": rel_out_counts.get(co.company_id, {}).get("verified_or_disclosed", 0),
            "candidate_outgoing_relationships": rel_out_counts.get(co.company_id, {}).get("candidate", 0),
            "scenario_only_outgoing_relationships": int(scen_rel_out.get(co.company_id, 0)),
        }
        for co in bundle.companies
    )

    products_dicts = tuple(p.model_dump() for p in bundle.products)
    components_dicts = tuple(c.model_dump() for c in bundle.components)
    bom_dicts = tuple(
        {
            **b.model_dump(),
            "is_procurement_contract": b.bom_type == "manufacturing_procurement_bom",
        }
        for b in bundle.bom_items
    )
    pathways_dicts = tuple(consistency_dict["pathways"])

    # Aggregate coverage summaries safely (handles empty tables cleanly)
    prod_ind_counts = Counter(p.industry for p in bundle.products)
    prod_status_counts = Counter(p.evidence_status for p in bundle.products)
    comp_ind_counts = Counter(c.industry for c in bundle.components)
    comp_status_counts = Counter(c.evidence_status for c in bundle.components)
    bom_type_counts = Counter(b.bom_type for b in bundle.bom_items)
    rel_status_counts = Counter(r.evidence_status for r in bundle.relationships)

    hq_count = sum(1 for f in bundle.facilities if f.facility_role == "headquarters_legal")
    mfg_count = sum(1 for f in bundle.facilities if f.is_manufacturing_capable)
    dist_count = sum(1 for f in bundle.facilities if f.facility_role == "distribution_warehouse")
    unk_fac_cap = sum(1 for f in bundle.facilities if f.capacity_status == "unknown")

    fin_inv_count = sum(1 for i in bundle.inventories if i.inventory_class == "financial_balance_sheet")
    real_phys_inv_count = sum(1 for i in bundle.inventories if i.usable_for_physical_stock)
    unk_inv_count = sum(1 for i in bundle.inventories if i.inventory_class == "unknown")

    known_real_caps = sum(
        1
        for c in bundle.capabilities
        if c.measurement_status in {"verified", "disclosed"} and c.annual_capacity_value is not None
    )
    known_real_reqs = sum(
        1 for r in bundle.buyer_requirements if r.measurement_status in {"verified", "disclosed"}
    )

    warnings: List[str] = list(consistency.warnings)
    if real_phys_inv_count == 0:
        warnings.append(
            f"No real physical unit inventories recorded ({fin_inv_count} financial USD balance-sheet disclosures excluded from physical stock)."
        )
    if known_real_caps == 0:
        warnings.append(
            f"All {len(bundle.capabilities)} disclosed real supplier capability records have unknown quantitative capacity."
        )
    if known_real_reqs == 0:
        warnings.append(
            "Zero disclosed real buyer component unit demand schedules exist; quantitative shortages require scenario_stress_test mode."
        )

    cov = bundle.coverage_summary
    overview_dict: Dict[str, Any] = {
        "phase": "O4",
        "supported_industries": list(_SUPPORTED_INDUSTRIES),
        "pilot_company_count": cov["actual_companies_total"],
        "target_pilot_company_count": cov["target_pilot_companies_total"],
        "company_counts_by_industry": cov["company_counts_by_industry"],
        "product_coverage": {
            "total_products": len(bundle.products),
            "by_industry": {ind: int(prod_ind_counts.get(ind, 0)) for ind in _SUPPORTED_INDUSTRIES},
            "verified_count": int(prod_status_counts.get("verified", 0)),
            "disclosed_count": int(prod_status_counts.get("disclosed", 0)),
        },
        "component_coverage": {
            "total_components": len(bundle.components),
            "by_industry": {ind: int(comp_ind_counts.get(ind, 0)) for ind in _SUPPORTED_INDUSTRIES},
            "verified_count": int(comp_status_counts.get("verified", 0)),
            "disclosed_count": int(comp_status_counts.get("disclosed", 0)),
            "bom_items_total": len(bundle.bom_items),
            "formulation_composition_boms": int(bom_type_counts.get("formulation_composition", 0)),
            "manufacturing_procurement_boms": int(bom_type_counts.get("manufacturing_procurement_bom", 0)),
        },
        "facility_coverage": {
            "total_facilities": len(bundle.facilities),
            "headquarters_legal_facilities": hq_count,
            "manufacturing_or_processing_facilities": mfg_count,
            "distribution_facilities": dist_count,
            "facilities_with_unknown_capacity": unk_fac_cap,
        },
        "relationship_evidence_counts": {
            "evidence_backed_total": cov["relationship_breakdown"]["evidence_backed_total"],
            "verified_count": int(rel_status_counts.get("verified", 0)),
            "disclosed_count": int(rel_status_counts.get("disclosed", 0)),
            "candidate_count": int(rel_status_counts.get("candidate", 0)),
            "scenario_only_count": len(bundle.scenario_relationships),
        },
        "physical_inventory_availability": {
            "availability_status": "available" if real_phys_inv_count > 0 else "unavailable_in_real_data",
            "real_usable_record_count": real_phys_inv_count,
            "real_non_physical_or_unknown_count": fin_inv_count + unk_inv_count,
            "scenario_only_record_count": len(bundle.scenario_inventories),
            "note": "Corporate SEC XBRL USD inventory balances are strictly excluded from physical unit calculations.",
        },
        "supplier_capacity_availability": {
            "availability_status": "available" if known_real_caps > 0 else "unavailable_in_real_data",
            "real_usable_record_count": known_real_caps,
            "real_non_physical_or_unknown_count": max(0, len(bundle.capabilities) - known_real_caps),
            "scenario_only_record_count": len(bundle.scenario_capabilities),
            "note": "Unknown supplier capacities are treated as 0 allocatable units, never unlimited.",
        },
        "buyer_demand_availability": {
            "availability_status": "available" if known_real_reqs > 0 else "unavailable_in_real_data",
            "real_usable_record_count": known_real_reqs,
            "real_non_physical_or_unknown_count": max(0, len(bundle.buyer_requirements) - known_real_reqs),
            "scenario_only_record_count": len(bundle.scenario_requirements),
            "note": "No public per-component unit buyer demand schedules exist; only scenario-labelled stress inputs provide demand.",
        },
        "scenario_consistency": {
            "validation_status": consistency.validation_status,
            "is_valid": consistency.is_valid,
            "valid_pathway_count": len(consistency.pathways),
            "invalid_pathway_count": consistency.invalid_pathway_count,
            "pathway_count": len(consistency.pathways),
            "error_count": len(consistency.errors),
            "warning_count": len(consistency.warnings),
        },
        "data_quality": {
            "overall_status": bundle.quality_summary["overall_status"],
            "total_validation_errors": bundle.quality_summary["total_validation_errors"],
            "total_duplicate_ids": bundle.quality_summary["total_duplicate_ids"],
            "total_scenario_contamination_errors": bundle.quality_summary["total_scenario_contamination_errors"],
            "warnings": warnings,
        },
        "data_corrections": {
            "total_facilities": len(bundle.facilities),
            "headquarters_legal_facilities": hq_count,
            "manufacturing_or_processing_facilities": mfg_count,
            "distribution_facilities": dist_count,
            "financial_balance_sheet_inventories": fin_inv_count,
            "usable_physical_inventories_real": real_phys_inv_count,
            "formulation_composition_boms": int(bom_type_counts.get("formulation_composition", 0)),
            "manufacturing_procurement_boms": int(bom_type_counts.get("manufacturing_procurement_bom", 0)),
            "disclosed_relationships": int(rel_status_counts.get("disclosed", 0)),
            "candidate_relationships": int(rel_status_counts.get("candidate", 0)),
        },
    }

    return OperationalServiceSnapshot(
        bundle=bundle,
        consistency=consistency,
        consistency_dict=consistency_dict,
        overview_dict=overview_dict,
        company_items=company_items,
        products_dicts=products_dicts,
        components_dicts=components_dicts,
        bom_dicts=bom_dicts,
        pathways_dicts=pathways_dicts,
        company_map={c.company_id: c for c in bundle.companies},
        component_map={c.component_id: c for c in bundle.components},
    )


def get_operational_snapshot(
    registry: EngineRegistry,
    refresh: bool = False,
) -> OperationalServiceSnapshot:
    """Return cached read-only operational snapshot keyed on backing CSV file signatures."""
    op_root = _operational_root_for_registry(registry)
    if not (op_root / "processed" / "companies_master.csv").is_file():
        raise ResourceDataUnavailableError("Operational datasets under operational store are unavailable.")

    if refresh:
        registry.invalidate_artifact(_OPERATIONAL_SNAPSHOT_KEY)

    project_root = registry.settings.resolved_data_dir.parent
    watched = _watched_operational_files(op_root)
    return registry.get_or_load_cached(
        cache_key=_OPERATIONAL_SNAPSHOT_KEY,
        watched_files=watched,
        loader=lambda: _build_snapshot(project_root),
    )


def get_operational_overview(
    registry: EngineRegistry,
    refresh: bool = False,
) -> Dict[str, Any]:
    """Return cached Phase O4 operational coverage, availability, and scenario status."""
    return get_operational_snapshot(registry, refresh=refresh).overview_dict


def list_operational_companies(
    registry: EngineRegistry,
    industry: Optional[IndustryType] = None,
    company_id: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> Dict[str, Any]:
    """List operational pilot companies with industry/ID/search filtering and limit/offset pagination."""
    snapshot = get_operational_snapshot(registry)
    cid_filter = company_id.strip().lower() if company_id and company_id.strip() else None
    query = search.strip().lower() if search and search.strip() else None

    filtered = []
    for item in snapshot.company_items:
        if industry is not None and item["industry"] != industry:
            continue
        if cid_filter is not None and item["company_id"] != cid_filter:
            continue
        if query and query not in item["company_id"] and query not in item["official_name"].lower():
            continue
        filtered.append(item)

    total_count = len(filtered)
    sliced = filtered[offset : offset + limit]
    return {
        "total_count": total_count,
        "total_companies": total_count,
        "limit": limit,
        "offset": offset,
        "returned_count": len(sliced),
        "items": sliced,
    }


def get_operational_catalog(
    registry: EngineRegistry,
    industry: Optional[IndustryType] = None,
    product_id: Optional[str] = None,
    component_id: Optional[str] = None,
    include_scenario: bool = True,
) -> Dict[str, Any]:
    """Return products, components, BOM type distinction, and separated scenario pathways."""
    snapshot = get_operational_snapshot(registry)
    prod_filter = product_id.strip().lower() if product_id and product_id.strip() else None
    comp_filter = component_id.strip().lower() if component_id and component_id.strip() else None

    boms = [
        b
        for b in snapshot.bom_dicts
        if (prod_filter is None or b["product_id"] == prod_filter)
        and (comp_filter is None or b["component_id"] == comp_filter)
    ]

    if industry is not None:
        ind_prod_ids = {p["product_id"] for p in snapshot.products_dicts if p["industry"] == industry}
        ind_comp_ids = {c["component_id"] for c in snapshot.components_dicts if c["industry"] == industry}
        boms = [b for b in boms if b["product_id"] in ind_prod_ids or b["component_id"] in ind_comp_ids]

    products = [
        p
        for p in snapshot.products_dicts
        if (industry is None or p["industry"] == industry)
        and (prod_filter is None or p["product_id"] == prod_filter)
        and (comp_filter is None or any(b["product_id"] == p["product_id"] for b in boms))
    ]
    components = [
        c
        for c in snapshot.components_dicts
        if (industry is None or c["industry"] == industry)
        and (comp_filter is None or c["component_id"] == comp_filter)
        and (prod_filter is None or any(b["component_id"] == c["component_id"] for b in boms))
    ]
    pathways = (
        [
            p
            for p in snapshot.pathways_dicts
            if (industry is None or p["industry"] == industry)
            and (comp_filter is None or p["component_id"] == comp_filter)
        ]
        if include_scenario
        else []
    )

    formulation_count = sum(1 for b in boms if b["bom_type"] == "formulation_composition")
    procurement_count = sum(1 for b in boms if b["bom_type"] == "manufacturing_procurement_bom")

    return {
        "industry_filter": industry,
        "product_filter": prod_filter,
        "component_filter": comp_filter,
        "include_scenario": include_scenario,
        "product_count": len(products),
        "component_count": len(components),
        "bom_mapping_count": len(boms),
        "formulation_composition_count": formulation_count,
        "manufacturing_procurement_bom_count": procurement_count,
        "scenario_pathway_count": len(pathways),
        "products": products,
        "components": components,
        "product_component_links": boms,
        "scenario_pathways": pathways,
    }


def validate_operational_scenarios(
    registry: EngineRegistry,
    refresh: bool = False,
) -> Dict[str, Any]:
    """Return cached or freshly reloaded scenario validation breakdown without altering source CSVs."""
    return get_operational_snapshot(registry, refresh=refresh).consistency_dict


def evaluate_compatibility(
    registry: EngineRegistry,
    buyer_company_id: str,
    component_id: str,
    disrupted_supplier_id: Optional[str] = None,
    required_spec_keywords: Tuple[str, ...] = (),
    include_scenario: bool = False,
) -> Dict[str, Any]:
    """Evaluate alternative supplier compatibility (read-only; allocates 0 capacity)."""
    snapshot = get_operational_snapshot(registry)
    bundle = snapshot.bundle

    buyer_key = buyer_company_id.strip().lower()
    comp_key = component_id.strip().lower()
    buyer_co = snapshot.company_map.get(buyer_key)
    if buyer_co is None:
        raise ResourceNotFoundError(f"Operational company '{buyer_company_id}' was not found.")

    comp_rec = snapshot.component_map.get(comp_key)
    if comp_rec is None:
        raise ResourceNotFoundError(f"Unknown component_id '{component_id}'.")

    disrupted_key: Optional[str] = None
    if disrupted_supplier_id:
        disrupted_key = disrupted_supplier_id.strip().lower()
        disrupted_co = snapshot.company_map.get(disrupted_key)
        if disrupted_co is None:
            raise ResourceNotFoundError(f"Operational disrupted supplier '{disrupted_supplier_id}' was not found.")
        if disrupted_key == buyer_key:
            raise InvalidSimulationRequestError(
                "disrupted_supplier_id cannot be the same as buyer_company_id."
            )
        if disrupted_co.industry != comp_rec.industry:
            explicit_link = any(
                r.supplier_id == disrupted_key and r.component_id == comp_key
                for r in bundle.relationships
            ) or any(
                c.company_id == disrupted_key and c.component_id == comp_key
                for c in bundle.capabilities
            )
            if not explicit_link:
                raise InvalidSimulationRequestError(
                    f"Disrupted supplier '{disrupted_key}' ({disrupted_co.industry}) is incompatible "
                    f"with component '{comp_key}' ({comp_rec.industry})."
                )

    active_caps = list(bundle.capabilities) + (list(bundle.scenario_capabilities) if include_scenario else [])
    active_rels = list(bundle.relationships) + (list(bundle.scenario_relationships) if include_scenario else [])
    active_invs = list(bundle.inventories) + (list(bundle.scenario_inventories) if include_scenario else [])

    assessments = assess_alternative_suppliers(
        buyer_company_id=buyer_key,
        component_id=comp_key,
        companies=bundle.companies,
        facilities=bundle.facilities,
        products=bundle.products,
        components=bundle.components,
        bom_items=bundle.bom_items,
        capabilities=active_caps,
        relationships=active_rels,
        inventories=active_invs,
        disrupted_supplier_id=disrupted_key,
        required_spec_keywords=required_spec_keywords,
        include_scenario=include_scenario,
    )

    cand_dicts: List[Dict[str, Any]] = []
    status_counts = Counter()
    for a in assessments:
        status_counts[a.eligibility] += 1
        d = a.to_dict()
        d["evidence_provenance"] = {
            "has_manufacturing_facility": a.has_manufacturing_facility,
            "headquarters_only": a.headquarters_only,
            "capability_evidence_status": a.manufacturer_capability_status,
            "qualification_status": a.qualification_status,
            "capacity_availability": a.capacity_availability,
            "capacity_unit": a.capacity_unit,
            "physical_inventory_status": a.physical_inventory_status,
        }
        cand_dicts.append(d)

    return {
        "buyer_company_id": buyer_key,
        "buyer_industry": buyer_co.industry,
        "component_id": comp_key,
        "component_industry": comp_rec.industry,
        "disrupted_supplier_id": disrupted_key,
        "include_scenario": include_scenario,
        "allocation_performed": False,
        "capacity_allocated": 0.0,
        "total_candidates": len(cand_dicts),
        "status_counts": {
            "eligible": int(status_counts.get("eligible", 0)),
            "conditionally_eligible": int(status_counts.get("conditionally_eligible", 0)),
            "ineligible": int(status_counts.get("ineligible", 0)),
            "unknown": int(status_counts.get("unknown", 0)),
        },
        "candidates": cand_dicts,
    }


def execute_operational_simulation(
    registry: EngineRegistry,
    req: OperationalSimulationRequest,
) -> Dict[str, Any]:
    """Execute Phase O3 product-aware disruption simulation using cached validated snapshot."""
    snapshot = get_operational_snapshot(registry)
    try:
        return run_operational_simulation(
            snapshot.bundle,
            req,
            precomputed_consistency=snapshot.consistency,
        )
    except KeyError as exc:
        raise ResourceNotFoundError(str(exc).strip("'\"")) from exc
    except (ScenarioConsistencyError, ValueError) as exc:
        raise InvalidSimulationRequestError(str(exc)) from exc
