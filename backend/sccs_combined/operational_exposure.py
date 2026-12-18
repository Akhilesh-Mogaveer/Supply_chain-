"""Read-only operational exposure extractor wrapping `sccs_operational` with strict scenario separation."""

from __future__ import annotations

from collections import defaultdict
from typing import Any, Dict, List, Optional, Set, Tuple

from sccs_combined.schemas import (
    EvidenceProvenanceTier,
    OperationalAlternativeSummary,
    OperationalAvailabilityState,
    OperationalDependencyItem,
    OperationalExposureRecord,
    OperationalScenarioOutcomeDetail,
    OperationalScenarioOutcomesSummary,
    OperationalSourceRecord,
)
from sccs_operational.compatibility import (
    assess_alternative_suppliers,
    build_compatibility_indexes,
    evaluate_physical_inventory,
)
from sccs_operational.profiling import OperationalProfileBundle
from sccs_operational.scenario_validation import (
    ScenarioConsistencyReport,
    validate_scenario_consistency,
)
from sccs_operational.simulator import (
    OperationalSimulationRequest,
    run_operational_simulation,
)


def _compute_provenance_tier(disclosed_or_verified: int, candidate: int) -> EvidenceProvenanceTier:
    if disclosed_or_verified > 0 and candidate > 0:
        return "mixed"
    if disclosed_or_verified > 0:
        return "disclosed"
    if candidate > 0:
        return "candidate"
    return "none"


