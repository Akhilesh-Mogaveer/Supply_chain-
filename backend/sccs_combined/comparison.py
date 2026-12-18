"""Deterministic classification and cross-engine comparison logic for SCCS Phase O6."""

from __future__ import annotations

from collections import Counter
from typing import Any, Dict, List, Optional, Sequence, Tuple

from sccs_combined.schemas import (
    CombinedCompanyComparison,
    CombinedCompareResponse,
    CombinedQuestionFlags,
    ComparisonClassification,
    ComponentCombinedExposureItem,
    ComponentLinkedCompany,
    EntityMappingRecord,
    OperationalExposureRecord,
    OperationalSourceRecord,
    StructuralExposureRecord,
    StructuralSourceRecord,
    TraceabilityInfo,
)
from sccs_operational.compatibility import (
    assess_alternative_suppliers,
    build_compatibility_indexes,
)
from sccs_operational.profiling import OperationalProfileBundle


_CENTRAL_CRITICALITY_CATS = {"Critical", "High"}
_CENTRAL_BETWEENNESS_MIN = 0.001
_HIGH_REACH_COUNT_MIN = 15


def classify_combined_exposure(
    mapping: EntityMappingRecord,
    structural: Optional[StructuralExposureRecord],
    operational: Optional[OperationalExposureRecord],
) -> Tuple[ComparisonClassification, str]:
    """
    Deterministically classify structural vs operational exposure using evidence-describing
    categories (no fabricated composite score).
    """
    has_struct_exp = bool(structural is not None and structural.has_structural_exposure)
    has_op_exp = bool(operational is not None and operational.has_real_operational_exposure)

    if mapping.mapping_status in {"ambiguous", "requires_review"}:
        if has_struct_exp:
            return (
                "insufficient_operational_evidence",
                f"Structural graph exposure exists, but operational linkage has mapping status "
                f"'{mapping.mapping_status}' ({mapping.ambiguity_reason or mapping.evidence}); "
                "operational evidence cannot be merged without manual identity verification.",
            )
        if structural is not None and not structural.metrics_available:
            return (
                "insufficient_structural_evidence",
                f"Identity status is '{mapping.mapping_status}' and structural metrics are incomplete "
                f"(missing: {', '.join(structural.missing_metrics)}).",
            )
        return (
            "insufficient_structural_evidence",
            f"Entity linkage requires identity resolution ('{mapping.mapping_status}'): "
            f"{mapping.ambiguity_reason or mapping.evidence}",
        )

    if mapping.mapping_status == "matched":
        if has_struct_exp and has_op_exp:
            tier = operational.relationship_evidence_tier if operational else "none"
            return (
                "structural_and_operational_exposure",
                f"Matched entity exhibits both structural network exposure "
                f"(in={structural.in_degree}, out={structural.out_degree}) and operational "
                f"dependencies/capabilities (evidence tier: {tier}).",
            )
        if has_struct_exp and not has_op_exp:
            return (
                "structural_exposure_only",
                f"Matched entity has structural exposure (in={structural.in_degree}, "
                f"out={structural.out_degree}), while operational pilot audit recorded zero "
                "procurement/capability dependencies.",
            )
        if not has_struct_exp and has_op_exp:
            return (
                "operational_exposure_only",
                "Matched entity is an isolated node with zero recorded structural edges, but has "
                "disclosed/candidate operational supply dependencies or capabilities.",
            )
        if structural is not None and not structural.metrics_available:
            return (
                "insufficient_structural_evidence",
                f"Matched entity has missing structural metrics ({', '.join(structural.missing_metrics)}) "
                "and zero recorded operational dependencies.",
            )
        return (
            "no_detected_exposure_in_available_data",
            "Matched entity has zero recorded structural edges and zero recorded operational supply "
            "dependencies in the current datasets.",
        )

    # mapping.mapping_status == "unmatched"
    if structural is not None and operational is None:
        if has_struct_exp:
            return (
                "insufficient_operational_evidence",
                f"Entity has structural network exposure (in={structural.in_degree}, "
                f"out={structural.out_degree}), but is outside the 30-company operational pilot scope.",
            )
        if not structural.metrics_available:
            return (
                "insufficient_structural_evidence",
                f"Structural-only entity has missing metrics ({', '.join(structural.missing_metrics)}) "
                "and no operational pilot coverage.",
            )
        return (
            "no_detected_exposure_in_available_data",
            "Isolated structural node (0 edges) outside the 30-company operational pilot scope.",
        )

    if operational is not None and structural is None:
        if has_op_exp:
            return (
                "operational_exposure_only",
                "Entity has verified/disclosed or candidate operational supply dependencies/capabilities, "
                "and is not present in the 250-company structural graph.",
            )
        return (
            "insufficient_structural_evidence",
            "Entity is absent from the 250-company structural graph and has zero verified/disclosed "
            "or candidate procurement supply dependencies in the operational dataset.",
        )

    return (
        "no_detected_exposure_in_available_data",
        "No structural or operational exposure signals present in available records.",
    )


