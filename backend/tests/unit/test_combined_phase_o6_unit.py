"""Unit tests for SCCS Phase O6 Combined Structural & Operational Intelligence."""

from __future__ import annotations

from pathlib import Path
from typing import Dict, List

import networkx as nx
import pandas as pd
import pytest

from sccs_combined.comparison import (
    build_combined_company_comparison,
    classify_combined_exposure,
)
from sccs_combined.entity_mapping import normalize_company_tokens, reconcile_entities
from sccs_combined.service import (
    build_combined_snapshot,
    compare_combined_entities,
    get_combined_data_quality,
)
from sccs_combined.structural_exposure import extract_structural_exposure_map
from sccs_operational.profiling import OperationalProfileBundle
from sccs_operational.registry import SourceRegistry
from sccs_operational.schemas import (
    BuyerRequirementRecord,
    CompanyRecord,
    ComponentRecord,
    FacilityRecord,
    InventoryRecord,
    ProductRecord,
    SourceRegistryEntry,
    SupplierCapabilityRecord,
    SupplyRelationshipRecord,
)


def _registry() -> SourceRegistry:
    return SourceRegistry(
        [
            SourceRegistryEntry(
                source_id="src_test",
                source_name="Test Source",
                source_url="https://example.org",
                publisher="Test",
                license="CC-BY-4.0",
                access_method="manual",
                retrieval_date="2026-12-17",
                dataset_version="1.0",
                usage_restrictions="None",
                attribution_requirements="Test",
            )
        ]
    )


def _company(
    cid: str,
    name: str,
    industry: str = "electronics",
    struct_id: str | None = None,
    match_status: str = "new_operational_entity",
    verif_status: str = "verified",
    bypass_validation: bool = False,
) -> CompanyRecord:
    kwargs = dict(
        company_id=cid,
        official_name=name,
        industry=industry,
        business_role="Manufacturer",
        country="USA",
        website="https://example.com",
        identity_verification_status=verif_status,
        structural_company_id=struct_id,
        identity_match_status=match_status,
        public_evidence_summary="Test public evidence summary",
        source_id="src_test",
        retrieval_date="2026-12-17",
        evidence_status="verified",
    )
    if bypass_validation:
        return CompanyRecord.model_construct(**kwargs)
    return CompanyRecord(**kwargs)


def _minimal_bundle(
    companies: List[CompanyRecord],
    relationships: List[SupplyRelationshipRecord] | None = None,
    capabilities: List[SupplierCapabilityRecord] | None = None,
    inventories: List[InventoryRecord] | None = None,
    facilities: List[FacilityRecord] | None = None,
    scenario_relationships: List[SupplyRelationshipRecord] | None = None,
    scenario_capabilities: List[SupplierCapabilityRecord] | None = None,
    scenario_inventories: List[InventoryRecord] | None = None,
    scenario_requirements: List[BuyerRequirementRecord] | None = None,
) -> OperationalProfileBundle:
    comp_item = ComponentRecord(
        component_id="comp_wafer",
        component_name="Silicon Wafer",
        component_category="Semiconductor",
        industry="electronics",
        unit_of_measure="wafer_300mm",
        source_id="src_test",
        retrieval_date="2026-12-17",
        evidence_status="disclosed",
    )
    prod = ProductRecord(
        product_id="prod_chip",
        company_id=companies[0].company_id,
        product_name="AI Chip",
        industry="electronics",
        unit_of_measure="unit",
        source_id="src_test",
        retrieval_date="2026-12-17",
        evidence_status="verified",
    )
    return OperationalProfileBundle(
        registry=_registry(),
        companies=companies,
        facilities=facilities or [],
        products=[prod],
        components=[comp_item],
        bom_items=[],
        capabilities=capabilities or [],
        relationships=relationships or [],
        inventories=inventories or [],
        buyer_requirements=[],
        scenario_relationships=scenario_relationships or [],
        scenario_capabilities=scenario_capabilities or [],
        scenario_inventories=scenario_inventories or [],
        scenario_requirements=scenario_requirements or [],
        table_reports=[],
        coverage_summary={},
        quality_summary={},
    )


