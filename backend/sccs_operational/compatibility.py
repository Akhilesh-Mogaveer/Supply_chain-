"""
Phase O2 Alternative Supplier Compatibility & Physical Stock Guard Foundation.

Evaluates alternative supplier candidates strictly across:
  1. Component / category compatibility
  2. Technical specification compatibility
  3. Manufacturer capability
  4. Qualification status (verified/disclosed vs candidate vs unqualified)
  5. Facility manufacturing readiness (headquarters_legal cannot count as a factory)
  6. Capacity & physical inventory availability (unknown capacity NEVER becomes unlimited;
     financial balance-sheet USD balances NEVER enter physical stock arithmetic)
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Optional, Sequence

from sccs_operational.schemas import (
    CompanyRecord,
    CompatibilityStatus,
    ComponentRecord,
    FacilityRecord,
    InventoryRecord,
    ProductBomItemRecord,
    ProductRecord,
    SupplierCapabilityRecord,
    SupplyRelationshipRecord,
)


@dataclass
class PhysicalInventoryQueryResult:
    """Result of physical inventory aggregation strictly excluding USD financial disclosures."""

    company_id: str
    item_id: Optional[str]
    physical_quantity: Optional[float]
    unit: Optional[str]
    availability_status: str  # "available", "unknown", "scenario_available"
    excluded_financial_records: int
    excluded_scenario_records: int
    notes: List[str] = field(default_factory=list)


def evaluate_physical_inventory(
    company_id: str,
    inventories: Sequence[InventoryRecord],
    item_id: Optional[str] = None,
    include_scenario: bool = False,
) -> PhysicalInventoryQueryResult:
    """
    Aggregate usable physical inventory for a company/item while strictly excluding
    company-level financial balance-sheet (`USD`) disclosures and respecting `include_scenario`.
    """
    cid = company_id.strip().lower()
    target_item = item_id.strip().lower() if item_id else None

    excluded_financial = 0
    excluded_scenario = 0
    usable_rows: List[InventoryRecord] = []
    seen_inv_ids: set[str] = set()
    notes: List[str] = []

    for inv in inventories:
        if inv.inventory_id in seen_inv_ids:
            continue
        seen_inv_ids.add(inv.inventory_id)
        if inv.company_id != cid:
            continue
        if inv.inventory_class == "financial_balance_sheet" or (inv.unit or "").upper() == "USD":
            excluded_financial += 1
            continue
        if inv.inventory_class == "scenario_physical_stock" and not include_scenario:
            excluded_scenario += 1
            continue
        if target_item and inv.item_id != target_item:
            continue
        if not inv.usable_for_physical_stock or inv.quantity_or_value is None:
            continue
        usable_rows.append(inv)

    if excluded_financial > 0:
        notes.append(
            f"Excluded {excluded_financial} financial_balance_sheet (USD) record(s) from physical stock calculation."
        )
    if excluded_scenario > 0:
        notes.append(
            f"Excluded {excluded_scenario} scenario_physical_stock record(s) because include_scenario=False."
        )

    if not usable_rows:
        return PhysicalInventoryQueryResult(
            company_id=cid,
            item_id=target_item,
            physical_quantity=None,
            unit=None,
            availability_status="unknown",
            excluded_financial_records=excluded_financial,
            excluded_scenario_records=excluded_scenario,
            notes=notes + ["No verified/disclosed physical component stock recorded."],
        )

    units = {r.unit for r in usable_rows if r.unit}
    if len(units) > 1:
        return PhysicalInventoryQueryResult(
            company_id=cid,
            item_id=target_item,
            physical_quantity=None,
            unit=None,
            availability_status="unknown",
            excluded_financial_records=excluded_financial,
            excluded_scenario_records=excluded_scenario,
            notes=notes + [f"Cannot aggregate incompatible physical units: {sorted(units)}."],
        )

    is_scen = any(r.inventory_class == "scenario_physical_stock" for r in usable_rows)
    total_qty = sum(float(r.quantity_or_value or 0.0) for r in usable_rows)
    return PhysicalInventoryQueryResult(
        company_id=cid,
        item_id=target_item,
        physical_quantity=total_qty,
        unit=next(iter(units), None),
        availability_status="scenario_available" if is_scen else "available",
        excluded_financial_records=excluded_financial,
        excluded_scenario_records=excluded_scenario,
        notes=notes,
    )


@dataclass
class AlternativeSupplierAssessment:
    """Multi-dimensional compatibility and eligibility report for one candidate alternative supplier."""

    buyer_company_id: str
    candidate_supplier_id: str
    candidate_supplier_name: str
    component_id: str
    eligibility: CompatibilityStatus
    component_category_compatible: bool
    technical_spec_compatible: Optional[bool]
    manufacturer_capability_status: str  # "verified_or_disclosed" | "scenario_only" | "missing"
    qualification_status: str  # "qualified_disclosed" | "candidate_unverified" | "unqualified"
    has_manufacturing_facility: bool
    manufacturing_facility_count: int
    headquarters_only: bool
    capacity_availability: str  # "known" | "scenario" | "unknown"
    capacity_value: Optional[float]
    capacity_unit: Optional[str]
    physical_inventory_status: str
    reasons: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, object]:
        return {
            "buyer_company_id": self.buyer_company_id,
            "candidate_supplier_id": self.candidate_supplier_id,
            "candidate_supplier_name": self.candidate_supplier_name,
            "component_id": self.component_id,
            "eligibility": self.eligibility,
            "component_category_compatible": self.component_category_compatible,
            "technical_spec_compatible": self.technical_spec_compatible,
            "manufacturer_capability_status": self.manufacturer_capability_status,
            "qualification_status": self.qualification_status,
            "has_manufacturing_facility": self.has_manufacturing_facility,
            "manufacturing_facility_count": self.manufacturing_facility_count,
            "headquarters_only": self.headquarters_only,
            "capacity_availability": self.capacity_availability,
            "capacity_value": self.capacity_value,
            "capacity_unit": self.capacity_unit,
            "physical_inventory_status": self.physical_inventory_status,
            "reasons": self.reasons,
        }


def build_compatibility_indexes(
    companies: Sequence[CompanyRecord],
    facilities: Sequence[FacilityRecord],
    products: Sequence[ProductRecord],
    components: Sequence[ComponentRecord],
    bom_items: Sequence[ProductBomItemRecord],
    capabilities: Sequence[SupplierCapabilityRecord],
    relationships: Sequence[SupplyRelationshipRecord],
    inventories: Sequence[InventoryRecord],
    include_scenario: bool = False,
) -> Dict[str, object]:
    """Pre-index compatibility tables by company/component keys for O(1) per-buyer lookups."""
    facs_by_co: Dict[str, List[FacilityRecord]] = {}
    for f in facilities:
        facs_by_co.setdefault(f.company_id, []).append(f)

    caps_by_co: Dict[str, List[SupplierCapabilityRecord]] = {}
    caps_by_co_comp: Dict[tuple[str, str], List[SupplierCapabilityRecord]] = {}
    for cap in capabilities:
        if include_scenario or cap.evidence_status != "scenario-only":
            caps_by_co.setdefault(cap.company_id, []).append(cap)
            if cap.component_id:
                caps_by_co_comp.setdefault((cap.company_id, cap.component_id), []).append(cap)

    rels_by_sup_comp: Dict[tuple[str, str], List[SupplyRelationshipRecord]] = {}
    rels_by_sup_cust: Dict[tuple[str, str], List[SupplyRelationshipRecord]] = {}
    for rel in relationships:
        if include_scenario or rel.evidence_status != "scenario-only":
            if rel.component_id:
                rels_by_sup_comp.setdefault((rel.supplier_id, rel.component_id), []).append(rel)
            rels_by_sup_cust.setdefault((rel.supplier_id, rel.customer_id), []).append(rel)

    prods_by_co: Dict[str, List[ProductRecord]] = {}
    for p in products:
        prods_by_co.setdefault(p.company_id, []).append(p)

    boms_by_co_comp: Dict[tuple[str, str], List[ProductBomItemRecord]] = {}
    for b in bom_items:
        if b.bom_type == "manufacturing_procurement_bom":
            boms_by_co_comp.setdefault((b.company_id, b.component_id), []).append(b)

    invs_by_co: Dict[str, List[InventoryRecord]] = {}
    for inv in inventories:
        invs_by_co.setdefault(inv.company_id, []).append(inv)

    company_map = {c.company_id: c for c in companies}
    mfg_facs_by_co: Dict[str, List[FacilityRecord]] = {
        sid: [f for f in flist if f.is_manufacturing_capable and f.facility_role != "headquarters_legal"]
        for sid, flist in facs_by_co.items()
    }
    role_prod_text_by_co: Dict[str, str] = {
        co.company_id: (co.business_role + " " + " ".join(p.product_name for p in prods_by_co.get(co.company_id, ()))).lower()
        for co in companies
    }
    spec_text_by_co: Dict[str, str] = {}
    boms_by_co: Dict[str, List[ProductBomItemRecord]] = {}
    for (b_cid, _), blist in boms_by_co_comp.items():
        boms_by_co.setdefault(b_cid, []).extend(blist)
    for co in companies:
        cid = co.company_id
        spec_text_by_co[cid] = " ".join(
            [
                co.business_role,
                " ".join(cap.capability_type for cap in caps_by_co.get(cid, ())),
                " ".join(p.product_name for p in prods_by_co.get(cid, ())),
                " ".join(b.technical_spec or "" for b in boms_by_co.get(cid, ())),
            ]
        ).lower()

    return {
        "comp_map": {c.component_id: c for c in components},
        "company_map": company_map,
        "facs_by_co": facs_by_co,
        "mfg_facs_by_co": mfg_facs_by_co,
        "caps_by_co": caps_by_co,
        "caps_by_co_comp": caps_by_co_comp,
        "rels_by_sup_comp": rels_by_sup_comp,
        "rels_by_sup_cust": rels_by_sup_cust,
        "prods_by_co": prods_by_co,
        "boms_by_co_comp": boms_by_co_comp,
        "invs_by_co": invs_by_co,
        "role_prod_text_by_co": role_prod_text_by_co,
        "spec_text_by_co": spec_text_by_co,
        "phys_inv_cache": {},
        "sup_base_cache": {},
    }


def assess_alternative_suppliers(
    buyer_company_id: str,
    component_id: str,
    companies: Sequence[CompanyRecord],
    facilities: Sequence[FacilityRecord],
    products: Sequence[ProductRecord],
    components: Sequence[ComponentRecord],
    bom_items: Sequence[ProductBomItemRecord],
    capabilities: Sequence[SupplierCapabilityRecord],
    relationships: Sequence[SupplyRelationshipRecord],
    inventories: Sequence[InventoryRecord],
    disrupted_supplier_id: Optional[str] = None,
    required_spec_keywords: Sequence[str] = (),
    include_scenario: bool = False,
    _indexes: Optional[Dict[str, object]] = None,
) -> List[AlternativeSupplierAssessment]:
    """
    Evaluate all candidate suppliers for `buyer_company_id` needing `component_id`.
    Does not fabricate capability or treat `unknown` capacity as unlimited.
    """
    buyer_id = buyer_company_id.strip().lower()
    comp_id = component_id.strip().lower()
    excluded = {buyer_id}
    if disrupted_supplier_id:
        excluded.add(disrupted_supplier_id.strip().lower())

    idx = _indexes or build_compatibility_indexes(
        companies=companies,
        facilities=facilities,
        products=products,
        components=components,
        bom_items=bom_items,
        capabilities=capabilities,
        relationships=relationships,
        inventories=inventories,
        include_scenario=include_scenario,
    )
    comp_map: Dict[str, ComponentRecord] = idx["comp_map"]  # type: ignore[assignment]
    target_comp = comp_map.get(comp_id)
    if target_comp is None:
        raise KeyError(f"Unknown component_id '{component_id}'.")

    company_map: Dict[str, CompanyRecord] = idx["company_map"]  # type: ignore[assignment]
    facs_by_co: Dict[str, List[FacilityRecord]] = idx["facs_by_co"]  # type: ignore[assignment]
    mfg_facs_by_co: Dict[str, List[FacilityRecord]] = idx["mfg_facs_by_co"]  # type: ignore[assignment]
    caps_by_co_comp: Dict[tuple[str, str], List[SupplierCapabilityRecord]] = idx["caps_by_co_comp"]  # type: ignore[assignment]
    rels_by_sup_comp: Dict[tuple[str, str], List[SupplyRelationshipRecord]] = idx["rels_by_sup_comp"]  # type: ignore[assignment]
    rels_by_sup_cust: Dict[tuple[str, str], List[SupplyRelationshipRecord]] = idx["rels_by_sup_cust"]  # type: ignore[assignment]
    boms_by_co_comp: Dict[tuple[str, str], List[ProductBomItemRecord]] = idx["boms_by_co_comp"]  # type: ignore[assignment]
    invs_by_co: Dict[str, List[InventoryRecord]] = idx["invs_by_co"]  # type: ignore[assignment]
    role_prod_text_by_co: Dict[str, str] = idx["role_prod_text_by_co"]  # type: ignore[assignment]
    spec_text_by_co: Dict[str, str] = idx["spec_text_by_co"]  # type: ignore[assignment]
    phys_inv_cache: Dict[tuple[str, str], PhysicalInventoryQueryResult] = idx["phys_inv_cache"]  # type: ignore[assignment]
    sup_base_cache: Dict[tuple[str, tuple[str, ...]], List[tuple[Any, ...]]] = idx.setdefault("sup_base_cache", {})  # type: ignore[assignment]

    req_kws = tuple(k.strip().lower() for k in required_spec_keywords if k.strip())
    base_cache_key = (comp_id, req_kws)
    base_rows = sup_base_cache.get(base_cache_key)
    if base_rows is None:
        comp_tokens = [tok for tok in comp_id.replace("comp_", "").split("_") if len(tok) >= 3]
        base_rows = []
        for cand in companies:
            sid = cand.company_id
            base_reasons: List[str] = []

            # 1. Facility manufacturing check (headquarters_legal NEVER counts as manufacturing)
            cand_facs = facs_by_co.get(sid, ())
            mfg_facs = mfg_facs_by_co.get(sid, ())
            has_mfg = len(mfg_facs) > 0
            mfg_count = len(mfg_facs)
            hq_only = len(cand_facs) > 0 and not has_mfg
            cand_facs_empty = not cand_facs
            if has_mfg:
                base_reasons.append(f"Verified manufacturing/processing facility presence ({mfg_count} site(s)).")
            elif hq_only:
                base_reasons.append("Headquarters/legal address only; no verified manufacturing facility.")
            else:
                base_reasons.append("No facility records available.")

            # 2. Capability & component/category compatibility
            exact_caps = caps_by_co_comp.get((sid, comp_id), ())
            rel_for_comp = rels_by_sup_comp.get((sid, comp_id), ())
            cand_boms = boms_by_co_comp.get((sid, comp_id), ())

            same_industry = cand.industry == target_comp.industry
            produces_exact = bool(exact_caps or rel_for_comp or cand_boms)
            category_match = produces_exact or (
                same_industry
                and any(tok in role_prod_text_by_co[sid] for tok in comp_tokens)
            )
            if produces_exact:
                base_reasons.append(f"Direct evidence of component/capability alignment for '{target_comp.component_name}'.")
            elif category_match:
                base_reasons.append(
                    f"Same industry ('{cand.industry}') with related product scope, but lacks verified SKU match for '{target_comp.component_name}'."
                )
            else:
                base_reasons.append(
                    f"Ineligible category/product mismatch for '{target_comp.component_name}' ({cand.industry} / {cand.business_role})."
                )

            # 3. Technical specification compatibility (evaluated strictly against candidate evidence)
            if not req_kws:
                spec_compat: Optional[bool] = True if produces_exact else None
            else:
                spec_text = spec_text_by_co[sid]
                matched_kws = [kw for kw in req_kws if kw in spec_text]
                spec_compat = len(matched_kws) == len(req_kws)
                if spec_compat:
                    base_reasons.append(f"Technical specifications matched: {', '.join(required_spec_keywords)}.")
                else:
                    missing_kws = [kw for kw in req_kws if kw not in matched_kws]
                    base_reasons.append(f"Missing/unverified technical specifications: {', '.join(missing_kws)}.")

            # 4. Manufacturer capability status
            real_exact_caps = [cap for cap in exact_caps if cap.evidence_status in {"verified", "disclosed"}]
            if real_exact_caps:
                mfg_cap_status = "verified_or_disclosed"
            elif any(cap.evidence_status == "scenario-only" for cap in exact_caps):
                mfg_cap_status = "scenario_only"
            else:
                mfg_cap_status = "missing"

            # 6. Capacity availability (never assume unknown == unlimited)
            known_caps = [
                cap
                for cap in exact_caps
                if cap.measurement_status in {"verified", "disclosed"} and cap.annual_capacity_value is not None
            ]
            scen_caps = [
                cap
                for cap in exact_caps
                if cap.measurement_status == "scenario" and cap.annual_capacity_value is not None
            ]
            if known_caps:
                cap_avail = "known"
                cap_val: Optional[float] = sum(float(c.annual_capacity_value or 0.0) for c in known_caps)
                cap_unit: Optional[str] = known_caps[0].capacity_unit
                cap_reason = f"Disclosed annual capacity: {cap_val} {cap_unit}."
            elif scen_caps and include_scenario:
                cap_avail = "scenario"
                cap_val = sum(float(c.annual_capacity_value or 0.0) for c in scen_caps)
                cap_unit = scen_caps[0].capacity_unit
                cap_reason = f"Scenario-only assumed capacity: {cap_val} {cap_unit} (not verified real data)."
            else:
                cap_avail = "unknown"
                cap_val = None
                cap_unit = None
                cap_reason = "Capacity is unknown (not assumed unlimited)."

            phys_key = (sid, comp_id)
            phys_inv = phys_inv_cache.get(phys_key)
            if phys_inv is None:
                phys_inv = evaluate_physical_inventory(
                    sid, invs_by_co.get(sid, ()), item_id=comp_id, include_scenario=include_scenario
                )
                phys_inv_cache[phys_key] = phys_inv

            base_rows.append((
                sid,
                cand.official_name,
                tuple(base_reasons),
                category_match,
                spec_compat,
                produces_exact,
                mfg_cap_status,
                has_mfg,
                mfg_count,
                hq_only,
                cand_facs_empty,
                cap_avail,
                cap_val,
                cap_unit,
                cap_reason,
                phys_inv.availability_status,
            ))
        sup_base_cache[base_cache_key] = base_rows

    results: List[AlternativeSupplierAssessment] = []
    for (
        sid,
        official_name,
        base_reasons_t,
        category_match,
        spec_compat,
        produces_exact,
        mfg_cap_status,
        has_mfg,
        mfg_count,
        hq_only,
        cand_facs_empty,
        cap_avail,
        cap_val,
        cap_unit,
        cap_reason,
        phys_status,
    ) in base_rows:
        if sid in excluded:
            continue

        rel_with_buyer = rels_by_sup_cust.get((sid, buyer_id), ())

        # 5. Qualification status
        verified_buyer_rels = False
        candidate_buyer_rels = False
        for r in rel_with_buyer:
            if r.evidence_status in {"verified", "disclosed"} and (r.component_id in {None, comp_id}):
                verified_buyer_rels = True
                break
            elif r.evidence_status == "candidate":
                candidate_buyer_rels = True

        if verified_buyer_rels:
            qual_status = "qualified_disclosed"
            qual_reason = f"Disclosed/verified supply link exists with buyer '{buyer_id}'."
        elif candidate_buyer_rels:
            qual_status = "candidate_unverified"
            qual_reason = f"Only unverified structural candidate link exists with buyer '{buyer_id}'."
        else:
            qual_status = "unqualified"
            qual_reason = f"No disclosed direct qualification with buyer '{buyer_id}'."

        # Eligibility determination
        if not category_match or hq_only or spec_compat is False:
            eligibility: CompatibilityStatus = "ineligible"
        elif produces_exact and cand_facs_empty:
            # Producer capability/relationship exists, but facility readiness is unknown (0 facility rows recorded)
            eligibility = "unknown"
        elif produces_exact and has_mfg and qual_status == "qualified_disclosed" and cap_avail in {"known", "scenario"}:
            eligibility = "eligible"
        elif produces_exact and has_mfg:
            eligibility = "conditionally_eligible"
        else:
            eligibility = "ineligible"

        results.append(
            AlternativeSupplierAssessment(
                buyer_company_id=buyer_id,
                candidate_supplier_id=sid,
                candidate_supplier_name=official_name,
                component_id=comp_id,
                eligibility=eligibility,
                component_category_compatible=category_match,
                technical_spec_compatible=spec_compat,
                manufacturer_capability_status=mfg_cap_status,
                qualification_status=qual_status,
                has_manufacturing_facility=has_mfg,
                manufacturing_facility_count=mfg_count,
                headquarters_only=hq_only,
                capacity_availability=cap_avail,
                capacity_value=cap_val,
                capacity_unit=cap_unit,
                physical_inventory_status=phys_status,
                reasons=[*base_reasons_t, qual_reason, cap_reason],
            )
        )

    rank_order = {"eligible": 0, "conditionally_eligible": 1, "unknown": 2, "ineligible": 3}
    results.sort(key=lambda r: (rank_order[r.eligibility], not r.has_manufacturing_facility, r.candidate_supplier_id))
    return results