def build_combined_company_comparison(
    mapping: EntityMappingRecord,
    structural: Optional[StructuralExposureRecord],
    operational: Optional[OperationalExposureRecord],
    include_scenario: bool = True,
) -> CombinedCompanyComparison:
    """Assemble one deterministic `CombinedCompanyComparison` with full traceability."""
    classification, rationale = classify_combined_exposure(mapping, structural, operational)

    # Strip scenario outcomes cleanly when scenario inspection is disabled by caller
    op_view: Optional[OperationalExposureRecord] = operational
    if operational is not None and not include_scenario:
        op_view = operational.model_copy(update={"scenario_outcomes": None})

    is_struct_central = bool(
        structural is not None
        and (
            structural.criticality_category in _CENTRAL_CRITICALITY_CATS
            or (structural.betweenness_centrality or 0.0) >= _CENTRAL_BETWEENNESS_MIN
        )
    )
    has_disclosed_op = bool(
        operational is not None and operational.disclosed_or_verified_relationships_count > 0
    )
    is_high_struct = bool(
        structural is not None
        and (
            is_struct_central
            or structural.vulnerability_category in _CENTRAL_CRITICALITY_CATS
            or (structural.downstream_reachable_count or 0) >= _HIGH_REACH_COUNT_MIN
        )
    )
    op_evidence_insufficient = bool(
        operational is None
        or mapping.mapping_status in {"ambiguous", "requires_review"}
        or operational.physical_inventory_availability != "known_available"
        or operational.supplier_capacity_availability != "known_available"
        or operational.buyer_demand_availability != "known_available"
    )
    low_struct_centrality = bool(
        structural is None
        or (
            (structural.betweenness_centrality or 0.0) < _CENTRAL_BETWEENNESS_MIN
            and structural.criticality_category not in _CENTRAL_CRITICALITY_CATS
        )
    )
    is_chokepoint = bool(
        structural is not None
        and (
            structural.structural_role
            in {
                "Critical Intermediary Chokepoint",
                "Dual Hub & Intermediary",
                "Major Consumer / Integrator",
                "Major Upstream Source Hub",
            }
            or structural.criticality_category in _CENTRAL_CRITICALITY_CATS
            or structural.vulnerability_category in _CENTRAL_CRITICALITY_CATS
        )
    )
    has_scen_shortage = bool(
        operational is not None
        and operational.scenario_outcomes is not None
        and operational.scenario_outcomes.has_scenario_shortage
    )
    has_limited_alts = bool(
        operational is not None
        and any(a.limited_qualified_alternatives for a in operational.alternative_summaries)
    )

    question_flags = CombinedQuestionFlags(
        is_structurally_central_with_disclosed_deps=bool(is_struct_central and has_disclosed_op),
        is_high_structural_insufficient_operational=bool(is_high_struct and op_evidence_insufficient),
        has_operational_deps_low_structural_centrality=bool(
            operational is not None and operational.has_real_operational_exposure and low_struct_centrality
        ),
        is_structural_chokepoint_with_scenario_shortage=bool(is_chokepoint and has_scen_shortage),
        has_insufficient_operational_impact_data=op_evidence_insufficient,
        has_limited_qualified_alternatives=has_limited_alts,
    )

    risk_signals: List[str] = []
    if structural is not None and structural.criticality_category in _CENTRAL_CRITICALITY_CATS:
        risk_signals.append(
            f"Structural Criticality {structural.criticality_category} "
            f"(score {structural.structural_criticality_score}, reaches {structural.downstream_reachable_count} firms)"
        )
    if structural is not None and structural.vulnerability_category in _CENTRAL_CRITICALITY_CATS:
        risk_signals.append(
            f"Structural Vulnerability {structural.vulnerability_category} "
            f"(score {structural.structural_vulnerability_score}, in_degree={structural.in_degree})"
        )
    if operational is not None and operational.disclosed_or_verified_relationships_count > 0:
        risk_signals.append(
            f"{operational.disclosed_or_verified_relationships_count} disclosed operational supply relationship(s) "
            f"across components [{', '.join(operational.component_dependency_ids)}]"
        )
    if operational is not None and operational.candidate_relationships_count > 0:
        risk_signals.append(
            f"{operational.candidate_relationships_count} unverified structural candidate relationship(s) (not promoted)"
        )
    if has_limited_alts:
        risk_signals.append("Zero fully qualified eligible alternative suppliers found in real evidence for at least one sourced component.")
    if include_scenario and has_scen_shortage and operational and operational.scenario_outcomes:
        risk_signals.append(
            f"SCENARIO_ONLY stress-test shortage observed (max unmet demand: {operational.scenario_outcomes.max_scenario_unmet_demand})."
        )

    limitations: List[str] = [
        "Structural and operational engines use independent methodologies; no universal combined numerical score is fabricated.",
        "Structural graph relationships are unweighted binary topology links and do not carry volumes or probabilities.",
    ]
    if mapping.mapping_status in {"ambiguous", "requires_review"} and mapping.ambiguity_reason:
        limitations.append(f"Identity mapping caveat ({mapping.mapping_status}): {mapping.ambiguity_reason}")
    if structural is None:
        limitations.append("Company is absent from the 250-company structural graph.")
    elif not structural.metrics_available:
        limitations.append(f"Missing structural metric(s): {', '.join(structural.missing_metrics)}.")
    if operational is None:
        limitations.append("Company is outside the 30-company Phase O1-O5 operational pilot scope.")
    else:
        if operational.financial_usd_inventory_records_excluded > 0:
            limitations.append(
                f"{operational.financial_usd_inventory_records_excluded} USD balance-sheet inventory disclosure(s) "
                "excluded from physical component stock."
            )
        if operational.physical_inventory_availability != "known_available":
            limitations.append(
                f"Physical component inventory availability is '{operational.physical_inventory_availability}'."
            )
        if operational.supplier_capacity_availability != "known_available":
            limitations.append(
                f"Supplier quantitative capacity availability is '{operational.supplier_capacity_availability}' "
                "(unknown capacity is never treated as unlimited)."
            )
        if operational.formulation_bom_count > 0 and operational.procurement_bom_count == 0:
            limitations.append(
                f"{operational.formulation_bom_count} pharmaceutical formulation BOM record(s) describe active "
                "drug composition rather than commercial supplier procurement."
            )

    struct_sources: List[StructuralSourceRecord] = structural.source_records if structural else []
    op_sources: List[OperationalSourceRecord] = operational.source_records if operational else []
    ev_statuses = sorted({s.evidence_status for s in op_sources if s.evidence_status})
    meas_statuses = sorted({s.measurement_status for s in op_sources if s.measurement_status})
    scen_notes: List[str] = []
    if (
        include_scenario
        and operational is not None
        and operational.scenario_outcomes is not None
        and (
            operational.scenario_outcomes.scenarios_evaluated > 0
            or operational.scenario_outcomes.scenario_only_relationships_count > 0
        )
    ):
        scen_notes.append(
            f"SCENARIO_ONLY outcomes ({operational.scenario_outcomes.scenarios_evaluated} pathway run(s), "
            f"{operational.scenario_outcomes.scenario_only_relationships_count} scenario-only link(s)) remain "
            "strictly segregated from real evidence counts."
        )

    traceability = TraceabilityInfo(
        mapping_status=mapping.mapping_status,
        structural_source_records=struct_sources,
        operational_source_records=op_sources,
        evidence_statuses_observed=ev_statuses,
        measurement_statuses_observed=meas_statuses,
        scenario_provenance_notes=scen_notes,
    )

    return CombinedCompanyComparison(
        canonical_entity_id=mapping.canonical_entity_id,
        display_name=mapping.display_name,
        entity_mapping=mapping,
        structural_exposure=structural,
        operational_exposure=op_view,
        comparison_classification=classification,
        classification_rationale=rationale,
        question_flags=question_flags,
        risk_signals=risk_signals,
        limitations=limitations,
        traceability=traceability,
    )