def test_entity_reconciliation_handles_matched_unmatched_ambiguous_and_requires_review() -> None:
    """Verify explicit reconciliation rules never merge companies solely by name similarity."""
    assert normalize_company_tokens("Acme Semiconductors, Inc.") == ("acme", "semiconductors")

    structural_nodes: Dict[str, Dict[str, str]] = {
        "n_match": {"name": "Matched Systems Inc", "sector": "ai", "country": "USA"},
        "n_struct_only": {"name": "Pure Structural Corp", "sector": "ai", "country": "USA"},
        "n_overlap": {"name": "Horizon Foundry Corp", "sector": "ai", "country": "USA"},
        "n_cand_1": {"name": "Apex Microdevices Ltd", "sector": "ai", "country": "USA"},
        "n_cand_2": {"name": "Apex Silicon Labs Inc", "sector": "ai", "country": "USA"},
        "n_dupe_target": {"name": "Target Alpha Inc", "sector": "ai", "country": "USA"},
    }
    op_companies = [
        _company("n_match", "Matched Systems Inc", struct_id="n_match", match_status="matched_existing"),
        _company("op_only", "Beta Foods Co", industry="food_agriculture"),
        # Unlinked entity sharing non-generic tokens with Horizon Foundry -> requires_review (never merged!)
        _company("horizon_op", "Horizon Foundry LLC", struct_id=None),
        # Entity whose ID collides with structural node n_dupe_target from two op records -> ambiguous
        _company("claimant_1", "Alpha Entity One", struct_id="n_dupe_target", match_status="matched_existing", bypass_validation=True),
        _company("claimant_2", "Alpha Entity Two", struct_id="n_dupe_target", match_status="matched_existing", bypass_validation=True),
        # Missing structural target -> requires_review
        _company("bad_ref", "Ghost Link Corp", struct_id="does_not_exist", match_status="matched_existing", bypass_validation=True),
    ]

    records, counts = reconcile_entities(structural_nodes, op_companies)
    by_op = {r.operational_company_id: r for r in records if r.operational_company_id}
    by_canon = {r.canonical_entity_id: r for r in records}

    assert by_op["n_match"].mapping_status == "matched"
    assert by_op["n_match"].structural_company_id == "n_match"

    assert by_op["op_only"].mapping_status == "unmatched"
    assert by_op["op_only"].structural_company_id is None

    assert by_canon["n_struct_only"].mapping_status == "unmatched"
    assert by_canon["n_struct_only"].operational_company_id is None

    # Name similarity must NEVER silently merge
    assert by_op["horizon_op"].mapping_status == "requires_review"
    assert by_op["horizon_op"].structural_company_id is None
    assert "n_overlap" in by_op["horizon_op"].candidate_structural_ids

    # Shared claimed structural node -> ambiguous
    assert by_op["claimant_1"].mapping_status == "ambiguous"
    assert by_op["claimant_2"].mapping_status == "ambiguous"
    assert by_canon["n_dupe_target"].mapping_status == "ambiguous"

    # Dangling reference -> requires_review
    assert by_op["bad_ref"].mapping_status == "requires_review"
    assert counts["matched"] == 1
    assert counts["ambiguous"] >= 3
    assert counts["requires_review"] >= 2


def test_duplicate_operational_ids_flagged_ambiguous() -> None:
    """Repeated operational records with identical IDs must be flagged ambiguous."""
    structural_nodes = {"s1": {"name": "Alpha Corp", "sector": "ai", "country": "USA"}}
    op_companies = [
        _company("s1", "Alpha Corp", struct_id="s1", match_status="matched_existing"),
        _company("s1", "Alpha Corp Duplicate", struct_id="s1", match_status="matched_existing"),
    ]
    records, counts = reconcile_entities(structural_nodes, op_companies)
    assert counts["matched"] == 0
    assert counts["ambiguous"] == 2
    assert all("Repeated operational record" in (r.ambiguity_reason or "") for r in records)


def test_missing_structural_metrics_never_fabricated() -> None:
    """Nodes without precomputed criticality/vulnerability rows stay None and list missing_metrics."""
    G = nx.DiGraph()
    G.add_node("s1", name="Supplier 1", sector="ai", country="USA")
    G.add_node("b1", name="Buyer 1", sector="ai", country="USA")
    G.add_node("iso", name="Isolated Co", sector="ai", country="USA")
    G.add_edge("s1", "b1")

    exp_map = extract_structural_exposure_map(G, adv_df=None, role_df=None, crit_df=None, vuln_df=None)
    assert exp_map["s1"].in_degree == 0
    assert exp_map["s1"].out_degree == 1
    assert exp_map["s1"].structural_criticality_score is None
    assert exp_map["s1"].structural_vulnerability_score is None
    assert exp_map["s1"].metrics_available is False
    assert "structural_criticality_score" in exp_map["s1"].missing_metrics
    assert exp_map["iso"].has_structural_exposure is False


