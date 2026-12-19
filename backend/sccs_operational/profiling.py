"""
Operational dataset quality profiling and cross-table integrity validation for Phase O1.
"""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from pydantic import BaseModel

from sccs_operational.ingestion import (
    TableIngestionReport,
    _clean_cell,
    ingest_operational_table,
    load_tabular_dataframe,
)
from sccs_operational.paths import get_operational_subdir
from sccs_operational.registry import SourceRegistry
from sccs_operational.schemas import (
    BuyerRequirementRecord,
    CompanyRecord,
    ComponentRecord,
    FacilityRecord,
    InventoryRecord,
    ProductBomItemRecord,
    ProductRecord,
    SupplierCapabilityRecord,
    SupplyRelationshipRecord,
)


@dataclass
class OperationalProfileBundle:
    """Aggregated validated models, quality reports, and coverage metrics across Phase O1."""

    registry: SourceRegistry
    companies: List[CompanyRecord]
    facilities: List[FacilityRecord]
    products: List[ProductRecord]
    components: List[ComponentRecord]
    bom_items: List[ProductBomItemRecord]
    capabilities: List[SupplierCapabilityRecord]
    relationships: List[SupplyRelationshipRecord]
    inventories: List[InventoryRecord]
    buyer_requirements: List[BuyerRequirementRecord]
    scenario_relationships: List[SupplyRelationshipRecord]
    scenario_capabilities: List[SupplierCapabilityRecord]
    scenario_inventories: List[InventoryRecord]
    scenario_requirements: List[BuyerRequirementRecord]
    table_reports: List[TableIngestionReport]
    coverage_summary: Dict[str, Any]
    quality_summary: Dict[str, Any]


def _ingest_if_present(
    table_name: str,
    path: Path,
    model_cls: type[BaseModel],
    primary_key: str,
    required_columns: List[str],
    company_ref_fields: Tuple[str, ...],
    known_company_ids: set[str],
    registry: SourceRegistry,
    is_scenario_dataset: bool,
) -> Tuple[List[Any], Optional[TableIngestionReport]]:
    if not path.exists():
        return [], None
    _, models, report = ingest_operational_table(
        table_name=table_name,
        file_path=path,
        model_cls=model_cls,
        primary_key=primary_key,
        required_columns=required_columns,
        company_ref_fields=company_ref_fields,
        known_company_ids=known_company_ids,
        source_registry=registry,
        is_scenario_dataset=is_scenario_dataset,
    )
    return models, report


