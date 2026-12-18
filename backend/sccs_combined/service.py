"""Orchestration snapshot builder and query service for SCCS Phase O6 Combined Intelligence."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from typing import Any, Dict, List, Mapping, Optional, Sequence, Tuple

import networkx as nx
import pandas as pd

from sccs_combined.comparison import (
    build_combined_company_comparison,
    build_multi_entity_comparison,
    extract_combined_components,
)
from sccs_combined.entity_mapping import reconcile_entities
from sccs_combined.operational_exposure import extract_operational_exposure_map
from sccs_combined.schemas import (
    CombinedCompanyComparison,
    CombinedCompareResponse,
    CombinedDataQualityReport,
    CombinedOverviewReport,
    CombinedQuestionSummary,
    ComparisonClassification,
    ComponentCombinedExposureItem,
    EntityMappingRecord,
    EvidenceProvenanceTier,
    MappingStatus,
    OperationalExposureRecord,
    StructuralExposureRecord,
)
from sccs_combined.structural_exposure import extract_structural_exposure_map
from sccs_operational.profiling import OperationalProfileBundle
from sccs_operational.scenario_validation import ScenarioConsistencyReport


_SCIENTIFIC_DISCLAIMER = (
    "Combined structural and operational outputs preserve each engine's independent methodology. "
    "Structural metrics capture unweighted binary network topology only (not failure probabilities "
    "or financial losses), and real operational records remain strictly isolated from scenario-only "
    "stress-test assumptions."
)


@dataclass(frozen=True)
class CombinedIntelligenceSnapshot:
    """Immutable indexed snapshot connecting structural graph metrics with operational evidence."""

    structural_nodes_count: int
    structural_edges_count: int
    operational_companies_count: int
    mappings: Tuple[EntityMappingRecord, ...]
    mapping_status_counts: Dict[str, int]
    structural_exposure_map: Dict[str, StructuralExposureRecord]
    operational_exposure_map: Dict[str, OperationalExposureRecord]
    comparisons_with_scenario: Tuple[CombinedCompanyComparison, ...]
    comparisons_without_scenario: Tuple[CombinedCompanyComparison, ...]
    components_with_scenario: Tuple[ComponentCombinedExposureItem, ...]
    components_without_scenario: Tuple[ComponentCombinedExposureItem, ...]
    by_canonical_id_with_scenario: Dict[str, CombinedCompanyComparison]
    by_canonical_id_without_scenario: Dict[str, CombinedCompanyComparison]
    alias_to_canonical: Dict[str, str]
    structural_edges: Tuple[Tuple[str, str], ...]
    operational_relationships: Tuple[Tuple[str, str, Optional[str], str], ...]
    consistency: ScenarioConsistencyReport


def build_combined_snapshot(
    G: nx.DiGraph,
    adv_df: Optional[pd.DataFrame],
    role_df: Optional[pd.DataFrame],
    crit_df: Optional[pd.DataFrame],
    vuln_df: Optional[pd.DataFrame],
    bundle: OperationalProfileBundle,
    consistency: Optional[ScenarioConsistencyReport] = None,
) -> CombinedIntelligenceSnapshot:
    """
    Reconcile structural and operational datasets into an immutable, read-only snapshot.
    Does NOT mutate `G` or modify any scientific calculation.
    """
    orig_nodes = G.number_of_nodes()
    orig_edges = G.number_of_edges()

    structural_nodes: Dict[str, Dict[str, Any]] = {
        str(nid): dict(G.nodes[nid]) for nid in G.nodes()
    }
    mappings_list, mapping_counts = reconcile_entities(structural_nodes, bundle.companies)

    structural_map = extract_structural_exposure_map(
        G=G,
        adv_df=adv_df,
        role_df=role_df,
        crit_df=crit_df,
        vuln_df=vuln_df,
    )
    operational_map, resolved_consistency, scenario_by_component = extract_operational_exposure_map(
        bundle=bundle,
        consistency=consistency,
    )

    op_to_mapping: Dict[str, EntityMappingRecord] = {}
    for m in mappings_list:
        if m.operational_company_id and m.operational_company_id not in op_to_mapping:
            op_to_mapping[m.operational_company_id] = m

    comps_with_scen: List[CombinedCompanyComparison] = []
    comps_no_scen: List[CombinedCompanyComparison] = []
    by_canon_with: Dict[str, CombinedCompanyComparison] = {}
    by_canon_no: Dict[str, CombinedCompanyComparison] = {}
    alias_to_canon: Dict[str, str] = {}

    for m in mappings_list:
        s_rec = structural_map.get(m.structural_company_id) if m.structural_company_id else None
        o_rec = operational_map.get(m.operational_company_id) if m.operational_company_id else None
        c_with = build_combined_company_comparison(m, s_rec, o_rec, include_scenario=True)
        c_no = build_combined_company_comparison(m, s_rec, o_rec, include_scenario=False)
        comps_with_scen.append(c_with)
        comps_no_scen.append(c_no)
        by_canon_with[m.canonical_entity_id.lower()] = c_with
        by_canon_no[m.canonical_entity_id.lower()] = c_no

        alias_to_canon.setdefault(m.canonical_entity_id.lower(), m.canonical_entity_id.lower())
        if m.structural_company_id:
            alias_to_canon.setdefault(m.structural_company_id.lower(), m.canonical_entity_id.lower())
        if m.operational_company_id:
            alias_to_canon.setdefault(m.operational_company_id.lower(), m.canonical_entity_id.lower())

    def _sort_key(c: CombinedCompanyComparison) -> Tuple[int, float, int, str]:
        has_both = 0 if c.comparison_classification == "structural_and_operational_exposure" else (
            1 if c.operational_exposure is not None else 2
        )
        crit_s = -(c.structural_exposure.structural_criticality_score or 0.0) if c.structural_exposure else 0.0
        rel_cnt = -(
            (c.operational_exposure.disclosed_or_verified_relationships_count + c.operational_exposure.candidate_relationships_count)
            if c.operational_exposure
            else 0
        )
        return (has_both, crit_s, rel_cnt, c.canonical_entity_id)

    comps_with_scen.sort(key=_sort_key)
    comps_no_scen.sort(key=_sort_key)

    comp_items_with = extract_combined_components(
        bundle=bundle,
        structural_exposure_map=structural_map,
        op_to_mapping=op_to_mapping,
        scenario_by_component=scenario_by_component,
    )
    comp_items_no = [
        item.model_copy(
            update={
                "scenario_only_relationships_count": 0,
                "scenario_shortage_observed": None,
                "scenario_max_unmet_demand": None,
                "scenario_provenance_note": None,
            }
        )
        for item in comp_items_with
    ]

    struct_edges = tuple((str(u), str(v)) for u, v in G.edges())
    op_rels = tuple(
        (r.supplier_id, r.customer_id, r.component_id, r.evidence_status)
        for r in bundle.relationships
        if r.evidence_status != "scenario-only"
    )

    assert G.number_of_nodes() == orig_nodes and G.number_of_edges() == orig_edges

    return CombinedIntelligenceSnapshot(
        structural_nodes_count=orig_nodes,
        structural_edges_count=orig_edges,
        operational_companies_count=len(bundle.companies),
        mappings=tuple(mappings_list),
        mapping_status_counts=mapping_counts,
        structural_exposure_map=structural_map,
        operational_exposure_map=operational_map,
        comparisons_with_scenario=tuple(comps_with_scen),
        comparisons_without_scenario=tuple(comps_no_scen),
        components_with_scenario=tuple(comp_items_with),
        components_without_scenario=tuple(comp_items_no),
        by_canonical_id_with_scenario=by_canon_with,
        by_canonical_id_without_scenario=by_canon_no,
        alias_to_canonical=alias_to_canon,
        structural_edges=struct_edges,
        operational_relationships=op_rels,
        consistency=resolved_consistency,
    )


def resolve_combined_entity(
    snapshot: CombinedIntelligenceSnapshot,
    company_id: str,
    include_scenario: bool = True,
) -> CombinedCompanyComparison:
    """Resolve entity comparison by canonical, structural, or operational ID."""
    q = company_id.strip().lower()
    if not q:
        raise KeyError("Empty company identifier.")
    table = (
        snapshot.by_canonical_id_with_scenario
        if include_scenario
        else snapshot.by_canonical_id_without_scenario
    )
    if q in table:
        return table[q]
    canon = snapshot.alias_to_canonical.get(q)
    if canon and canon in table:
        return table[canon]
    raise KeyError(f"Company '{company_id}' was not found in reconciled combined datasets.")


def get_combined_overview(
    snapshot: CombinedIntelligenceSnapshot,
    include_scenario: bool = True,
) -> CombinedOverviewReport:
    """Build Phase O6 overview and question highlights without fabricating aggregate scores."""
    comps = (
        snapshot.comparisons_with_scenario
        if include_scenario
        else snapshot.comparisons_without_scenario
    )
    class_counts = Counter(c.comparison_classification for c in comps)
    industry_counts = Counter(
        c.operational_exposure.industry
        for c in comps
        if c.operational_exposure is not None
    )
    components = (
        snapshot.components_with_scenario
        if include_scenario
        else snapshot.components_without_scenario
    )
    limited_components = [c for c in components if c.has_limited_qualified_alternatives]

    q1 = [c for c in comps if c.question_flags.is_structurally_central_with_disclosed_deps]
    q2 = [c for c in comps if c.question_flags.is_high_structural_insufficient_operational]
    q3 = [c for c in comps if c.question_flags.has_operational_deps_low_structural_centrality]
    q4 = limited_components
    q5 = [c for c in snapshot.comparisons_with_scenario if c.question_flags.is_structural_chokepoint_with_scenario_shortage]
    q6 = [c for c in comps if c.question_flags.has_insufficient_operational_impact_data]

    highlights: List[CombinedQuestionSummary] = [
        CombinedQuestionSummary(
            question_id="Q1",
            question="Which structurally central companies also have disclosed product-specific dependencies?",
            count=len(q1),
            sample_entity_ids=[c.canonical_entity_id for c in q1[:10]],
            notes="Entities with High/Critical criticality or betweenness >= 0.001 AND disclosed operational supply links.",
        ),
        CombinedQuestionSummary(
            question_id="Q2",
            question="Which companies have high structural exposure but insufficient operational evidence?",
            count=len(q2),
            sample_entity_ids=[c.canonical_entity_id for c in q2[:10]],
            notes="High-criticality, high-vulnerability, or wide-reach structural entities lacking real physical inventory/capacity/demand or outside the 30-company pilot.",
        ),
        CombinedQuestionSummary(
            question_id="Q3",
            question="Which companies have known operational dependencies but low structural centrality?",
            count=len(q3),
            sample_entity_ids=[c.canonical_entity_id for c in q3[:10]],
            notes="Operational suppliers/buyers that are peripheral in the structural graph or outside the 250-company graph.",
        ),
        CombinedQuestionSummary(
            question_id="Q4",
            question="Which components have limited qualified alternatives?",
            count=len(q4),
            sample_entity_ids=[c.component_id for c in q4[:10]],
            notes="Components with active dependencies where zero qualified alternative suppliers are confirmed in real evidence.",
        ),
        CombinedQuestionSummary(
            question_id="Q5",
            question="Which structural chokepoints have scenario-demonstrated operational shortages?",
            count=len(q5) if include_scenario else 0,
            sample_entity_ids=([c.canonical_entity_id for c in q5[:10]] if include_scenario else []),
            notes=(
                "SCENARIO_ONLY stress-test outcomes on structural hubs/chokepoints (not real-world forecasts)."
                if include_scenario
                else "Hidden because `include_scenario=false`."
            ),
        ),
        CombinedQuestionSummary(
            question_id="Q6",
            question="Which companies have insufficient data to assess their operational impact?",
            count=len(q6),
            sample_entity_ids=[c.canonical_entity_id for c in q6[:10]],
            notes="Entities missing operational coverage or lacking physical unit inventory, quantitative capacity, or unit demand.",
        ),
    ]

    return CombinedOverviewReport(
        phase="O6",
        structural_network_nodes=snapshot.structural_nodes_count,
        structural_network_edges=snapshot.structural_edges_count,
        operational_pilot_companies=snapshot.operational_companies_count,
        total_reconciled_entities=len(comps),
        mapping_status_counts=dict(sorted(snapshot.mapping_status_counts.items())),
        comparison_classification_counts=dict(sorted(class_counts.items())),
        industry_counts=dict(sorted(industry_counts.items())),
        components_total=len(components),
        components_with_limited_qualified_alternatives=len(limited_components),
        scenario_consistency_valid=bool(snapshot.consistency.is_valid),
        question_highlights=highlights,
        scientific_disclaimer=_SCIENTIFIC_DISCLAIMER,
        assumptions_and_limitations=[
            "Structural and operational scores are presented side-by-side and never collapsed into a universal score.",
            "USD balance-sheet inventory disclosures are never counted as physical unit inventory.",
            "Candidate structural links are not promoted to disclosed product procurement relationships.",
            "All scenario stress-test metrics are tagged SCENARIO_ONLY and remain isolated from real evidence counts.",
        ],
    )


def list_combined_exposure(
    snapshot: CombinedIntelligenceSnapshot,
    industry: Optional[str] = None,
    sector: Optional[str] = None,
    classification: Optional[ComparisonClassification] = None,
    mapping_status: Optional[MappingStatus] = None,
    evidence_tier: Optional[EvidenceProvenanceTier] = None,
    include_scenario: bool = False,
    search: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> Tuple[List[CombinedCompanyComparison], int]:
    """Filter and paginate combined entity comparisons deterministically."""
    items = list(
        snapshot.comparisons_with_scenario
        if include_scenario
        else snapshot.comparisons_without_scenario
    )

    ind_q = industry.strip().lower() if industry and industry.strip() else None
    sec_q = sector.strip().lower() if sector and sector.strip() else None
    search_q = search.strip().lower() if search and search.strip() else None

    filtered: List[CombinedCompanyComparison] = []
    for c in items:
        if ind_q:
            op_ind = c.operational_exposure.industry.lower() if c.operational_exposure else ""
            if op_ind != ind_q:
                continue
        if sec_q:
            st_sec = (c.structural_exposure.sector or "").lower() if c.structural_exposure else ""
            if st_sec != sec_q:
                continue
        if classification and c.comparison_classification != classification:
            continue
        if mapping_status and c.entity_mapping.mapping_status != mapping_status:
            continue
        if evidence_tier:
            tier = (
                c.operational_exposure.relationship_evidence_tier
                if c.operational_exposure
                else "none"
            )
            if tier != evidence_tier:
                continue
        if search_q:
            hay = " ".join(
                filter(
                    None,
                    [
                        c.canonical_entity_id,
                        c.display_name,
                        c.entity_mapping.structural_company_id,
                        c.entity_mapping.operational_company_id,
                        c.entity_mapping.structural_name,
                        c.entity_mapping.operational_name,
                    ],
                )
            ).lower()
            if search_q not in hay:
                continue
        filtered.append(c)

    total = len(filtered)
    return filtered[offset : offset + limit], total


def list_combined_components(
    snapshot: CombinedIntelligenceSnapshot,
    industry: Optional[str] = None,
    component_id: Optional[str] = None,
    limited_alternatives_only: bool = False,
    include_scenario: bool = False,
    limit: int = 50,
    offset: int = 0,
) -> Tuple[List[ComponentCombinedExposureItem], int]:
    """Filter and paginate component-level combined exposure items."""
    items = list(
        snapshot.components_with_scenario
        if include_scenario
        else snapshot.components_without_scenario
    )
    ind_q = industry.strip().lower() if industry and industry.strip() else None
    comp_q = component_id.strip().lower() if component_id and component_id.strip() else None

    filtered: List[ComponentCombinedExposureItem] = []
    for item in items:
        if ind_q and item.industry.lower() != ind_q:
            continue
        if comp_q and item.component_id.lower() != comp_q:
            continue
        if limited_alternatives_only and not item.has_limited_qualified_alternatives:
            continue
        filtered.append(item)

    total = len(filtered)
    return filtered[offset : offset + limit], total


def get_combined_data_quality(
    snapshot: CombinedIntelligenceSnapshot,
) -> CombinedDataQualityReport:
    """Summarize entity reconciliation quality, missing metrics, and operational evidence gaps."""
    ambiguous_ids = [
        m.canonical_entity_id for m in snapshot.mappings if m.mapping_status == "ambiguous"
    ]
    review_ids = [
        m.canonical_entity_id for m in snapshot.mappings if m.mapping_status == "requires_review"
    ]
    missing_struct_nodes = [
        sid
        for sid, srec in sorted(snapshot.structural_exposure_map.items())
        if not srec.metrics_available
    ]

    op_records = list(snapshot.operational_exposure_map.values())
    inv_counts = Counter(o.physical_inventory_availability for o in op_records)
    cap_counts = Counter(o.supplier_capacity_availability for o in op_records)
    dem_counts = Counter(o.buyer_demand_availability for o in op_records)
    fin_excluded = sum(o.financial_usd_inventory_records_excluded for o in op_records)
    cand_only = sum(1 for o in op_records if o.relationship_evidence_tier == "candidate")

    return CombinedDataQualityReport(
        total_structural_nodes=snapshot.structural_nodes_count,
        total_operational_companies=snapshot.operational_companies_count,
        total_reconciled_entities=len(snapshot.mappings),
        mapping_status_counts=dict(sorted(snapshot.mapping_status_counts.items())),
        ambiguous_entity_ids=ambiguous_ids,
        requires_review_entity_ids=review_ids,
        structural_nodes_with_missing_metrics=missing_struct_nodes,
        operational_inventory_availability_counts=dict(sorted(inv_counts.items())),
        operational_capacity_availability_counts=dict(sorted(cap_counts.items())),
        operational_demand_availability_counts=dict(sorted(dem_counts.items())),
        financial_usd_inventory_records_excluded=fin_excluded,
        candidate_only_entities_count=cand_only,
        scenario_consistency_status=str(snapshot.consistency.validation_status),
        valid_scenario_pathways=len(snapshot.consistency.pathways),
        invalid_scenario_pathways=int(snapshot.consistency.invalid_pathway_count),
        limitations=[
            "235 of 250 structural companies lie outside the 30-company Phase O1-O5 operational pilot.",
            "15 of 30 operational pilot companies are new entities not present in the 250-company structural graph.",
            "Company identities are never merged solely on similar names; any conflict stays flagged as ambiguous or requires_review.",
            "Financial USD inventory disclosures are excluded from physical stock calculations.",
        ],
    )


def compare_combined_entities(
    snapshot: CombinedIntelligenceSnapshot,
    company_ids: Sequence[str],
    include_scenario: bool = False,
) -> CombinedCompareResponse:
    """Compare selected reconciled entities deterministically without duplicates."""
    if not company_ids:
        raise ValueError("At least one company_id must be provided for comparison.")

    selected: List[CombinedCompanyComparison] = []
    seen_canonical: set[str] = set()
    for raw_id in company_ids:
        resolved = resolve_combined_entity(snapshot, raw_id, include_scenario=include_scenario)
        if resolved.canonical_entity_id in seen_canonical:
            raise ValueError(
                f"Duplicate company target '{raw_id}' resolves to '{resolved.canonical_entity_id}'."
            )
        seen_canonical.add(resolved.canonical_entity_id)
        selected.append(resolved)

    return build_multi_entity_comparison(
        selected=selected,
        structural_edges=snapshot.structural_edges,
        operational_relationships=snapshot.operational_relationships,
        include_scenario=include_scenario,
    )