def test_all_six_classifications_scenario_isolation_and_measurement_states() -> None:
    """Exercise all 6 classifications, candidate vs disclosed provenance, USD exclusion, and scenario isolation."""
    G = nx.DiGraph()
    # Both structural & operational (matched)
    G.add_node("both", name="Both Co", sector="ai", country="USA")
    # Structural exposure only (matched in pilot, 0 operational deps)
    G.add_node("st_only", name="StructOnly Co", sector="ai", country="USA")
    # Operational exposure only (isolated structural node)
    G.add_node("op_iso", name="OpIso Co", sector="ai", country="USA")
    # Structural exposure without operational pilot coverage
    G.add_node("no_op_cov", name="NoOpCov Co", sector="ai", country="USA")
    # Structural isolate without operational coverage -> no_detected_exposure_in_available_data
    G.add_node("iso_none", name="Isolated None Co", sector="ai", country="USA")

    G.add_edge("both", "st_only")
    G.add_edge("no_op_cov", "both")

    crit_df = pd.DataFrame(
        [
            {
                "company_id": nid,
                "betweenness_centrality": 0.01 if nid == "both" else 0.0,
                "downstream_reachable_count": int(nx.descendants(G, nid).__len__()),
                "downstream_reachability_pct": 10.0,
                "max_cascade_depth": 1,
                "resilient_downstream_count": 0,
                "non_resilient_downstream_count": 0,
                "downstream_resilience_pct": 0.0,
                "supplier_criticality_score": 65.0 if nid == "both" else 10.0,
                "criticality_rank": 1 if nid == "both" else 4,
                "criticality_category": "Critical" if nid == "both" else "Low",
            }
            for nid in G.nodes()
        ]
    )
    vuln_df = pd.DataFrame(
        [
            {
                "company_id": nid,
                "upstream_exposure_count": len(nx.ancestors(G, nid)),
                "unbuffered_exposure_count": 0,
                "structural_vulnerability_score": 50.0 if G.in_degree(nid) > 0 else 0.0,
                "vulnerability_rank": 1,
                "vulnerability_category": "High" if G.in_degree(nid) > 0 else "Low",
            }
            for nid in G.nodes()
        ]
    )
    adv_df = pd.DataFrame(
        [
            {
                "company_id": nid,
                "betweenness_centrality": 0.01 if nid == "both" else 0.0,
                "component_id": "WCC-1",
                "component_size": 3,
            }
            for nid in G.nodes()
        ]
    )
    role_df = pd.DataFrame(
        [
            {"company_id": nid, "structural_role": "Critical Intermediary Chokepoint"}
            for nid in G.nodes()
        ]
    )

    companies = [
        _company("both", "Both Co", struct_id="both", match_status="matched_existing"),
        _company("st_only", "StructOnly Co", struct_id="st_only", match_status="matched_existing"),
        _company("op_iso", "OpIso Co", struct_id="op_iso", match_status="matched_existing"),
        # Unmatched operational entity with 0 real operational deps -> insufficient_structural_evidence
        _company("op_nodata", "Unmatched NoDeps Co", struct_id=None),
    ]
    relationships = [
        SupplyRelationshipRecord(
            relationship_id="rel_disclosed_1",
            supplier_id="op_iso",
            customer_id="both",
            component_id="comp_wafer",
            product_id="prod_chip",
            relationship_type="wafer_supply",
            evidence_status="disclosed",
            relationship_scope="Test wafer supply scope",
            evidence_url="https://example.org/filing",
            supporting_excerpt="Both Co discloses sourcing silicon wafers from OpIso Co.",
            evidence_date="2026-02-01",
            source_id="src_test",
            retrieval_date="2026-12-17",
            provenance_note="Test disclosed provenance",
        ),
        SupplyRelationshipRecord(
            relationship_id="rel_cand_1",
            supplier_id="both",
            customer_id="op_iso",
            relationship_type="structural_candidate",
            evidence_status="candidate",
            relationship_scope="Test structural candidate scope",
            source_id="src_test",
            retrieval_date="2026-12-17",
            provenance_note="Test candidate provenance",
        ),
    ]
    inventories = [
        InventoryRecord(
            inventory_id="inv_fin_usd",
            company_id="both",
            item_type="Balance sheet total inventory",
            inventory_class="financial_balance_sheet",
            usable_for_physical_stock=False,
            quantity_or_value=5000000.0,
            unit="USD",
            period="2026",
            measurement_status="disclosed",
            source_id="src_test",
            retrieval_date="2026-12-17",
            provenance_note="Test balance sheet USD inventory",
        )
    ]
    capabilities = [
        SupplierCapabilityRecord(
            capability_id="cap_op_iso",
            company_id="op_iso",
            component_id="comp_wafer",
            capability_type="Wafer fab",
            annual_capacity_value=None,
            measurement_status="unknown",
            lead_time_status="unknown",
            source_id="src_test",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        )
    ]
    facilities = [
        FacilityRecord(
            facility_id="fac_op_iso",
            company_id="op_iso",
            facility_name="Fab 1",
            facility_type="Semiconductor Manufacturing Fab",
            facility_role="manufacturing_plant",
            is_manufacturing_capable=True,
            country="USA",
            capacity_status="unknown",
            source_id="src_test",
            retrieval_date="2026-12-17",
            evidence_status="verified",
        )
    ]
    scen_rels = [
        SupplyRelationshipRecord(
            relationship_id="scen_rel_1",
            supplier_id="op_nodata",
            customer_id="both",
            component_id="comp_wafer",
            product_id="prod_chip",
            relationship_type="scenario_supply",
            evidence_status="scenario-only",
            relationship_scope="Scenario wafer supply assumption",
            source_id="src_test",
            retrieval_date="2026-12-17",
            provenance_note="Scenario-only synthetic assumption",
        )
    ]

    bundle = _minimal_bundle(
        companies=companies,
        relationships=relationships,
        capabilities=capabilities,
        inventories=inventories,
        facilities=facilities,
        scenario_relationships=scen_rels,
    )
    snap = build_combined_snapshot(G, adv_df, role_df, crit_df, vuln_df, bundle)

    c_both = snap.by_canonical_id_without_scenario["both"]
    c_st_only = snap.by_canonical_id_without_scenario["st_only"]
    c_op_iso = snap.by_canonical_id_without_scenario["op_iso"]
    c_no_op = snap.by_canonical_id_without_scenario["no_op_cov"]
    c_unmatched_op = snap.by_canonical_id_without_scenario["op_nodata"]
    c_iso_none = snap.by_canonical_id_without_scenario["iso_none"]

    assert c_both.comparison_classification == "structural_and_operational_exposure"
    assert c_st_only.comparison_classification == "structural_exposure_only"
    assert c_op_iso.comparison_classification == "operational_exposure_only"
    assert c_no_op.comparison_classification == "insufficient_operational_evidence"
    assert c_unmatched_op.comparison_classification == "insufficient_structural_evidence"
    assert c_iso_none.comparison_classification == "no_detected_exposure_in_available_data"

    # Candidate vs disclosed separation + USD inventory exclusion + unknown capacity handling
    assert c_both.operational_exposure is not None
    assert c_both.operational_exposure.relationship_evidence_tier == "mixed"
    assert c_both.operational_exposure.physical_inventory_availability == "financial_disclosure_only_excluded"
    assert c_both.operational_exposure.financial_usd_inventory_records_excluded == 1
    assert c_both.operational_exposure.scenario_outcomes is None  # hidden when include_scenario=False

    assert c_op_iso.operational_exposure is not None
    assert c_op_iso.operational_exposure.supplier_capacity_availability == "unknown"

    # Scenario-only relationships must NEVER raise actual exposure counts on op_nodata
    assert c_unmatched_op.operational_exposure is not None
    assert c_unmatched_op.operational_exposure.has_real_operational_exposure is False
    assert c_unmatched_op.operational_exposure.disclosed_or_verified_relationships_count == 0
    c_unmatched_with_scen = snap.by_canonical_id_with_scenario["op_nodata"]
    assert c_unmatched_with_scen.operational_exposure.scenario_outcomes is not None
    assert c_unmatched_with_scen.operational_exposure.scenario_outcomes.scenario_only_relationships_count == 1

    # Deterministic repeated comparison & validation errors
    cmp_a = compare_combined_entities(snap, ["both", "st_only"], include_scenario=False)
    cmp_b = compare_combined_entities(snap, ["both", "st_only"], include_scenario=False)
    assert cmp_a.model_dump() == cmp_b.model_dump()
    assert cmp_a.direct_structural_edges_between_selected == [
        {"source_company_id": "both", "target_company_id": "st_only"}
    ]

    with pytest.raises(ValueError):
        compare_combined_entities(snap, [])
    with pytest.raises(ValueError):
        compare_combined_entities(snap, ["both", "BOTH"])
    with pytest.raises(KeyError):
        compare_combined_entities(snap, ["unknown_entity"])

    dq = get_combined_data_quality(snap)
    assert dq.financial_usd_inventory_records_excluded == 1
