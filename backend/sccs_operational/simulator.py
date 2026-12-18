"""
Phase O3 Product-Aware Operational Disruption Simulation Engine.

Propagates supplier or facility disruptions across company-component-product pathways
under two strictly separated modes:
- `evidence_only`: uses verified, disclosed, and candidate records only; excludes USD
  financial balance-sheet inventory, excludes HQ-only firms as manufacturers, keeps unknown
  capacities non-allocatable, and never computes unsupported physical shortages.
- `scenario_stress_test`: enforces pre-run scenario consistency across component IDs, units,
  and periods; deducts usable scenario physical stock without double-counting; allocates
  compatible alternative supplier capacity within shared limits; and labels every scenario-
  derived figure with explicit provenance.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Dict, List, Literal, Optional, Sequence, Set, Tuple

from sccs_operational.compatibility import (
    AlternativeSupplierAssessment,
    assess_alternative_suppliers,
    build_compatibility_indexes,
    evaluate_physical_inventory,
)
from sccs_operational.profiling import OperationalProfileBundle
from sccs_operational.scenario_validation import (
    ScenarioConsistencyError,
    ScenarioConsistencyReport,
    validate_scenario_consistency,
)
from sccs_operational.schemas import (
    BuyerRequirementRecord,
    CompanyRecord,
    ComponentRecord,
    FacilityRecord,
    IndustryType,
    InventoryRecord,
    ProductBomItemRecord,
    ProductRecord,
    SupplierCapabilityRecord,
    SupplyRelationshipRecord,
    validate_period,
)

SimulationMode = Literal["evidence_only", "scenario_stress_test"]


def _check_unit_and_period(
    expected_unit: str,
    candidate_unit: Optional[str],
    expected_period: str,
    candidate_period: Optional[str],
    record_label: str,
) -> None:
    if not candidate_unit or candidate_unit != expected_unit:
        raise ScenarioConsistencyError(
            f"Unit mismatch in {record_label}: expected '{expected_unit}', found '{candidate_unit}'."
        )
    if not candidate_period or candidate_period != expected_period:
        raise ScenarioConsistencyError(
            f"Period mismatch in {record_label}: expected '{expected_period}', found '{candidate_period}'."
        )


@dataclass
class OperationalSimulationRequest:
    """Parameters controlling a Phase O3 operational disruption run."""

    industry: Optional[IndustryType] = None
    disrupted_supplier_id: Optional[str] = None
    disrupted_facility_id: Optional[str] = None
    component_id: Optional[str] = None
    product_id: Optional[str] = None
    mode: SimulationMode = "evidence_only"
    period: Optional[str] = None
    required_spec_keywords: Tuple[str, ...] = ()
    include_candidate_relationships: bool = True
    allow_conditional_alternatives: bool = False
    additional_excluded_suppliers: Tuple[str, ...] = ()


def _resolve_target_entities(
    bundle: OperationalProfileBundle,
    req: OperationalSimulationRequest,
) -> Tuple[
    CompanyRecord,
    Optional[FacilityRecord],
    ComponentRecord,
    Optional[ProductRecord],
    List[str],
]:
    comp_map = {c.company_id: c for c in bundle.companies}
    fac_map = {f.facility_id: f for f in bundle.facilities}
    component_map = {c.component_id: c for c in bundle.components}
    prod_map = {p.product_id: p for p in bundle.products}
    notes: List[str] = []

    # 1. Resolve disrupted facility / supplier
    facility: Optional[FacilityRecord] = None
    sup_id = req.disrupted_supplier_id.strip().lower() if req.disrupted_supplier_id else None
    fac_id = req.disrupted_facility_id.strip().lower() if req.disrupted_facility_id else None

    if not sup_id and not fac_id:
        raise ValueError("At least one of disrupted_supplier_id or disrupted_facility_id must be provided.")

    if fac_id:
        facility = fac_map.get(fac_id)
        if facility is None:
            raise KeyError(f"Unknown disrupted_facility_id '{req.disrupted_facility_id}'.")
        if sup_id and sup_id != facility.company_id:
            raise ValueError(
                f"Facility '{fac_id}' belongs to company '{facility.company_id}', "
                f"not '{sup_id}'."
            )
        sup_id = facility.company_id
        if facility.facility_role == "headquarters_legal" or not facility.is_manufacturing_capable:
            notes.append(
                f"Target facility '{facility.facility_id}' has role '{facility.facility_role}' "
                f"(is_manufacturing_capable={facility.is_manufacturing_capable}); legal headquarters "
                f"records do not establish physical manufacturing capacity."
            )

    assert sup_id is not None
    supplier = comp_map.get(sup_id)
    if supplier is None:
        raise KeyError(f"Unknown disrupted_supplier_id '{sup_id}'.")

    # 2. Resolve target product / component
    prod: Optional[ProductRecord] = None
    comp: Optional[ComponentRecord] = None

    if req.product_id:
        prod_id = req.product_id.strip().lower()
        prod = prod_map.get(prod_id)
        if prod is None:
            raise KeyError(f"Unknown product_id '{req.product_id}'.")

    if req.component_id:
        comp_id = req.component_id.strip().lower()
        comp = component_map.get(comp_id)
        if comp is None:
            raise KeyError(f"Unknown component_id '{req.component_id}'.")
    elif prod is not None:
        # Derive primary component from procurement BOMs, disclosed/scenario relationships, or formulation BOMs
        proc_boms = [
            b
            for b in bundle.bom_items
            if b.product_id == prod.product_id and b.bom_type == "manufacturing_procurement_bom"
        ]
        form_boms = [
            b
            for b in bundle.bom_items
            if b.product_id == prod.product_id and b.bom_type == "formulation_composition"
        ]
        active_rels = list(bundle.relationships) + (
            list(bundle.scenario_relationships) if req.mode == "scenario_stress_test" else []
        )
        rel_comps = [
            r.component_id
            for r in active_rels
            if r.supplier_id == sup_id and r.product_id == prod.product_id and r.component_id
        ]
        sup_caps = [c.component_id for c in bundle.capabilities if c.company_id == sup_id and c.component_id]

        chosen_cid: Optional[str] = None
        if rel_comps:
            chosen_cid = rel_comps[0]
        elif proc_boms:
            for b in proc_boms:
                if b.component_id in sup_caps:
                    chosen_cid = b.component_id
                    break
            if not chosen_cid:
                chosen_cid = proc_boms[0].component_id
        elif form_boms:
            chosen_cid = form_boms[0].component_id
            notes.append(
                f"Product '{prod.product_id}' uses OpenFDA 'formulation_composition' records; "
                f"active ingredient '{chosen_cid}' represents drug composition rather than a verified B2B supplier contract."
            )
        elif sup_caps:
            chosen_cid = sup_caps[0]

        if not chosen_cid or chosen_cid not in component_map:
            raise ValueError(
                f"Could not resolve a component for product '{prod.product_id}' and supplier '{sup_id}'; "
                f"specify component_id explicitly."
            )
        comp = component_map[chosen_cid]
    else:
        raise ValueError("At least one of component_id or product_id must be provided.")

    # 3. Validate industry alignment if explicitly passed
    if req.industry is not None:
        if comp.industry != req.industry:
            raise ValueError(
                f"Component '{comp.component_id}' belongs to industry '{comp.industry}', not '{req.industry}'."
            )
        if supplier.industry != req.industry:
            raise ValueError(
                f"Supplier '{supplier.company_id}' belongs to industry '{supplier.industry}', not '{req.industry}'."
            )
        if prod is not None and prod.industry != req.industry:
            raise ValueError(
                f"Product '{prod.product_id}' belongs to industry '{prod.industry}', not '{req.industry}'."
            )

    if prod is not None and prod.industry != comp.industry:
        raise ValueError(
            f"Product '{prod.product_id}' ({prod.industry}) does not match component '{comp.component_id}' ({comp.industry})."
        )

    if supplier.industry != comp.industry:
        explicit_link = any(
            r.supplier_id == supplier.company_id and r.component_id == comp.component_id
            for r in bundle.relationships
        ) or any(
            c.company_id == supplier.company_id and c.component_id == comp.component_id
            for c in bundle.capabilities
        )
        if not explicit_link:
            raise ValueError(
                f"Supplier '{supplier.company_id}' ({supplier.industry}) is incompatible with "
                f"component '{comp.component_id}' ({comp.industry})."
            )

    return supplier, facility, comp, prod, notes


def run_operational_simulation(
    bundle: OperationalProfileBundle,
    request: OperationalSimulationRequest,
    precomputed_consistency: Optional[ScenarioConsistencyReport] = None,
    _shared_cap_pool: Optional[Dict[Tuple[str, str], float]] = None,
    _shared_consumed_inv: Optional[Set[Tuple[str, str]]] = None,
    _skip_buyers: Optional[Set[str]] = None,
    _precomputed_compat_indexes: Optional[Dict[str, object]] = None,
) -> Dict[str, Any]:
    """
    Execute a Phase O3 product-aware operational disruption simulation.

    Never mutates `bundle`, never modifies real records, and preserves strict
    separation between evidence-backed counts and scenario stress-test quantities.
    """
    supplier, facility, comp, prod, resolution_notes = _resolve_target_entities(bundle, request)
    comp_map: Dict[str, CompanyRecord] = {c.company_id: c for c in bundle.companies}
    prod_map: Dict[str, ProductRecord] = {p.product_id: p for p in bundle.products}
    is_scenario = request.mode == "scenario_stress_test"

    # Enforce strict pre-simulation consistency in scenario stress-test mode
    if precomputed_consistency is not None:
        consistency_report = precomputed_consistency
        if is_scenario and not consistency_report.is_valid:
            raise ScenarioConsistencyError("; ".join(consistency_report.errors))
    else:
        consistency_report = validate_scenario_consistency(
            companies=bundle.companies,
            products=bundle.products,
            components=bundle.components,
            bom_items=bundle.bom_items,
            real_relationships=bundle.relationships,
            scenario_relationships=bundle.scenario_relationships,
            scenario_capabilities=bundle.scenario_capabilities,
            scenario_inventories=bundle.scenario_inventories,
            scenario_requirements=bundle.scenario_requirements,
            strict=is_scenario,
        )

    sim_period = request.period.strip() if request.period else "2026"
    if validate_period(sim_period) is None:
        raise ValueError(f"Invalid simulation period '{request.period}'.")
    expected_unit = comp.unit_of_measure

    # Check pharmaceutical / drug formulation composition dependencies cleanly without conflating with procurement
    formulation_dependencies: List[Dict[str, Any]] = []
    for bom in bundle.bom_items:
        if bom.bom_type != "formulation_composition":
            continue
        if bom.component_id == comp.component_id or (prod is not None and bom.product_id == prod.product_id):
            owner = comp_map.get(bom.company_id)
            p_rec = prod_map.get(bom.product_id)
            formulation_dependencies.append(
                {
                    "bom_item_id": bom.bom_item_id,
                    "product_id": bom.product_id,
                    "product_name": p_rec.product_name if p_rec else bom.product_id,
                    "company_id": bom.company_id,
                    "company_name": owner.official_name if owner else bom.company_id,
                    "component_id": bom.component_id,
                    "bom_type": bom.bom_type,
                    "quantity_per_unit": bom.quantity_per_unit,
                    "quantity_unit": bom.quantity_unit,
                    "measurement_status": bom.measurement_status,
                    "evidence_status": bom.evidence_status,
                    "provenance_note": "FDA NDC drug composition (not a verified procurement supplier relationship).",
                }
            )

    # Disrupted supplier baseline capacity & lead-time summary
    real_sup_caps = [
        cap
        for cap in bundle.capabilities
        if cap.company_id == supplier.company_id and cap.component_id == comp.component_id
    ]
    scen_sup_caps = (
        [
            cap
            for cap in bundle.scenario_capabilities
            if cap.company_id == supplier.company_id and cap.component_id == comp.component_id
        ]
        if is_scenario
        else []
    )
    disrupted_real_cap_val: Optional[float] = None
    for c in real_sup_caps:
        if c.measurement_status in {"verified", "disclosed"} and c.annual_capacity_value is not None:
            _check_unit_and_period(
                expected_unit,
                c.capacity_unit,
                sim_period,
                c.period,
                f"capability '{c.capability_id}'",
            )
            disrupted_real_cap_val = (disrupted_real_cap_val or 0.0) + float(c.annual_capacity_value)

    disrupted_scen_cap_val: Optional[float] = None
    disrupted_scen_lead_time: Optional[float] = None
    for c in scen_sup_caps:
        _check_unit_and_period(
            expected_unit,
            c.capacity_unit,
            sim_period,
            c.period,
            f"scenario capability '{c.capability_id}'",
        )
        if c.annual_capacity_value is not None:
            disrupted_scen_cap_val = (disrupted_scen_cap_val or 0.0) + float(c.annual_capacity_value)
        if c.lead_time_days is not None:
            disrupted_scen_lead_time = float(c.lead_time_days)

    # Gather outgoing relationships from disrupted supplier matching component/product
    active_relationships: List[SupplyRelationshipRecord] = list(bundle.relationships)
    if is_scenario:
        active_relationships.extend(bundle.scenario_relationships)

    matched_rels: List[SupplyRelationshipRecord] = []
    for rel in active_relationships:
        if rel.supplier_id != supplier.company_id:
            continue
        if rel.evidence_status == "scenario-only" and not is_scenario:
            continue
        if rel.evidence_status == "candidate" and not request.include_candidate_relationships:
            continue

        if rel.component_id == comp.component_id:
            if prod is None or rel.product_id is None or rel.product_id == prod.product_id or prod.company_id == supplier.company_id:
                matched_rels.append(rel)
        elif rel.component_id is None and rel.evidence_status == "candidate":
            # Keep structural candidate edges visible without pretending SKU specificity
            buyer_boms = [
                b
                for b in bundle.bom_items
                if b.company_id == rel.customer_id
                and b.component_id == comp.component_id
                and b.bom_type == "manufacturing_procurement_bom"
            ]
            if prod is None or prod.company_id == rel.customer_id or buyer_boms or comp.industry == comp_map[rel.customer_id].industry:
                matched_rels.append(rel)

    # Deduplicate by customer_id while prioritizing verified > disclosed > candidate > scenario-only
    status_priority = {"verified": 0, "disclosed": 1, "candidate": 2, "scenario-only": 3}
    rels_by_buyer: Dict[str, List[SupplyRelationshipRecord]] = {}
    for rel in matched_rels:
        rels_by_buyer.setdefault(rel.customer_id, []).append(rel)
    for b_rels in rels_by_buyer.values():
        b_rels.sort(key=lambda r: (status_priority[r.evidence_status], r.relationship_id))

    # Deterministic buyer order: disclosed/verified before candidate/scenario-only
    ordered_buyers = sorted(
        rels_by_buyer.keys(),
        key=lambda bid: (status_priority[rels_by_buyer[bid][0].evidence_status], bid),
    )

    # Build combined pools and O(1) lookup indexes once per component run
    active_capabilities = list(bundle.capabilities) + (list(bundle.scenario_capabilities) if is_scenario else [])
    active_inventories = list(bundle.inventories) + (list(bundle.scenario_inventories) if is_scenario else [])
    active_requirements: List[BuyerRequirementRecord] = list(bundle.buyer_requirements) + (
        list(bundle.scenario_requirements) if is_scenario else []
    )

    compat_indexes = _precomputed_compat_indexes or build_compatibility_indexes(
        companies=bundle.companies,
        facilities=bundle.facilities,
        products=bundle.products,
        components=bundle.components,
        bom_items=bundle.bom_items,
        capabilities=active_capabilities,
        relationships=active_relationships,
        inventories=active_inventories,
        include_scenario=is_scenario,
    )
    boms_by_co_comp: Dict[Tuple[str, str], List[ProductBomItemRecord]] = compat_indexes["boms_by_co_comp"]  # type: ignore[assignment]
    caps_by_sup_comp: Dict[Tuple[str, str], List[SupplierCapabilityRecord]] = {}
    seen_cap_ids_global: Set[str] = set()
    for cap in active_capabilities:
        if cap.capability_id in seen_cap_ids_global:
            continue
        seen_cap_ids_global.add(cap.capability_id)
        if cap.component_id:
            caps_by_sup_comp.setdefault((cap.company_id, cap.component_id), []).append(cap)

    invs_by_buyer: Dict[str, List[InventoryRecord]] = {}
    for inv in active_inventories:
        invs_by_buyer.setdefault(inv.company_id, []).append(inv)

    reqs_by_buyer_comp: Dict[Tuple[str, str], List[BuyerRequirementRecord]] = {}
    seen_req_ids_global: Set[str] = set()
    for req_r in active_requirements:
        if req_r.requirement_id in seen_req_ids_global:
            continue
        seen_req_ids_global.add(req_r.requirement_id)
        if req_r.component_id:
            reqs_by_buyer_comp.setdefault((req_r.buyer_company_id, req_r.component_id), []).append(req_r)

    # Initialize shared alternative supplier capacity pool (prevents exceeding total capacity across buyers)
    excluded_alt_suppliers: Set[str] = {supplier.company_id} | {
        s.strip().lower() for s in request.additional_excluded_suppliers if s and s.strip()
    }
    supplier_remaining_cap: Dict[str, float] = {}
    supplier_cap_status: Dict[str, str] = {}
    supplier_cap_provenance: Dict[str, str] = {}
    supplier_lead_time_days: Dict[str, Optional[float]] = {}

    for cand_co in bundle.companies:
        sid = cand_co.company_id
        if sid in excluded_alt_suppliers:
            continue
        matching_caps = caps_by_sup_comp.get((sid, comp.component_id), [])
        real_known = [
            cap
            for cap in matching_caps
            if cap.measurement_status in {"verified", "disclosed"} and cap.annual_capacity_value is not None
        ]
        scen_known = (
            [
                cap
                for cap in matching_caps
                if cap.measurement_status == "scenario" and cap.annual_capacity_value is not None
            ]
            if is_scenario
            else []
        )

        if real_known:
            total_c = 0.0
            for c in real_known:
                _check_unit_and_period(expected_unit, c.capacity_unit, sim_period, c.period, f"capability '{c.capability_id}'")
                total_c += float(c.annual_capacity_value or 0.0)
            pool_key = (sid, comp.component_id)
            if _shared_cap_pool is not None and pool_key in _shared_cap_pool:
                total_c = _shared_cap_pool[pool_key]
            supplier_remaining_cap[sid] = total_c
            supplier_cap_status[sid] = "known"
            supplier_cap_provenance[sid] = real_known[0].evidence_status
            lt = [c.lead_time_days for c in real_known if c.lead_time_days is not None]
            supplier_lead_time_days[sid] = float(lt[0]) if lt else None
        elif scen_known:
            total_c = 0.0
            for c in scen_known:
                _check_unit_and_period(expected_unit, c.capacity_unit, sim_period, c.period, f"scenario capability '{c.capability_id}'")
                total_c += float(c.annual_capacity_value or 0.0)
            pool_key = (sid, comp.component_id)
            if _shared_cap_pool is not None and pool_key in _shared_cap_pool:
                total_c = _shared_cap_pool[pool_key]
            supplier_remaining_cap[sid] = total_c
            supplier_cap_status[sid] = "scenario"
            supplier_cap_provenance[sid] = "scenario-only"
            lt = [c.lead_time_days for c in scen_known if c.lead_time_days is not None]
            supplier_lead_time_days[sid] = float(lt[0]) if lt else None
        else:
            supplier_remaining_cap[sid] = 0.0
            supplier_cap_status[sid] = "unknown"
            supplier_cap_provenance[sid] = "unknown"
            supplier_lead_time_days[sid] = None

    # Inventory tracking map ensures inventory is never double-counted per (buyer_id, component_id)
    consumed_inventory_keys: Set[Tuple[str, str]] = (
        _shared_consumed_inv if _shared_consumed_inv is not None else set()
    )

    affected_buyers_out: List[Dict[str, Any]] = []
    all_alternative_assessments: Dict[Tuple[str, str], AlternativeSupplierAssessment] = {}
    excluded_financial_total = 0
    total_real_disclosed_links = 0
    total_candidate_links = 0
    total_scenario_links = 0

    total_scenario_demand = 0.0
    total_scenario_inventory_applied = 0.0
    total_alternative_allocated = 0.0
    total_scenario_residual_shortage = 0.0
    buyers_with_known_demand = 0
    buyers_with_unknown_demand = 0

    for buyer_id in ordered_buyers:
        if _skip_buyers and buyer_id in _skip_buyers:
            continue
        buyer_co = comp_map[buyer_id]
        b_rels = rels_by_buyer[buyer_id]
        primary_rel = b_rels[0]

        if primary_rel.evidence_status in {"verified", "disclosed"}:
            total_real_disclosed_links += 1
        elif primary_rel.evidence_status == "candidate":
            total_candidate_links += 1
        elif primary_rel.evidence_status == "scenario-only":
            total_scenario_links += 1

        match_basis = (
            "component_specific_scenario"
            if primary_rel.evidence_status == "scenario-only"
            else (
                "component_specific_disclosure"
                if primary_rel.component_id == comp.component_id
                else "candidate_structural_link_no_sku"
            )
        )

        # Affected products for this buyer
        buyer_products: List[Dict[str, str]] = []
        seen_pids: Set[str] = set()
        for rel in b_rels:
            if rel.product_id and rel.product_id in prod_map and rel.product_id not in seen_pids:
                p_obj = prod_map[rel.product_id]
                seen_pids.add(p_obj.product_id)
                buyer_products.append(
                    {
                        "product_id": p_obj.product_id,
                        "product_name": p_obj.product_name,
                        "code_system": p_obj.code_system or "",
                    }
                )
        for bom in boms_by_co_comp.get((buyer_id, comp.component_id), ()):
            if bom.product_id in prod_map and bom.product_id not in seen_pids:
                p_obj = prod_map[bom.product_id]
                seen_pids.add(p_obj.product_id)
                buyer_products.append(
                    {
                        "product_id": p_obj.product_id,
                        "product_name": p_obj.product_name,
                        "code_system": p_obj.code_system or "",
                    }
                )
        if not buyer_products:
            # Check scenario requirements' product links only in scenario mode
            if is_scenario:
                for req_item in reqs_by_buyer_comp.get((buyer_id, comp.component_id), ()):
                    if (
                        req_item.product_id
                        and req_item.product_id in prod_map
                        and req_item.product_id not in seen_pids
                    ):
                        p_obj = prod_map[req_item.product_id]
                        seen_pids.add(p_obj.product_id)
                        buyer_products.append(
                            {
                                "product_id": p_obj.product_id,
                                "product_name": p_obj.product_name,
                                "code_system": p_obj.code_system or "",
                            }
                        )

        # Always verify unit & period across matching physical rows before accepting/aggregating
        buyer_invs = invs_by_buyer.get(buyer_id, [])
        matching_phys_rows = [
            r
            for r in buyer_invs
            if r.usable_for_physical_stock
            and r.inventory_class in ({"physical_stock", "scenario_physical_stock"} if is_scenario else {"physical_stock"})
            and (r.item_id == comp.component_id)
        ]
        for inv_row in matching_phys_rows:
            _check_unit_and_period(
                expected_unit,
                inv_row.unit,
                sim_period,
                inv_row.period,
                f"inventory '{inv_row.inventory_id}'",
            )

        # Evaluate physical inventory cleanly
        phys_inv = evaluate_physical_inventory(
            company_id=buyer_id,
            inventories=buyer_invs,
            item_id=comp.component_id,
            include_scenario=is_scenario,
        )
        excluded_financial_total += phys_inv.excluded_financial_records

        inv_available_qty: Optional[float] = None
        inv_provenance = "unknown"
        if phys_inv.physical_quantity is not None:
            inv_key = (buyer_id, comp.component_id)
            if inv_key in consumed_inventory_keys:
                inv_available_qty = 0.0
                inv_provenance = "already_allocated_no_double_count"
            else:
                inv_available_qty = float(phys_inv.physical_quantity)
                inv_provenance = "scenario" if phys_inv.availability_status == "scenario_available" else "verified_or_disclosed"

        # Evaluate buyer requirements matching (buyer_id, component_id) in O(1)
        buyer_reqs = reqs_by_buyer_comp.get((buyer_id, comp.component_id), [])

        known_buyer_reqs = [
            r for r in buyer_reqs if r.measurement_status != "unknown" and r.demand_value is not None
        ]
        demand_qty: Optional[float] = None
        demand_provenance = "unknown"
        if known_buyer_reqs:
            total_req_qty = 0.0
            for req_row in known_buyer_reqs:
                _check_unit_and_period(
                    expected_unit,
                    req_row.unit,
                    sim_period,
                    req_row.period,
                    f"buyer requirement '{req_row.requirement_id}'",
                )
                total_req_qty += float(req_row.demand_value)
            demand_qty = total_req_qty
            demand_provenance = (
                "scenario"
                if any(r.measurement_status == "scenario" for r in known_buyer_reqs)
                else "verified_or_disclosed"
            )

        # Assess alternative suppliers for this buyer & component
        alt_assessments = assess_alternative_suppliers(
            buyer_company_id=buyer_id,
            component_id=comp.component_id,
            companies=bundle.companies,
            facilities=bundle.facilities,
            products=bundle.products,
            components=bundle.components,
            bom_items=bundle.bom_items,
            capabilities=active_capabilities,
            relationships=active_relationships,
            inventories=active_inventories,
            disrupted_supplier_id=supplier.company_id,
            required_spec_keywords=request.required_spec_keywords,
            include_scenario=is_scenario,
            _indexes=compat_indexes,
        )
        for aa in alt_assessments:
            if aa.eligibility != "ineligible" or aa.manufacturer_capability_status != "missing":
                all_alternative_assessments[(buyer_id, aa.candidate_supplier_id)] = aa

        eligible_or_cond = [
            aa
            for aa in alt_assessments
            if aa.candidate_supplier_id not in excluded_alt_suppliers
            and (
                aa.eligibility == "eligible"
                or (request.allow_conditional_alternatives and aa.eligibility == "conditionally_eligible")
            )
        ]

        # Quantitative allocation ONLY runs in scenario_stress_test OR when real demand is disclosed
        allocations: List[Dict[str, Any]] = []
        inv_applied: Optional[float] = None
        alt_allocated_total = 0.0
        residual_shortage: Optional[float] = None
        shortage_status = "unknown_insufficient_operational_data"
        buyer_notes: List[str] = list(phys_inv.notes)

        if primary_rel.evidence_status == "candidate":
            buyer_notes.append(
                f"Relationship '{primary_rel.relationship_id}' is an unverified structural candidate "
                f"(kept classified as 'candidate', not promoted to 'disclosed')."
            )
        elif primary_rel.evidence_status == "scenario-only":
            buyer_notes.append(
                f"Relationship '{primary_rel.relationship_id}' is an explicit 'scenario-only' pathway assumption."
            )

        if demand_qty is None:
            buyers_with_unknown_demand += 1
            buyer_notes.append(
                "Physical buyer demand for this component is unknown; residual physical shortage is not estimated."
            )
        elif not is_scenario and demand_provenance == "scenario":
            buyers_with_unknown_demand += 1
            demand_qty = None
            buyer_notes.append("Scenario demand excluded in evidence_only mode.")
        else:
            buyers_with_known_demand += 1
            if inv_available_qty is not None:
                inv_applied = min(demand_qty, inv_available_qty)
                consumed_inventory_keys.add((buyer_id, comp.component_id))
            else:
                inv_applied = 0.0
                buyer_notes.append("No usable real/scenario physical stock recorded for this component; buffer stock treated as 0 verified units.")

            net_shortfall = max(0.0, demand_qty - inv_applied)

            # Allocate from compatible alternatives up to each supplier's remaining pool capacity
            for aa in eligible_or_cond:
                if net_shortfall <= 0.0:
                    break
                rem_cap = supplier_remaining_cap.get(aa.candidate_supplier_id, 0.0)
                if rem_cap <= 0.0 or aa.capacity_availability == "unknown":
                    continue
                take = min(net_shortfall, rem_cap)
                if take > 0.0:
                    supplier_remaining_cap[aa.candidate_supplier_id] = rem_cap - take
                    alt_allocated_total += take
                    net_shortfall -= take
                    allocations.append(
                        {
                            "alternative_supplier_id": aa.candidate_supplier_id,
                            "alternative_supplier_name": aa.candidate_supplier_name,
                            "eligibility": aa.eligibility,
                            "qualification_status": aa.qualification_status,
                            "allocated_quantity": round(take, 4),
                            "unit": expected_unit,
                            "period": sim_period,
                            "capacity_source_status": supplier_cap_status[aa.candidate_supplier_id],
                            "capacity_provenance": supplier_cap_provenance[aa.candidate_supplier_id],
                            "lead_time_days": supplier_lead_time_days.get(aa.candidate_supplier_id),
                            "remaining_pool_capacity": round(supplier_remaining_cap[aa.candidate_supplier_id], 4),
                        }
                    )

            # Sync shared remaining capacity pool back if invoked in multi-disruption orchestration
            if _shared_cap_pool is not None:
                for sid_k, rem_v in supplier_remaining_cap.items():
                    _shared_cap_pool[(sid_k, comp.component_id)] = rem_v

            residual_shortage = max(0.0, net_shortfall)
            shortage_status = (
                "mitigated_by_inventory_and_alternatives"
                if residual_shortage == 0.0
                else ("scenario_residual_shortage" if is_scenario else "disclosed_residual_shortage")
            )

            total_scenario_demand += demand_qty
            total_scenario_inventory_applied += inv_applied
            total_alternative_allocated += alt_allocated_total
            total_scenario_residual_shortage += residual_shortage

        # Collect alternative candidates assessed for transparency (including why ineligible)
        alt_preview = [
            aa.to_dict()
            for aa in alt_assessments
            if aa.eligibility != "ineligible"
            or aa.manufacturer_capability_status != "missing"
            or aa.component_category_compatible
            or (aa.headquarters_only and comp_map[aa.candidate_supplier_id].industry == comp.industry)
        ][:6]

        affected_buyers_out.append(
            {
                "buyer_company_id": buyer_id,
                "buyer_company_name": buyer_co.official_name,
                "buyer_industry": buyer_co.industry,
                "relationship_id": primary_rel.relationship_id,
                "relationship_evidence_status": primary_rel.evidence_status,
                "relationship_match_basis": match_basis,
                "evidence_url": primary_rel.evidence_url,
                "evidence_date": primary_rel.evidence_date,
                "affected_products": buyer_products,
                "demand": {
                    "quantity": demand_qty,
                    "unit": expected_unit if demand_qty is not None else None,
                    "period": sim_period if demand_qty is not None else None,
                    "provenance": demand_provenance,
                },
                "inventory": {
                    "usable_physical_quantity": inv_available_qty,
                    "applied_quantity": inv_applied,
                    "unit": expected_unit if inv_available_qty is not None else None,
                    "period": sim_period if inv_available_qty is not None else None,
                    "availability_status": phys_inv.availability_status,
                    "provenance": inv_provenance,
                    "excluded_financial_balance_sheet_records": phys_inv.excluded_financial_records,
                },
                "alternative_allocations": allocations,
                "total_alternative_allocated": round(alt_allocated_total, 4),
                "residual_unmet_demand": round(residual_shortage, 4) if residual_shortage is not None else None,
                "unmet_demand_pct": (
                    round((residual_shortage / demand_qty) * 100.0, 2)
                    if residual_shortage is not None and demand_qty and demand_qty > 0
                    else None
                ),
                "shortage_status": shortage_status,
                "assessed_alternatives": alt_preview,
                "notes": buyer_notes,
            }
        )

    # Summarize unique alternative supplier candidates across all affected buyers
    alt_pool_summary: List[Dict[str, Any]] = []
    for (bid, sid), aa in sorted(all_alternative_assessments.items()):
        alt_pool_summary.append(
            {
                "buyer_company_id": bid,
                "candidate_supplier_id": sid,
                "candidate_supplier_name": aa.candidate_supplier_name,
                "eligibility": aa.eligibility,
                "component_category_compatible": aa.component_category_compatible,
                "technical_spec_compatible": aa.technical_spec_compatible,
                "manufacturer_capability_status": aa.manufacturer_capability_status,
                "qualification_status": aa.qualification_status,
                "has_manufacturing_facility": aa.has_manufacturing_facility,
                "headquarters_only": aa.headquarters_only,
                "capacity_availability": aa.capacity_availability,
                "capacity_value": aa.capacity_value,
                "capacity_unit": aa.capacity_unit,
                "remaining_pool_capacity": round(supplier_remaining_cap.get(sid, 0.0), 4),
                "reasons": aa.reasons,
            }
        )

    return {
        "phase": "O3",
        "mode": request.mode,
        "period": sim_period,
        "scenario_consistency_valid": consistency_report.is_valid,
        "disruption_target": {
            "industry": comp.industry,
            "disrupted_supplier_id": supplier.company_id,
            "disrupted_supplier_name": supplier.official_name,
            "disrupted_facility_id": facility.facility_id if facility else None,
            "disrupted_facility_role": facility.facility_role if facility else None,
            "disrupted_facility_manufacturing_capable": facility.is_manufacturing_capable if facility else None,
            "component_id": comp.component_id,
            "component_name": comp.component_name,
            "unit": comp.unit_of_measure,
            "product_id": prod.product_id if prod else None,
            "product_name": prod.product_name if prod else None,
            "required_spec_keywords": list(request.required_spec_keywords),
            "resolution_notes": resolution_notes,
        },
        "disrupted_supplier_baseline": {
            "real_disclosed_capacity": disrupted_real_cap_val,
            "real_capacity_status": "known" if disrupted_real_cap_val is not None else "unknown",
            "scenario_assumed_capacity": disrupted_scen_cap_val if is_scenario else None,
            "scenario_assumed_lead_time_days": disrupted_scen_lead_time if is_scenario else None,
            "unit": expected_unit,
            "period": sim_period,
        },
        "totals_actual_evidence": {
            "affected_buyer_count": total_real_disclosed_links + total_candidate_links,
            "disclosed_or_verified_relationships": total_real_disclosed_links,
            "candidate_relationships_unverified": total_candidate_links,
            "formulation_composition_references": len(formulation_dependencies),
            "excluded_financial_balance_sheet_records": excluded_financial_total,
            "verified_physical_inventory_quantity": None,
            "verified_supplier_capacity_available": False,
            "physical_shortage_calculable_from_real_data_only": False,
        },
        "totals_scenario_stress_test": (
            {
                "scenario_data_available_for_target": bool(
                    disrupted_scen_cap_val is not None
                    or total_scenario_links > 0
                    or buyers_with_known_demand > 0
                    or total_scenario_inventory_applied > 0
                ),
                "total_affected_buyers_including_scenario": len(affected_buyers_out),
                "scenario_relationships_used": total_scenario_links,
                "buyers_with_scenario_demand": buyers_with_known_demand,
                "buyers_with_unknown_demand": buyers_with_unknown_demand,
                "total_scenario_demand": round(total_scenario_demand, 4),
                "total_scenario_inventory_applied": round(total_scenario_inventory_applied, 4),
                "total_alternative_capacity_allocated": round(total_alternative_allocated, 4),
                "total_residual_unmet_demand": round(total_scenario_residual_shortage, 4),
                "unit": expected_unit,
                "period": sim_period,
                "provenance_label": "SCENARIO_STRESS_TEST_HYPOTHETICAL_ASSUMPTIONS",
            }
            if is_scenario
            else None
        ),
        "affected_buyers": affected_buyers_out,
        "formulation_dependencies": formulation_dependencies,
        "alternative_suppliers_assessed": alt_pool_summary,
        "scientific_constraints_enforced": [
            "No financial balance-sheet USD inventory entered physical stock calculations.",
            "Corporate headquarters without verified manufacturing facilities were rejected as producers.",
            "Unknown alternative capacities were treated as non-allocatable (0 allocatable), never unlimited.",
            "Candidate structural links remained classified as 'candidate' and were never promoted to 'disclosed'.",
            "Inventory and alternative capacity pools enforced strict per-simulation non-double-counting.",
            "All scenario quantities carry explicit provenance labels and do not represent real-world predictions."
            if is_scenario
            else "Evidence-only mode excluded all scenario datasets and refused to fabricate physical shortages.",
        ],
    }


def run_multi_operational_simulation(
    bundle: OperationalProfileBundle,
    disrupted_supplier_ids: Sequence[str],
    component_ids: Optional[Sequence[str]] = None,
    mode: SimulationMode = "evidence_only",
    period: Optional[str] = None,
    required_spec_keywords: Tuple[str, ...] = (),
    include_candidate_relationships: bool = True,
    allow_conditional_alternatives: bool = False,
    precomputed_consistency: Optional[ScenarioConsistencyReport] = None,
) -> Dict[str, Any]:
    """
    Simulate simultaneous failure of one or more suppliers across one or more components.

    Enforces strict cross-supplier exclusion (no disrupted supplier acts as an alternative),
    prevents double-counting of buyer demand or physical inventory when two failed suppliers
    affect the same (buyer_id, component_id), and pools alternative capacity deterministically.
    """
    sup_ids = sorted({s.strip().lower() for s in disrupted_supplier_ids if s and s.strip()})
    if not sup_ids:
        raise ValueError("At least one disrupted_supplier_id must be provided.")

    comp_map = {c.company_id: c for c in bundle.companies}
    component_map = {c.component_id: c for c in bundle.components}
    for sid in sup_ids:
        if sid not in comp_map:
            raise KeyError(f"Unknown disrupted_supplier_id '{sid}'.")

    sim_period = period.strip() if period else "2026"
    if validate_period(sim_period) is None:
        raise ValueError(f"Invalid simulation period '{period}'.")

    is_scenario = mode == "scenario_stress_test"
    if precomputed_consistency is not None:
        consistency_report = precomputed_consistency
        if is_scenario and not consistency_report.is_valid:
            raise ScenarioConsistencyError("; ".join(consistency_report.errors))
    else:
        consistency_report = validate_scenario_consistency(
            companies=bundle.companies,
            products=bundle.products,
            components=bundle.components,
            bom_items=bundle.bom_items,
            real_relationships=bundle.relationships,
            scenario_relationships=bundle.scenario_relationships,
            scenario_capabilities=bundle.scenario_capabilities,
            scenario_inventories=bundle.scenario_inventories,
            scenario_requirements=bundle.scenario_requirements,
            strict=is_scenario,
        )

    # Resolve target component IDs either explicitly or from all capabilities & relationships of disrupted suppliers
    if component_ids is not None:
        target_cids = sorted({cid.strip().lower() for cid in component_ids if cid and cid.strip()})
        if not target_cids:
            raise ValueError("component_ids cannot be empty when explicitly specified.")
        for cid in target_cids:
            if cid not in component_map:
                raise KeyError(f"Unknown component_id '{cid}'.")
    else:
        discovered_cids: Set[str] = set()
        active_rels = list(bundle.relationships) + (list(bundle.scenario_relationships) if is_scenario else [])
        active_caps = list(bundle.capabilities) + (list(bundle.scenario_capabilities) if is_scenario else [])
        for r in active_rels:
            if r.supplier_id in sup_ids and r.component_id:
                discovered_cids.add(r.component_id)
        for c in active_caps:
            if c.company_id in sup_ids and c.component_id:
                discovered_cids.add(c.component_id)
        target_cids = sorted(discovered_cids)
        if not target_cids:
            raise ValueError(
                f"No component capabilities or component-specific links found for suppliers {sup_ids}; "
                f"specify component_ids explicitly."
            )

    component_results: List[Dict[str, Any]] = []
    seen_buyer_comp_pairs: Set[Tuple[str, str]] = set()
    shared_cap_pool: Dict[Tuple[str, str], float] = {}
    shared_inv_pool: Set[Tuple[str, str]] = set()
    real_impacted_pairs = 0
    real_disclosed_pairs = 0
    candidate_pairs = 0
    scenario_only_pairs = 0
    excluded_fin_total = 0

    shared_compat_indexes = build_compatibility_indexes(
        companies=bundle.companies,
        facilities=bundle.facilities,
        products=bundle.products,
        components=bundle.components,
        bom_items=bundle.bom_items,
        capabilities=list(bundle.capabilities) + (list(bundle.scenario_capabilities) if is_scenario else []),
        relationships=list(bundle.relationships) + (list(bundle.scenario_relationships) if is_scenario else []),
        inventories=list(bundle.inventories) + (list(bundle.scenario_inventories) if is_scenario else []),
        include_scenario=is_scenario,
    )

    for cid in target_cids:
        comp_obj = component_map[cid]
        relevant_sups = [
            s
            for s in sup_ids
            if comp_map[s].industry == comp_obj.industry
            or any(r.supplier_id == s and r.component_id == cid for r in bundle.relationships + (bundle.scenario_relationships if is_scenario else []))
            or any(c.company_id == s and c.component_id == cid for c in bundle.capabilities + (bundle.scenario_capabilities if is_scenario else []))
        ]
        if not relevant_sups:
            continue

        comp_buyers_accum: List[Dict[str, Any]] = []
        already_seen_buyers_for_cid: Set[str] = set()
        for sup in relevant_sups:
            other_sups = tuple(s for s in sup_ids if s != sup)
            res = run_operational_simulation(
                bundle,
                OperationalSimulationRequest(
                    industry=comp_obj.industry,
                    disrupted_supplier_id=sup,
                    component_id=cid,
                    mode=mode,
                    period=sim_period,
                    required_spec_keywords=required_spec_keywords,
                    include_candidate_relationships=include_candidate_relationships,
                    allow_conditional_alternatives=allow_conditional_alternatives,
                    additional_excluded_suppliers=other_sups,
                ),
                precomputed_consistency=consistency_report,
                _shared_cap_pool=shared_cap_pool,
                _shared_consumed_inv=shared_inv_pool,
                _skip_buyers=already_seen_buyers_for_cid,
                _precomputed_compat_indexes=shared_compat_indexes,
            )
            excluded_fin_total += int(res["totals_actual_evidence"]["excluded_financial_balance_sheet_records"])

            for b in res["affected_buyers"]:
                bid = b["buyer_company_id"]
                already_seen_buyers_for_cid.add(bid)
                comp_buyers_accum.append(b)
                seen_buyer_comp_pairs.add((bid, cid))

                ev_status = b["relationship_evidence_status"]
                if ev_status in {"verified", "disclosed"}:
                    real_disclosed_pairs += 1
                    real_impacted_pairs += 1
                elif ev_status == "candidate":
                    candidate_pairs += 1
                    real_impacted_pairs += 1
                elif ev_status == "scenario-only":
                    scenario_only_pairs += 1

        # Recompute scenario totals over deduplicated buyer impacts for cid
        dedup_demand = sum(float(b["demand"]["quantity"] or 0.0) for b in comp_buyers_accum if b["demand"]["quantity"] is not None)
        dedup_inv = sum(float(b["inventory"]["applied_quantity"] or 0.0) for b in comp_buyers_accum if b["inventory"]["applied_quantity"] is not None)
        dedup_alt = sum(float(b["total_alternative_allocated"]) for b in comp_buyers_accum)
        dedup_res = sum(float(b["residual_unmet_demand"] or 0.0) for b in comp_buyers_accum if b["residual_unmet_demand"] is not None)

        component_results.append(
            {
                "component_id": cid,
                "component_name": comp_obj.component_name,
                "industry": comp_obj.industry,
                "unit": comp_obj.unit_of_measure,
                "period": sim_period,
                "disrupted_suppliers_for_component": relevant_sups,
                "affected_buyers": comp_buyers_accum,
                "totals_scenario_component": (
                    {
                        "total_scenario_demand": round(dedup_demand, 4),
                        "total_scenario_inventory_applied": round(dedup_inv, 4),
                        "total_alternative_capacity_allocated": round(dedup_alt, 4),
                        "total_residual_unmet_demand": round(dedup_res, 4),
                        "unit": comp_obj.unit_of_measure,
                    }
                    if is_scenario
                    else None
                ),
            }
        )

    return {
        "phase": "O5_MULTI",
        "mode": mode,
        "period": sim_period,
        "disrupted_supplier_ids": sup_ids,
        "component_ids": [r["component_id"] for r in component_results],
        "scenario_consistency_valid": consistency_report.is_valid,
        "totals_actual_evidence": {
            "affected_buyer_component_pairs": real_impacted_pairs,
            "disclosed_or_verified_pairs": real_disclosed_pairs,
            "candidate_pairs_unverified": candidate_pairs,
            "excluded_financial_balance_sheet_records": excluded_fin_total,
            "physical_shortage_calculable_from_real_data_only": False,
        },
        "totals_scenario_stress_test": (
            {
                "total_affected_buyer_component_pairs_including_scenario": len(seen_buyer_comp_pairs),
                "scenario_only_pairs": scenario_only_pairs,
                "component_count": len(component_results),
                "provenance_label": "SCENARIO_STRESS_TEST_HYPOTHETICAL_ASSUMPTIONS",
            }
            if is_scenario
            else None
        ),
        "component_impacts": component_results,
    }
