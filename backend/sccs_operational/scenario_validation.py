"""
Scenario consistency validation for SCCS Phase O3.

Enforces strict component, unit, period, and simulation-pathway coherence across
scenario_supply_relationships, scenario_supplier_capabilities, scenario_inventory,
and scenario_buyer_requirements without mutating verified or disclosed real records.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Optional, Sequence, Set, Tuple

from sccs_operational.schemas import (
    BuyerRequirementRecord,
    CompanyRecord,
    ComponentRecord,
    InventoryRecord,
    ProductBomItemRecord,
    ProductRecord,
    SupplierCapabilityRecord,
    SupplyRelationshipRecord,
)


class ScenarioConsistencyError(ValueError):
    """Raised when scenario data violates unit, component, period, or pathway consistency."""


@dataclass
class ScenarioPathwaySummary:
    """Coherent simulation pathway verified across supplier, buyer, component, unit, and period."""

    component_id: str
    component_name: str
    industry: str
    unit: str
    period: str
    supplier_ids: List[str]
    buyer_ids: List[str]
    relationship_ids: List[str]
    capability_ids: List[str]
    inventory_ids: List[str]
    requirement_ids: List[str]

    def to_dict(self) -> Dict[str, object]:
        return {
            "component_id": self.component_id,
            "component_name": self.component_name,
            "industry": self.industry,
            "unit": self.unit,
            "period": self.period,
            "supplier_ids": self.supplier_ids,
            "buyer_ids": self.buyer_ids,
            "relationship_ids": self.relationship_ids,
            "capability_ids": self.capability_ids,
            "inventory_ids": self.inventory_ids,
            "requirement_ids": self.requirement_ids,
        }


@dataclass
class ScenarioConsistencyReport:
    """Structured consistency audit result for all Phase O3 scenario inputs."""

    is_valid: bool
    validation_status: str = "valid"
    errors: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)
    component_mismatches: List[str] = field(default_factory=list)
    unit_mismatches: List[str] = field(default_factory=list)
    period_mismatches: List[str] = field(default_factory=list)
    missing_relationship_or_capability_records: List[str] = field(default_factory=list)
    pathways: List[ScenarioPathwaySummary] = field(default_factory=list)
    invalid_pathway_count: int = 0

    def to_dict(self) -> Dict[str, object]:
        return {
            "validation_status": self.validation_status,
            "is_valid": self.is_valid,
            "valid_pathway_count": len(self.pathways),
            "invalid_pathway_count": self.invalid_pathway_count,
            "pathway_count": len(self.pathways),
            "error_count": len(self.errors),
            "warning_count": len(self.warnings),
            "component_mismatch_count": len(self.component_mismatches),
            "unit_mismatch_count": len(self.unit_mismatches),
            "period_mismatch_count": len(self.period_mismatches),
            "missing_record_count": len(self.missing_relationship_or_capability_records),
            "component_mismatches": self.component_mismatches,
            "unit_mismatches": self.unit_mismatches,
            "period_mismatches": self.period_mismatches,
            "missing_relationship_or_capability_records": self.missing_relationship_or_capability_records,
            "errors": self.errors,
            "warnings": self.warnings,
            "pathways": [p.to_dict() for p in self.pathways],
        }


def validate_scenario_consistency(
    companies: Sequence[CompanyRecord],
    products: Sequence[ProductRecord],
    components: Sequence[ComponentRecord],
    bom_items: Sequence[ProductBomItemRecord],
    real_relationships: Sequence[SupplyRelationshipRecord],
    scenario_relationships: Sequence[SupplyRelationshipRecord],
    scenario_capabilities: Sequence[SupplierCapabilityRecord],
    scenario_inventories: Sequence[InventoryRecord],
    scenario_requirements: Sequence[BuyerRequirementRecord],
    strict: bool = False,
) -> ScenarioConsistencyReport:
    """
    Validate that every scenario relationship, capability, inventory, and requirement
    has matching component IDs, units, periods, and belongs to a coherent pathway.
    Never modifies real records.
    """
    errors: List[str] = []
    warnings: List[str] = []
    component_mismatches: List[str] = []
    unit_mismatches: List[str] = []
    period_mismatches: List[str] = []
    missing_records: List[str] = []
    invalid_pathway_ids: Set[str] = set()

    def _add_error(msg: str, category: str = "other", pathway_cid: Optional[str] = None) -> None:
        errors.append(msg)
        if category == "component":
            component_mismatches.append(msg)
        elif category == "unit":
            unit_mismatches.append(msg)
        elif category == "period":
            period_mismatches.append(msg)
        elif category == "missing":
            missing_records.append(msg)
        if pathway_cid:
            invalid_pathway_ids.add(pathway_cid)

    comp_map: Dict[str, CompanyRecord] = {c.company_id: c for c in companies}
    prod_map: Dict[str, ProductRecord] = {p.product_id: p for p in products}
    component_map: Dict[str, ComponentRecord] = {c.component_id: c for c in components}

    all_relationships = list(real_relationships) + list(scenario_relationships)

    # 1. Validate every scenario relationship against its component, companies, and product
    for rel in scenario_relationships:
        if rel.evidence_status != "scenario-only":
            _add_error(
                f"Scenario relationship '{rel.relationship_id}' must have evidence_status='scenario-only', "
                f"found '{rel.evidence_status}'.",
                category="other",
                pathway_cid=rel.component_id,
            )
        if rel.supplier_id not in comp_map:
            _add_error(
                f"Scenario relationship '{rel.relationship_id}' references unknown supplier '{rel.supplier_id}'.",
                category="missing",
                pathway_cid=rel.component_id,
            )
        if rel.customer_id not in comp_map:
            _add_error(
                f"Scenario relationship '{rel.relationship_id}' references unknown customer '{rel.customer_id}'.",
                category="missing",
                pathway_cid=rel.component_id,
            )
        if not rel.component_id or rel.component_id not in component_map:
            _add_error(
                f"Scenario relationship '{rel.relationship_id}' must specify a known component_id "
                f"(found '{rel.component_id}').",
                category="component",
                pathway_cid=rel.component_id,
            )
        if rel.product_id:
            prod = prod_map.get(rel.product_id)
            if prod is None:
                _add_error(
                    f"Scenario relationship '{rel.relationship_id}' references unknown product_id '{rel.product_id}'.",
                    category="component",
                    pathway_cid=rel.component_id,
                )
            elif prod.company_id != rel.customer_id:
                _add_error(
                    f"Scenario relationship '{rel.relationship_id}' product '{rel.product_id}' belongs to "
                    f"'{prod.company_id}', not customer '{rel.customer_id}'.",
                    category="component",
                    pathway_cid=rel.component_id,
                )
        if not rel.period:
            _add_error(
                f"Scenario relationship '{rel.relationship_id}' is missing a simulation period.",
                category="period",
                pathway_cid=rel.component_id,
            )

    # 2. Validate individual scenario capabilities against component units & periods
    for cap in scenario_capabilities:
        if cap.company_id not in comp_map:
            _add_error(
                f"Scenario capability '{cap.capability_id}' references unknown company '{cap.company_id}'.",
                category="missing",
                pathway_cid=cap.component_id,
            )
        if not cap.component_id or cap.component_id not in component_map:
            _add_error(
                f"Scenario capability '{cap.capability_id}' must reference a valid component_id "
                f"(found '{cap.component_id}').",
                category="component",
                pathway_cid=cap.component_id,
            )
            continue
        comp = component_map[cap.component_id]
        if cap.annual_capacity_value is None or not cap.capacity_unit:
            _add_error(
                f"Scenario capability '{cap.capability_id}' must include explicit capacity_value and capacity_unit.",
                category="missing",
                pathway_cid=cap.component_id,
            )
        elif cap.capacity_unit != comp.unit_of_measure:
            _add_error(
                f"Unit mismatch in scenario capability '{cap.capability_id}': capacity_unit='{cap.capacity_unit}' "
                f"does not match component '{comp.component_id}' unit_of_measure='{comp.unit_of_measure}'.",
                category="unit",
                pathway_cid=cap.component_id,
            )
        if not cap.period:
            _add_error(
                f"Scenario capability '{cap.capability_id}' must define an explicit period.",
                category="period",
                pathway_cid=cap.component_id,
            )

    # 3. Validate individual scenario inventories against component IDs, units & periods
    for inv in scenario_inventories:
        if inv.company_id not in comp_map:
            _add_error(
                f"Scenario inventory '{inv.inventory_id}' references unknown company '{inv.company_id}'.",
                category="missing",
                pathway_cid=inv.item_id,
            )
        if inv.inventory_class != "scenario_physical_stock" or not inv.usable_for_physical_stock:
            _add_error(
                f"Scenario inventory '{inv.inventory_id}' must use inventory_class='scenario_physical_stock' "
                f"and usable_for_physical_stock=True.",
                category="other",
                pathway_cid=inv.item_id,
            )
        if not inv.item_id or inv.item_id not in component_map:
            _add_error(
                f"Scenario inventory '{inv.inventory_id}' must reference a known component_id in item_id "
                f"(found '{inv.item_id}').",
                category="component",
                pathway_cid=inv.item_id,
            )
            continue
        comp = component_map[inv.item_id]
        if inv.unit != comp.unit_of_measure:
            _add_error(
                f"Unit mismatch in scenario inventory '{inv.inventory_id}': unit='{inv.unit}' "
                f"does not match component '{comp.component_id}' unit_of_measure='{comp.unit_of_measure}'.",
                category="unit",
                pathway_cid=inv.item_id,
            )
        if not inv.period or inv.period == "point_in_time":
            _add_error(
                f"Scenario inventory '{inv.inventory_id}' must use a concrete compatible simulation period (found '{inv.period}').",
                category="period",
                pathway_cid=inv.item_id,
            )

    # 4. Validate individual scenario buyer requirements against component units & periods
    for req in scenario_requirements:
        if req.buyer_company_id not in comp_map:
            _add_error(
                f"Scenario requirement '{req.requirement_id}' references unknown buyer '{req.buyer_company_id}'.",
                category="missing",
                pathway_cid=req.component_id,
            )
        if req.component_id not in component_map:
            _add_error(
                f"Scenario requirement '{req.requirement_id}' references unknown component '{req.component_id}'.",
                category="component",
                pathway_cid=req.component_id,
            )
            continue
        comp = component_map[req.component_id]
        if req.unit != comp.unit_of_measure:
            _add_error(
                f"Unit mismatch in scenario requirement '{req.requirement_id}': unit='{req.unit}' "
                f"does not match component '{comp.component_id}' unit_of_measure='{comp.unit_of_measure}'.",
                category="unit",
                pathway_cid=req.component_id,
            )
        if req.product_id:
            prod = prod_map.get(req.product_id)
            if prod is None:
                _add_error(
                    f"Scenario requirement '{req.requirement_id}' references unknown product_id '{req.product_id}'.",
                    category="component",
                    pathway_cid=req.component_id,
                )
            elif prod.company_id != req.buyer_company_id:
                _add_error(
                    f"Scenario requirement '{req.requirement_id}' product '{req.product_id}' belongs to "
                    f"'{prod.company_id}', not buyer '{req.buyer_company_id}'.",
                    category="component",
                    pathway_cid=req.component_id,
                )
        if not req.period:
            _add_error(
                f"Scenario requirement '{req.requirement_id}' must define an explicit period.",
                category="period",
                pathway_cid=req.component_id,
            )

    # 5. Cross-table pathway coherence: group by (component_id, period) and check no orphans/mismatches
    req_by_comp: Dict[str, List[BuyerRequirementRecord]] = {}
    for req in scenario_requirements:
        req_by_comp.setdefault(req.component_id, []).append(req)

    cap_by_comp: Dict[str, List[SupplierCapabilityRecord]] = {}
    for cap in scenario_capabilities:
        if cap.component_id:
            cap_by_comp.setdefault(cap.component_id, []).append(cap)

    inv_by_comp: Dict[str, List[InventoryRecord]] = {}
    for inv in scenario_inventories:
        if inv.item_id:
            inv_by_comp.setdefault(inv.item_id, []).append(inv)

    scen_rel_by_comp: Dict[str, List[SupplyRelationshipRecord]] = {}
    for rel in scenario_relationships:
        if rel.component_id:
            scen_rel_by_comp.setdefault(rel.component_id, []).append(rel)

    all_scenario_components: Set[str] = (
        set(req_by_comp.keys())
        | set(cap_by_comp.keys())
        | set(inv_by_comp.keys())
        | set(scen_rel_by_comp.keys())
    )

    pathways: List[ScenarioPathwaySummary] = []

    for cid in sorted(all_scenario_components):
        comp = component_map.get(cid)
        if comp is None:
            invalid_pathway_ids.add(cid)
            continue

        c_reqs = req_by_comp.get(cid, [])
        c_caps = cap_by_comp.get(cid, [])
        c_invs = inv_by_comp.get(cid, [])
        c_scen_rels = scen_rel_by_comp.get(cid, [])

        if not c_reqs:
            _add_error(
                f"Orphan scenario pathway for component '{cid}': missing scenario buyer requirements.",
                category="missing",
                pathway_cid=cid,
            )
            continue
        if not c_caps:
            _add_error(
                f"Orphan scenario pathway for component '{cid}': missing scenario supplier capacity.",
                category="missing",
                pathway_cid=cid,
            )
            continue

        periods_req = {r.period for r in c_reqs}
        periods_cap = {c.period for c in c_caps if c.period}
        periods_inv = {i.period for i in c_invs}
        periods_rel = {r.period for r in c_scen_rels if r.period}

        all_periods = periods_req | periods_cap | periods_inv | periods_rel
        if len(all_periods) != 1:
            _add_error(
                f"Period mismatch in scenario pathway '{cid}': requirements={sorted(periods_req)}, "
                f"capabilities={sorted(periods_cap)}, inventory={sorted(periods_inv)}, "
                f"scenario_relationships={sorted(periods_rel)}.",
                category="period",
                pathway_cid=cid,
            )
            continue

        pathway_period = next(iter(all_periods))

        units_set = (
            {r.unit for r in c_reqs}
            | {c.capacity_unit for c in c_caps if c.capacity_unit}
            | {i.unit for i in c_invs if i.unit}
        )
        if len(units_set) != 1:
            _add_error(
                f"Unit mismatch in scenario pathway '{cid}': found units {sorted(units_set)}.",
                category="unit",
                pathway_cid=cid,
            )
            continue
        pathway_unit = next(iter(units_set))

        cap_suppliers = {c.company_id for c in c_caps}
        req_buyers = {r.buyer_company_id for r in c_reqs}

        for inv in c_invs:
            if inv.company_id not in req_buyers:
                _add_error(
                    f"Orphan scenario inventory '{inv.inventory_id}' for '{inv.company_id}' / '{cid}': "
                    f"buyer '{inv.company_id}' has no matching scenario buyer requirement for '{cid}'.",
                    category="missing",
                    pathway_cid=cid,
                )

        matching_rels: List[SupplyRelationshipRecord] = []
        linked_buyers: Set[str] = set()
        for rel in all_relationships:
            if rel.customer_id in req_buyers and (
                rel.component_id == cid or (rel.component_id is None and rel.evidence_status == "candidate")
            ):
                matching_rels.append(rel)
                linked_buyers.add(rel.customer_id)

        for buyer in sorted(req_buyers):
            if buyer not in linked_buyers:
                _add_error(
                    f"Unconnected scenario requirement for buyer '{buyer}' and component '{cid}': "
                    f"no disclosed, candidate, or scenario relationship supplies '{buyer}'.",
                    category="missing",
                    pathway_cid=cid,
                )

        for cap in c_caps:
            sup_company = comp_map.get(cap.company_id)
            if sup_company is not None and sup_company.industry != comp.industry:
                _add_error(
                    f"Industry mismatch in scenario capability '{cap.capability_id}': company '{cap.company_id}' "
                    f"is '{sup_company.industry}' but component '{cid}' is '{comp.industry}'.",
                    category="component",
                    pathway_cid=cid,
                )

        if any(r.evidence_status == "candidate" for r in matching_rels) and not any(
            r.evidence_status in {"disclosed", "verified"} for r in matching_rels
        ):
            warnings.append(
                f"Pathway '{cid}' relies on candidate structural links ({[r.relationship_id for r in matching_rels]}); "
                f"candidates are NOT promoted to disclosed."
            )

        if cid not in invalid_pathway_ids:
            pathways.append(
                ScenarioPathwaySummary(
                    component_id=cid,
                    component_name=comp.component_name,
                    industry=comp.industry,
                    unit=pathway_unit,
                    period=pathway_period,
                    supplier_ids=sorted(cap_suppliers),
                    buyer_ids=sorted(req_buyers),
                    relationship_ids=[r.relationship_id for r in matching_rels],
                    capability_ids=[c.capability_id for c in c_caps],
                    inventory_ids=[i.inventory_id for i in c_invs],
                    requirement_ids=[r.requirement_id for r in c_reqs],
                )
            )

    is_ok = len(errors) == 0
    report = ScenarioConsistencyReport(
        is_valid=is_ok,
        validation_status="valid" if is_ok else "invalid",
        errors=errors,
        warnings=warnings,
        component_mismatches=component_mismatches,
        unit_mismatches=unit_mismatches,
        period_mismatches=period_mismatches,
        missing_relationship_or_capability_records=missing_records,
        pathways=pathways,
        invalid_pathway_count=len(invalid_pathway_ids),
    )
    if strict and not report.is_valid:
        raise ScenarioConsistencyError("; ".join(report.errors))
    return report