def extract_combined_components(
    bundle: OperationalProfileBundle,
    structural_exposure_map: Dict[str, StructuralExposureRecord],
    op_to_mapping: Dict[str, EntityMappingRecord],
    scenario_by_component: Dict[str, Dict[str, Any]],
) -> List[ComponentCombinedExposureItem]:
    """Build component-level combined exposure & alternative scarcity index."""
    comp_map = {c.company_id: c for c in bundle.companies}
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

    items: List[ComponentCombinedExposureItem] = []
    for component in sorted(bundle.components, key=lambda c: c.component_id):
        comp_id = component.component_id
        boms = [b for b in bundle.bom_items if b.component_id == comp_id]
        proc_bom = sum(1 for b in boms if b.bom_type == "manufacturing_procurement_bom")
        form_bom = sum(1 for b in boms if b.bom_type == "formulation_composition")

        real_rels = [
            r
            for r in bundle.relationships
            if r.component_id == comp_id and r.evidence_status != "scenario-only"
        ]
        scen_rels = [
            r for r in bundle.scenario_relationships if r.component_id == comp_id
        ]
        disclosed_cnt = sum(1 for r in real_rels if r.evidence_status in {"verified", "disclosed"})
        cand_cnt = sum(1 for r in real_rels if r.evidence_status == "candidate")

        caps = [
            c
            for c in bundle.capabilities
            if c.component_id == comp_id and c.evidence_status != "scenario-only"
        ]
        capable_suppliers = {c.company_id for c in caps}

        def _linked(company_id: str, ev_status: str) -> ComponentLinkedCompany:
            co = comp_map[company_id]
            mapping = op_to_mapping.get(company_id)
            struct_id = mapping.structural_company_id if mapping else None
            struct_rec = structural_exposure_map.get(struct_id) if struct_id else None
            return ComponentLinkedCompany(
                canonical_entity_id=mapping.canonical_entity_id if mapping else company_id,
                operational_company_id=company_id,
                official_name=co.official_name,
                structural_company_id=struct_id,
                mapping_status=mapping.mapping_status if mapping else "unmatched",
                structural_criticality_score=(
                    struct_rec.structural_criticality_score if struct_rec else None
                ),
                criticality_category=struct_rec.criticality_category if struct_rec else None,
                structural_vulnerability_score=(
                    struct_rec.structural_vulnerability_score if struct_rec else None
                ),
                vulnerability_category=struct_rec.vulnerability_category if struct_rec else None,
                evidence_status=ev_status,
            )

        suppliers_linked: Dict[str, ComponentLinkedCompany] = {}
        buyers_linked: Dict[str, ComponentLinkedCompany] = {}
        for cap in caps:
            suppliers_linked.setdefault(cap.company_id, _linked(cap.company_id, cap.evidence_status))
        for r in real_rels:
            suppliers_linked.setdefault(r.supplier_id, _linked(r.supplier_id, r.evidence_status))
            buyers_linked.setdefault(r.customer_id, _linked(r.customer_id, r.evidence_status))

        elig_cnt = 0
        cond_cnt = 0
        inelig_cnt = 0
        evaluated_pairs: set[Tuple[str, str]] = set()
        for r in real_rels:
            pair = (r.customer_id, r.supplier_id)
            if pair in evaluated_pairs:
                continue
            evaluated_pairs.add(pair)
            assessments = assess_alternative_suppliers(
                buyer_company_id=r.customer_id,
                component_id=comp_id,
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
            for aa in assessments:
                if aa.eligibility == "eligible":
                    elig_cnt += 1
                elif aa.eligibility == "conditionally_eligible":
                    cond_cnt += 1
                elif (
                    aa.manufacturer_capability_status != "missing"
                    or aa.component_category_compatible
                ):
                    inelig_cnt += 1

        is_form_only = (form_bom > 0 and proc_bom == 0 and len(real_rels) == 0 and len(caps) == 0)
        has_active_scope = len(real_rels) > 0 or len(caps) > 0
        limited_alts = bool(has_active_scope and elig_cnt == 0)

        if not has_active_scope and not scen_rels:
            reason = (
                "Formulation ingredient or HS commodity benchmark without commercial procurement "
                "supplier disclosures in current pilot scope."
            )
        elif scen_rels and not real_rels and not caps:
            reason = (
                f"{len(scen_rels)} scenario-only pathway(s) recorded; zero real disclosed supplier "
                "capabilities or procurement alternatives verified."
            )
            limited_alts = True
        elif elig_cnt == 0:
            reason = (
                f"Zero fully qualified & capable alternative suppliers verified under real evidence "
                f"({cond_cnt} conditionally eligible, {inelig_cnt} ineligible/unknown capacity)."
            )
        else:
            reason = (
                f"{elig_cnt} qualified eligible alternative evaluation(s) identified "
                "(capacity still subject to real-world verification)."
            )

        scen_info = scenario_by_component.get(comp_id)
        items.append(
            ComponentCombinedExposureItem(
                component_id=comp_id,
                component_name=component.component_name,
                component_category=component.component_category,
                industry=component.industry,
                unit_of_measure=component.unit_of_measure,
                evidence_status=component.evidence_status,
                is_formulation_ingredient_only=is_form_only,
                procurement_bom_count=proc_bom,
                formulation_bom_count=form_bom,
                disclosed_or_verified_relationships_count=disclosed_cnt,
                candidate_relationships_count=cand_cnt,
                scenario_only_relationships_count=len(scen_rels),
                suppliers=sorted(suppliers_linked.values(), key=lambda x: x.operational_company_id),
                buyers=sorted(buyers_linked.values(), key=lambda x: x.operational_company_id),
                capable_manufacturers_count=len(capable_suppliers),
                eligible_qualified_alternatives_count=elig_cnt,
                conditionally_eligible_alternatives_count=cond_cnt,
                ineligible_or_unknown_alternatives_count=inelig_cnt,
                has_limited_qualified_alternatives=limited_alts,
                alternative_scarcity_reason=reason,
                scenario_shortage_observed=scen_info["shortage_observed"] if scen_info else None,
                scenario_max_unmet_demand=(
                    round(float(scen_info["max_unmet_demand"]), 4)
                    if scen_info and scen_info["max_unmet_demand"] > 0
                    else None
                ),
                scenario_provenance_note=(
                    f"SCENARIO_ONLY across {scen_info['pathways']} validated stress-test pathway(s)."
                    if scen_info
                    else None
                ),
            )
        )

    return items


def build_multi_entity_comparison(
    selected: Sequence[CombinedCompanyComparison],
    structural_edges: Sequence[Tuple[str, str]],
    operational_relationships: Sequence[Tuple[str, str, Optional[str], str]],
    include_scenario: bool,
) -> CombinedCompareResponse:
    """Compare multiple reconciled entities deterministically without inventing a composite score."""
    class_counts = Counter(c.comparison_classification for c in selected)
    map_counts = Counter(c.entity_mapping.mapping_status for c in selected)

    selected_struct_ids = {
        c.entity_mapping.structural_company_id
        for c in selected
        if c.entity_mapping.structural_company_id
    }
    selected_op_ids = {
        c.entity_mapping.operational_company_id
        for c in selected
        if c.entity_mapping.operational_company_id
    }

    comp_counter: Counter[str] = Counter()
    for c in selected:
        if c.operational_exposure:
            for comp_id in set(c.operational_exposure.component_dependency_ids):
                comp_counter[comp_id] += 1
    shared_components = sorted(cid for cid, cnt in comp_counter.items() if cnt >= 2)

    direct_struct_edges = sorted(
        [
            {"source_company_id": src, "target_company_id": dst}
            for src, dst in structural_edges
            if src in selected_struct_ids and dst in selected_struct_ids
        ],
        key=lambda e: (e["source_company_id"], e["target_company_id"]),
    )
    direct_op_rels = sorted(
        [
            {
                "supplier_id": sup,
                "customer_id": cust,
                "component_id": comp_id or "",
                "evidence_status": ev_status,
            }
            for sup, cust, comp_id, ev_status in operational_relationships
            if sup in selected_op_ids and cust in selected_op_ids and ev_status != "scenario-only"
        ],
        key=lambda r: (r["supplier_id"], r["customer_id"], r["component_id"]),
    )

    notes = [
        "Comparison preserves independent structural and operational dimensions without merging into a composite numeric score.",
    ]
    if not include_scenario:
        notes.append("Scenario stress-test figures are excluded (`include_scenario=False`).")
    else:
        notes.append("Any scenario stress-test figures are strictly segregated under `scenario_outcomes` with `SCENARIO_ONLY` provenance.")

    return CombinedCompareResponse(
        compared_entities=list(selected),
        classification_breakdown=dict(sorted(class_counts.items())),
        mapping_status_breakdown=dict(sorted(map_counts.items())),
        shared_operational_components=shared_components,
        direct_structural_edges_between_selected=direct_struct_edges,
        direct_operational_relationships_between_selected=direct_op_rels,
        include_scenario=include_scenario,
        comparison_notes=notes,
    )