def extract_operational_exposure_map(
    bundle: OperationalProfileBundle,
    consistency: Optional[ScenarioConsistencyReport] = None,
) -> Tuple[
    Dict[str, OperationalExposureRecord],
    ScenarioConsistencyReport,
    Dict[str, Dict[str, Any]],
]:
    """
    Build per-company `OperationalExposureRecord` map and per-component scenario summary map.

    Real operational evidence (`verified`, `disclosed`, `candidate`) is kept strictly separate
    from `scenario-only` data and scenario stress-test outcomes (`provenance_label='SCENARIO_ONLY'`).
    """
    cons = consistency or validate_scenario_consistency(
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

    comp_lookup = {c.company_id: c for c in bundle.companies}
    component_lookup = {c.component_id: c for c in bundle.components}

    # Pre-index real-only compatibility data (`include_scenario=False`)
    real_indexes = build_compatibility_indexes(
        companies=bundle.companies,
        facilities=bundle.facilities,
        products=bundle.products,
        components=bundle.components,
        bom_items=bundle.bom_items,
        capabilities=bundle.capabilities,
        relationships=bundle.relationships,
        inventories=bundle.inventories,
        include_scenario=False,
    )

    # Index facilities, products, BOMs, capabilities, relationships, demands (ACTUAL ONLY)
    facs_by_co = defaultdict(list)
    for fac in bundle.facilities:
        facs_by_co[fac.company_id].append(fac)

    prods_by_co = defaultdict(list)
    for prod in bundle.products:
        prods_by_co[prod.company_id].append(prod)

    boms_by_co = defaultdict(list)
    for bom in bundle.bom_items:
        boms_by_co[bom.company_id].append(bom)

    caps_by_co = defaultdict(list)
    for cap in bundle.capabilities:
        if cap.evidence_status != "scenario-only":
            caps_by_co[cap.company_id].append(cap)

    reqs_by_co = defaultdict(list)
    for req in bundle.buyer_requirements:
        if req.measurement_status in {"verified", "disclosed"}:
            reqs_by_co[req.buyer_company_id].append(req)

    upstream_rels_by_co = defaultdict(list)
    downstream_rels_by_co = defaultdict(list)
    for rel in bundle.relationships:
        if rel.evidence_status == "scenario-only":
            continue
        upstream_rels_by_co[rel.customer_id].append(rel)
        downstream_rels_by_co[rel.supplier_id].append(rel)

    # Scenario relationship counts tracked separately per company
    scen_rel_count_by_co: Dict[str, int] = defaultdict(int)
    for srel in bundle.scenario_relationships:
        scen_rel_count_by_co[srel.supplier_id] += 1
        scen_rel_count_by_co[srel.customer_id] += 1

    # Run validated scenario stress-test pathways ONCE each (isolated `SCENARIO_ONLY` bucket)
    scenario_details_by_co: Dict[str, List[OperationalScenarioOutcomeDetail]] = defaultdict(list)
    scenario_by_component: Dict[str, Dict[str, Any]] = {}

    unique_valid_pathways: Dict[Tuple[str, str, str], Any] = {}
    for p in cons.pathways:
        if p.component_id and p.period:
            for sup_id in p.supplier_ids:
                key = (sup_id, p.component_id, p.period)
                if key not in unique_valid_pathways:
                    unique_valid_pathways[key] = p

    for (sup_id, comp_id, period), pathway in sorted(unique_valid_pathways.items()):
        try:
            sim_res = run_operational_simulation(
                bundle=bundle,
                request=OperationalSimulationRequest(
                    disrupted_supplier_id=sup_id,
                    component_id=comp_id,
                    mode="scenario_stress_test",
                    period=period,
                    include_candidate_relationships=True,
                    allow_conditional_alternatives=False,
                ),
                precomputed_consistency=cons,
            )
        except Exception:
            continue

        comp_bucket = scenario_by_component.setdefault(
            comp_id,
            {"shortage_observed": False, "max_unmet_demand": 0.0, "pathways": 0},
        )
        comp_bucket["pathways"] += 1

        for buyer_row in sim_res.get("affected_buyers", []):
            bid = buyer_row.get("buyer_company_id")
            if not bid:
                continue
            dem = buyer_row.get("demand", {}) or {}
            inv = buyer_row.get("inventory", {}) or {}
            unmet = buyer_row.get("residual_unmet_demand")
            unmet_pct = buyer_row.get("unmet_demand_pct")
            shortage_status = str(buyer_row.get("shortage_status", "unknown"))
            has_shortage = bool(unmet is not None and float(unmet) > 0.0)
            if has_shortage:
                comp_bucket["shortage_observed"] = True
                comp_bucket["max_unmet_demand"] = max(
                    float(comp_bucket["max_unmet_demand"]),
                    float(unmet),
                )

            buyer_detail = OperationalScenarioOutcomeDetail(
                provenance_label="SCENARIO_ONLY",
                role_in_scenario="affected_buyer",
                disrupted_supplier_id=sup_id,
                buyer_company_id=bid,
                component_id=comp_id,
                period=period,
                demand_quantity=dem.get("quantity"),
                applied_inventory_quantity=inv.get("applied_quantity"),
                alternative_allocated_quantity=buyer_row.get("total_alternative_allocated"),
                residual_unmet_demand=unmet,
                unmet_demand_pct=unmet_pct,
                unit=dem.get("unit"),
                shortage_status=shortage_status,
                has_shortage=has_shortage,
            )
            scenario_details_by_co[bid].append(buyer_detail)

            sup_detail = buyer_detail.model_copy(update={"role_in_scenario": "disrupted_supplier"})
            scenario_details_by_co[sup_id].append(sup_detail)

    exposure_map: Dict[str, OperationalExposureRecord] = {}
    for co in sorted(bundle.companies, key=lambda c: c.company_id):
        cid = co.company_id
        facs = facs_by_co[cid]
        mfg_count = sum(1 for f in facs if f.is_manufacturing_capable)
        hq_count = sum(1 for f in facs if f.facility_role == "headquarters_legal")
        dist_count = sum(1 for f in facs if f.facility_role == "distribution_warehouse")

        co_boms = boms_by_co[cid]
        proc_bom_count = sum(1 for b in co_boms if b.bom_type == "manufacturing_procurement_bom")
        form_bom_count = sum(1 for b in co_boms if b.bom_type == "formulation_composition")

        co_caps = caps_by_co[cid]
        up_rels = upstream_rels_by_co[cid]
        dn_rels = downstream_rels_by_co[cid]
        all_real_rels = up_rels + dn_rels

        disclosed_count = sum(
            1 for r in all_real_rels if r.evidence_status in {"verified", "disclosed"}
        )
        candidate_count = sum(1 for r in all_real_rels if r.evidence_status == "candidate")

        dependencies: List[OperationalDependencyItem] = []
        component_ids_seen: Set[str] = set()
        source_records: List[OperationalSourceRecord] = [
            OperationalSourceRecord(
                table="companies_master.csv",
                record_id=cid,
                evidence_status=co.evidence_status,
                source_id=co.source_id,
                provenance_note=co.public_evidence_summary,
            )
        ]

        for r in up_rels:
            sup_co = comp_lookup.get(r.supplier_id)
            comp_obj = component_lookup.get(r.component_id) if r.component_id else None
            if r.component_id:
                component_ids_seen.add(r.component_id)
            dependencies.append(
                OperationalDependencyItem(
                    relationship_id=r.relationship_id,
                    direction="upstream_supplier",
                    counterparty_id=r.supplier_id,
                    counterparty_name=sup_co.official_name if sup_co else r.supplier_id,
                    component_id=r.component_id,
                    component_name=comp_obj.component_name if comp_obj else None,
                    product_id=r.product_id,
                    relationship_type=r.relationship_type,
                    evidence_status=r.evidence_status,  # verified | disclosed | candidate
                    evidence_url=r.evidence_url,
                    evidence_date=r.evidence_date,
                    source_id=r.source_id,
                    provenance_note=r.provenance_note,
                )
            )
            source_records.append(
                OperationalSourceRecord(
                    table="supply_relationships.csv",
                    record_id=r.relationship_id,
                    evidence_status=r.evidence_status,
                    source_id=r.source_id,
                    provenance_note=r.provenance_note,
                )
            )

        for r in dn_rels:
            cust_co = comp_lookup.get(r.customer_id)
            comp_obj = component_lookup.get(r.component_id) if r.component_id else None
            if r.component_id:
                component_ids_seen.add(r.component_id)
            dependencies.append(
                OperationalDependencyItem(
                    relationship_id=r.relationship_id,
                    direction="downstream_customer",
                    counterparty_id=r.customer_id,
                    counterparty_name=cust_co.official_name if cust_co else r.customer_id,
                    component_id=r.component_id,
                    component_name=comp_obj.component_name if comp_obj else None,
                    product_id=r.product_id,
                    relationship_type=r.relationship_type,
                    evidence_status=r.evidence_status,
                    evidence_url=r.evidence_url,
                    evidence_date=r.evidence_date,
                    source_id=r.source_id,
                    provenance_note=r.provenance_note,
                )
            )
            source_records.append(
                OperationalSourceRecord(
                    table="supply_relationships.csv",
                    record_id=r.relationship_id,
                    evidence_status=r.evidence_status,
                    source_id=r.source_id,
                    provenance_note=r.provenance_note,
                )
            )

        for cap in co_caps:
            if cap.component_id:
                component_ids_seen.add(cap.component_id)
            source_records.append(
                OperationalSourceRecord(
                    table="supplier_capabilities.csv",
                    record_id=cap.capability_id,
                    evidence_status=cap.evidence_status,
                    source_id=cap.source_id,
                    measurement_status=cap.measurement_status,
                )
            )

        for b in co_boms:
            if b.bom_type == "manufacturing_procurement_bom":
                component_ids_seen.add(b.component_id)

        # Evaluate physical inventory without financial USD contamination and without scenario mixing
        phys_inv = evaluate_physical_inventory(
            company_id=cid,
            item_id=None,
            inventories=bundle.inventories,
            include_scenario=False,
        )
        if phys_inv.availability_status == "available":
            inv_state: OperationalAvailabilityState = (
                "known_zero" if (phys_inv.physical_quantity or 0.0) == 0.0 else "known_available"
            )
        elif phys_inv.excluded_financial_records > 0:
            inv_state = "financial_disclosure_only_excluded"
        else:
            inv_state = "unknown"

        known_real_caps = [
            c
            for c in co_caps
            if c.measurement_status in {"verified", "disclosed"} and c.annual_capacity_value is not None
        ]
        if known_real_caps:
            cap_state: OperationalAvailabilityState = "known_available"
        elif co_caps:
            cap_state = "unknown"
        else:
            cap_state = "not_disclosed"

        dem_state: OperationalAvailabilityState = (
            "known_available" if reqs_by_co[cid] else "not_disclosed"
        )

        # Evaluate alternative suppliers for each component where `cid` is an affected buyer
        alt_summaries: List[OperationalAlternativeSummary] = []
        seen_alt_pairs: Set[Tuple[str, str]] = set()
        for r in up_rels:
            if not r.component_id or (r.component_id, r.supplier_id) in seen_alt_pairs:
                continue
            seen_alt_pairs.add((r.component_id, r.supplier_id))
            comp_obj = component_lookup.get(r.component_id)
            if not comp_obj:
                continue
            assessments = assess_alternative_suppliers(
                buyer_company_id=cid,
                component_id=r.component_id,
                companies=bundle.companies,
                facilities=bundle.facilities,
                products=bundle.products,
                components=bundle.components,
                bom_items=bundle.bom_items,
                capabilities=bundle.capabilities,
                relationships=bundle.relationships,
                inventories=bundle.inventories,
                disrupted_supplier_id=r.supplier_id,
                include_scenario=False,
                _indexes=real_indexes,
            )
            relevant = [
                aa
                for aa in assessments
                if aa.eligibility != "ineligible"
                or aa.manufacturer_capability_status != "missing"
                or aa.component_category_compatible
            ]
            elig = sum(1 for aa in relevant if aa.eligibility == "eligible")
            cond = sum(1 for aa in relevant if aa.eligibility == "conditionally_eligible")
            inelig = sum(1 for aa in relevant if aa.eligibility in {"ineligible", "unknown"})
            known_cap_alt = any(
                aa.eligibility == "eligible" and aa.capacity_availability == "known"
                for aa in relevant
            )
            alt_summaries.append(
                OperationalAlternativeSummary(
                    component_id=r.component_id,
                    component_name=comp_obj.component_name,
                    as_buyer_id=cid,
                    disrupted_supplier_id=r.supplier_id,
                    eligible_qualified_count=elig,
                    conditionally_eligible_count=cond,
                    ineligible_or_unknown_count=inelig,
                    has_known_capacity_alternative=known_cap_alt,
                    limited_qualified_alternatives=(elig == 0),
                )
            )

        scen_details = scenario_details_by_co.get(cid, [])
        unmet_vals = [
            float(d.residual_unmet_demand)
            for d in scen_details
            if d.residual_unmet_demand is not None and float(d.residual_unmet_demand) > 0.0
        ]
        scen_summary = OperationalScenarioOutcomesSummary(
            provenance_label="SCENARIO_ONLY",
            scenario_only_relationships_count=int(scen_rel_count_by_co.get(cid, 0)),
            scenarios_evaluated=len(scen_details),
            has_scenario_shortage=bool(unmet_vals),
            max_scenario_unmet_demand=round(max(unmet_vals), 4) if unmet_vals else None,
            details=scen_details,
        )

        # Real operational exposure requires real supply relationships or disclosed component capabilities
        has_real_op_exp = bool(len(all_real_rels) > 0 or len(co_caps) > 0)

        exposure_map[cid] = OperationalExposureRecord(
            company_id=cid,
            official_name=co.official_name,
            industry=co.industry,
            business_role=co.business_role,
            country=co.country,
            product_count=len(prods_by_co[cid]),
            component_dependency_ids=sorted(component_ids_seen),
            procurement_bom_count=proc_bom_count,
            formulation_bom_count=form_bom_count,
            disclosed_or_verified_relationships_count=disclosed_count,
            candidate_relationships_count=candidate_count,
            upstream_dependencies_count=len(up_rels),
            downstream_dependencies_count=len(dn_rels),
            relationship_evidence_tier=_compute_provenance_tier(disclosed_count, candidate_count),
            disclosed_capabilities_count=len(co_caps),
            manufacturing_facility_count=mfg_count,
            headquarters_facility_count=hq_count,
            distribution_facility_count=dist_count,
            has_manufacturing_evidence=(mfg_count > 0),
            physical_inventory_availability=inv_state,
            financial_usd_inventory_records_excluded=int(phys_inv.excluded_financial_records),
            supplier_capacity_availability=cap_state,
            buyer_demand_availability=dem_state,
            has_real_operational_exposure=has_real_op_exp,
            dependencies=sorted(dependencies, key=lambda d: (d.direction, d.relationship_id)),
            alternative_summaries=alt_summaries,
            scenario_outcomes=scen_summary,
            source_records=source_records,
        )

    return exposure_map, cons, scenario_by_component