def profile_operational_datasets(base_dir: Optional[Path] = None) -> OperationalProfileBundle:
    """
    Validate all `data/operational/processed/` and `data/operational/scenarios/` tables
    and compute coverage and data quality metrics.
    """
    proc_dir = get_operational_subdir("processed", base_dir=base_dir)
    scen_dir = get_operational_subdir("scenarios", base_dir=base_dir)

    reg_path = proc_dir / "source_registry.csv"
    reg_df = load_tabular_dataframe(reg_path)
    reg_rows = [
        {str(col): _clean_cell(val) for col, val in row.items()}
        for row in reg_df.to_dict(orient="records")
    ]
    reg_result = SourceRegistry.from_raw_records(reg_rows)
    registry = SourceRegistry(reg_result.valid_entries.values())

    reports: List[TableIngestionReport] = []

    comp_path = proc_dir / "companies_master.csv"
    _, comp_models, comp_report = ingest_operational_table(
        table_name="companies_master",
        file_path=comp_path,
        model_cls=CompanyRecord,
        primary_key="company_id",
        required_columns=[
            "company_id",
            "official_name",
            "industry",
            "business_role",
            "country",
            "website",
            "identity_verification_status",
            "identity_match_status",
            "public_evidence_summary",
            "source_id",
            "retrieval_date",
            "evidence_status",
        ],
        source_registry=registry,
        is_scenario_dataset=False,
    )
    companies: List[CompanyRecord] = list(comp_models)  # type: ignore[arg-type]
    reports.append(comp_report)
    known_company_ids = {c.company_id for c in companies}

    specs = [
        (
            "facilities",
            proc_dir / "facilities.csv",
            FacilityRecord,
            "facility_id",
            ["facility_id", "company_id", "facility_name", "facility_type", "country", "source_id", "retrieval_date", "evidence_status"],
            ("company_id",),
            False,
        ),
        (
            "products",
            proc_dir / "products.csv",
            ProductRecord,
            "product_id",
            ["product_id", "company_id", "product_name", "industry", "unit_of_measure", "source_id", "retrieval_date", "evidence_status"],
            ("company_id",),
            False,
        ),
        (
            "components",
            proc_dir / "components.csv",
            ComponentRecord,
            "component_id",
            ["component_id", "component_name", "component_category", "industry", "unit_of_measure", "source_id", "retrieval_date", "evidence_status"],
            (),
            False,
        ),
        (
            "product_bom_items",
            proc_dir / "product_bom_items.csv",
            ProductBomItemRecord,
            "bom_item_id",
            ["bom_item_id", "product_id", "component_id", "company_id", "measurement_status", "source_id", "retrieval_date", "evidence_status"],
            ("company_id",),
            False,
        ),
        (
            "supplier_capabilities",
            proc_dir / "supplier_capabilities.csv",
            SupplierCapabilityRecord,
            "capability_id",
            ["capability_id", "company_id", "capability_type", "measurement_status", "source_id", "retrieval_date", "evidence_status"],
            ("company_id",),
            False,
        ),
        (
            "supply_relationships",
            proc_dir / "supply_relationships.csv",
            SupplyRelationshipRecord,
            "relationship_id",
            ["relationship_id", "supplier_id", "customer_id", "evidence_status", "relationship_scope", "source_id", "retrieval_date"],
            ("supplier_id", "customer_id"),
            False,
        ),
        (
            "inventory",
            proc_dir / "inventory.csv",
            InventoryRecord,
            "inventory_id",
            ["inventory_id", "company_id", "item_type", "period", "measurement_status", "source_id", "retrieval_date"],
            ("company_id",),
            False,
        ),
        (
            "buyer_requirements",
            proc_dir / "buyer_requirements.csv",
            BuyerRequirementRecord,
            "requirement_id",
            ["requirement_id", "buyer_company_id", "period", "measurement_status", "source_id", "retrieval_date"],
            ("buyer_company_id",),
            False,
        ),
        (
            "scenario_supply_relationships",
            scen_dir / "scenario_supply_relationships.csv",
            SupplyRelationshipRecord,
            "relationship_id",
            ["relationship_id", "supplier_id", "customer_id", "evidence_status", "relationship_scope", "source_id", "retrieval_date"],
            ("supplier_id", "customer_id"),
            True,
        ),
        (
            "scenario_supplier_capabilities",
            scen_dir / "scenario_supplier_capabilities.csv",
            SupplierCapabilityRecord,
            "capability_id",
            ["capability_id", "company_id", "capability_type", "measurement_status", "source_id", "retrieval_date", "evidence_status"],
            ("company_id",),
            True,
        ),
        (
            "scenario_inventory",
            scen_dir / "scenario_inventory.csv",
            InventoryRecord,
            "inventory_id",
            ["inventory_id", "company_id", "item_type", "period", "measurement_status", "source_id", "retrieval_date"],
            ("company_id",),
            True,
        ),
        (
            "scenario_buyer_requirements",
            scen_dir / "scenario_buyer_requirements.csv",
            BuyerRequirementRecord,
            "requirement_id",
            ["requirement_id", "buyer_company_id", "period", "measurement_status", "source_id", "retrieval_date"],
            ("buyer_company_id",),
            True,
        ),
    ]

    loaded: Dict[str, List[Any]] = {}
    for name, path, cls_model, pk, req_cols, comp_refs, is_scen in specs:
        items, rep = _ingest_if_present(
            name,
            path,
            cls_model,
            pk,
            req_cols,
            comp_refs,
            known_company_ids,
            registry,
            is_scen,
        )
        loaded[name] = items
        if rep is not None:
            reports.append(rep)

    facilities: List[FacilityRecord] = loaded.get("facilities", [])
    products: List[ProductRecord] = loaded.get("products", [])
    components: List[ComponentRecord] = loaded.get("components", [])
    bom_items: List[ProductBomItemRecord] = loaded.get("product_bom_items", [])
    capabilities: List[SupplierCapabilityRecord] = loaded.get("supplier_capabilities", [])
    relationships: List[SupplyRelationshipRecord] = loaded.get("supply_relationships", [])
    inventories: List[InventoryRecord] = loaded.get("inventory", [])
    buyer_requirements: List[BuyerRequirementRecord] = loaded.get("buyer_requirements", [])
    scen_rels: List[SupplyRelationshipRecord] = loaded.get("scenario_supply_relationships", [])
    scen_caps: List[SupplierCapabilityRecord] = loaded.get("scenario_supplier_capabilities", [])
    scen_invs: List[InventoryRecord] = loaded.get("scenario_inventory", [])
    scen_reqs: List[BuyerRequirementRecord] = loaded.get("scenario_buyer_requirements", [])

    industry_targets = {
        "electronics": 8,
        "automotive": 8,
        "pharmaceuticals": 7,
        "food_agriculture": 7,
    }
    industry_actuals = Counter(c.industry for c in companies)
    rel_status_counts = Counter(r.evidence_status for r in relationships)
    inv_status_counts = Counter(i.measurement_status for i in inventories)

    evidence_backed_relationships = sum(
        1 for r in relationships if r.evidence_status in {"verified", "disclosed", "candidate"}
    )

    coverage_summary: Dict[str, Any] = {
        "target_pilot_companies_total": 30,
        "actual_companies_total": len(companies),
        "company_counts_by_industry": {
            ind: {
                "target": industry_targets[ind],
                "actual": int(industry_actuals.get(ind, 0)),
            }
            for ind in industry_targets
        },
        "structural_identity_reuse": {
            "matched_existing_structural_companies": sum(
                1 for c in companies if c.identity_match_status == "matched_existing"
            ),
            "new_operational_entities": sum(
                1 for c in companies if c.identity_match_status == "new_operational_entity"
            ),
        },
        "entity_counts_processed": {
            "facilities": len(facilities),
            "products": len(products),
            "components": len(components),
            "product_bom_items": len(bom_items),
            "supplier_capabilities": len(capabilities),
            "supply_relationships": len(relationships),
            "inventory": len(inventories),
            "buyer_requirements": len(buyer_requirements),
        },
        "relationship_breakdown": {
            "evidence_backed_total": evidence_backed_relationships,
            "by_evidence_status": dict(rel_status_counts),
            "scenario_only_total": len(scen_rels),
        },
        "unknown_or_missing_operational_fields": {
            "facilities_with_unknown_capacity": sum(1 for f in facilities if f.capacity_status == "unknown"),
            "bom_items_with_unknown_quantity": sum(1 for b in bom_items if b.measurement_status == "unknown"),
            "inventory_with_unknown_quantity": int(inv_status_counts.get("unknown", 0)),
            "disclosed_inventory_records": int(inv_status_counts.get("disclosed", 0)),
            "processed_supplier_capabilities_actual": len(capabilities),
            "processed_buyer_requirements_actual": len(buyer_requirements),
        },
        "scenario_segregated_counts": {
            "scenario_supply_relationships": len(scen_rels),
            "scenario_supplier_capabilities": len(scen_caps),
            "scenario_inventory": len(scen_invs),
            "scenario_buyer_requirements": len(scen_reqs),
        },
        "source_registry_summary": {
            "total_registered_sources": len(registry.entries()),
            "acquired_sources": sum(1 for s in registry.entries() if s.access_status == "acquired"),
            "manual_acquisition_required_sources": sum(
                1 for s in registry.entries() if s.access_status == "manual_acquisition_required"
            ),
            "sources": registry.license_summary(),
        },
    }

    total_errors = sum(len(r.validation_errors) for r in reports) + len(reg_result.errors)
    total_duplicates = sum(r.duplicate_id_count for r in reports) + len(reg_result.duplicate_source_ids)
    total_contamination = sum(len(r.scenario_contamination_errors) for r in reports)

    quality_summary: Dict[str, Any] = {
        "overall_status": "passed" if total_errors == 0 else "issues_detected",
        "source_registry_errors": reg_result.errors,
        "total_validation_errors": total_errors,
        "total_duplicate_ids": total_duplicates,
        "total_scenario_contamination_errors": total_contamination,
        "tables": [r.to_dict() for r in reports],
    }

    return OperationalProfileBundle(
        registry=registry,
        companies=companies,
        facilities=facilities,
        products=products,
        components=components,
        bom_items=bom_items,
        capabilities=capabilities,
        relationships=relationships,
        inventories=inventories,
        buyer_requirements=buyer_requirements,
        scenario_relationships=scen_rels,
        scenario_capabilities=scen_caps,
        scenario_inventories=scen_invs,
        scenario_requirements=scen_reqs,
        table_reports=reports,
        coverage_summary=coverage_summary,
        quality_summary=quality_summary,
    )
