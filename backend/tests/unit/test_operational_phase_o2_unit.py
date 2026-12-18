"""Unit tests for Phase O2 semantic guards, physical inventory rules, and compatibility evaluation."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest
from pydantic import ValidationError

BACKEND_ROOT = Path(__file__).resolve().parents[2]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sccs_operational.compatibility import (  # noqa: E402
    assess_alternative_suppliers,
    evaluate_physical_inventory,
)
from sccs_operational.schemas import (  # noqa: E402
    CompanyRecord,
    ComponentRecord,
    FacilityRecord,
    InventoryRecord,
    ProductBomItemRecord,
    ProductRecord,
    SupplierCapabilityRecord,
    SupplyRelationshipRecord,
)


def _sample_company(cid: str, name: str, ind: str, role: str) -> CompanyRecord:
    return CompanyRecord(
        company_id=cid,
        official_name=name,
        industry=ind,  # type: ignore[arg-type]
        business_role=role,
        country="USA",
        website="https://example.org",
        identity_verification_status="verified",
        structural_company_id=None,
        identity_match_status="new_operational_entity",
        public_evidence_summary="SEC EDGAR",
        source_id="src_sec_edgar",
        retrieval_date="2026-12-17",
        evidence_status="verified",
    )


def test_financial_inventory_cannot_enter_physical_stock_calculations() -> None:
    """Financial USD inventory records must fail validation if flagged usable and be excluded from physical stock math."""
    with pytest.raises(ValidationError):
        InventoryRecord(
            inventory_id="inv_bad_fin",
            company_id="nvda",
            item_type="USD balance",
            inventory_class="financial_balance_sheet",
            usable_for_physical_stock=True,
            quantity_or_value=1000.0,
            unit="USD",
            period="2026-10-25",
            measurement_status="disclosed",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            provenance_note="Must reject USD marked as usable physical stock",
        )

    fin_rec = InventoryRecord(
        inventory_id="inv_fin_usd",
        company_id="nvda",
        item_type="Financial Inventory Balance",
        inventory_class="financial_balance_sheet",
        usable_for_physical_stock=False,
        quantity_or_value=39724000000.0,
        unit="USD",
        period="2026-10-25",
        measurement_status="disclosed",
        source_id="src_sec_edgar",
        retrieval_date="2026-12-17",
        provenance_note="SEC XBRL USD balance",
    )
    scen_rec = InventoryRecord(
        inventory_id="scen_inv_phys",
        company_id="nvda",
        item_id="comp_hbm",
        item_type="Scenario buffer",
        inventory_class="scenario_physical_stock",
        usable_for_physical_stock=True,
        quantity_or_value=500.0,
        unit="memory_stack",
        period="2026-Q4",
        measurement_status="scenario",
        source_id="src_phase_o1_scenario",
        retrieval_date="2026-12-17",
        provenance_note="Scenario buffer stock",
    )

    real_only = evaluate_physical_inventory("nvda", [fin_rec, scen_rec], include_scenario=False)
    assert real_only.availability_status == "unknown"
    assert real_only.physical_quantity is None
    assert real_only.excluded_financial_records == 1
    assert real_only.excluded_scenario_records == 1

    with_scen = evaluate_physical_inventory("nvda", [fin_rec, scen_rec], item_id="comp_hbm", include_scenario=True)
    assert with_scen.availability_status == "scenario_available"
    assert with_scen.physical_quantity == 500.0
    assert with_scen.unit == "memory_stack"
    assert with_scen.excluded_financial_records == 1


def test_headquarters_cannot_be_classified_as_manufacturing_facility() -> None:
    """Legal headquarters must reject is_manufacturing_capable=True and fail facility readiness checks."""
    with pytest.raises(ValidationError):
        FacilityRecord(
            facility_id="fac_bad_hq",
            company_id="amd",
            facility_name="Legal Office",
            facility_type="Corporate HQ",
            facility_role="headquarters_legal",
            is_manufacturing_capable=True,
            country="US",
            source_id="src_gleif_api",
            retrieval_date="2026-12-17",
            evidence_status="verified",
        )


def test_candidate_relationships_cannot_be_silently_promoted_to_verified() -> None:
    """Verified/disclosed relationships require primary evidence fields and cannot masquerade Sectivia candidate or FDA BOM links."""
    with pytest.raises(ValidationError):
        SupplyRelationshipRecord(
            relationship_id="rel_unverified_promote",
            supplier_id="mu",
            customer_id="dell",
            evidence_status="verified",
            relationship_scope="Silent promotion without URL/excerpt",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            provenance_note="Missing evidence URL",
        )

    with pytest.raises(ValidationError):
        SupplyRelationshipRecord(
            relationship_id="rel_sectivia_promote",
            supplier_id="mu",
            customer_id="dell",
            evidence_status="disclosed",
            relationship_scope="Baseline Sectivia edge",
            evidence_url="repo://data/processed/clean_relations.csv",
            supporting_excerpt="mu -> dell",
            evidence_date="2026-12-17",
            source_id="src_sectivia_relations",
            retrieval_date="2026-12-17",
            provenance_note="Cannot mark baseline candidate as disclosed",
        )

    with pytest.raises(ValidationError):
        SupplyRelationshipRecord(
            relationship_id="rel_fda_comp",
            supplier_id="pfe",
            customer_id="jnj",
            evidence_status="candidate",
            relationship_scope="Drug ingredient composition is not procurement",
            source_id="src_openfda_ndc",
            retrieval_date="2026-12-17",
            provenance_note="OpenFDA composition guard",
        )


def test_product_compatibility_unknown_capacity_and_scenario_isolation() -> None:
    """Verify compatibility checks spec match, rejects HQ-only firms, leaves capacity unknown, and hides scenario values."""
    companies = [
        _sample_company("nvda", "NVIDIA", "electronics", "GPU Designer"),
        _sample_company("intc", "Intel", "electronics", "IDM & Foundry"),
        _sample_company("amd", "AMD", "electronics", "Fabless CPU/GPU"),
        _sample_company("pfe", "Pfizer", "pharmaceuticals", "Pharma OEM"),
    ]
    facilities = [
        FacilityRecord(
            facility_id="fac_intc_fab",
            company_id="intc",
            facility_name="Intel Oregon Fab",
            facility_type="Wafer Fab",
            facility_role="manufacturing_plant",
            is_manufacturing_capable=True,
            country="US",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
        FacilityRecord(
            facility_id="fac_amd_hq",
            company_id="amd",
            facility_name="AMD HQ",
            facility_type="HQ",
            facility_role="headquarters_legal",
            is_manufacturing_capable=False,
            country="US",
            source_id="src_gleif_api",
            retrieval_date="2026-12-17",
            evidence_status="verified",
        ),
    ]
    components = [
        ComponentRecord(
            component_id="comp_wafer_euv",
            component_name="EUV CoWoS Wafer",
            component_category="Semiconductor Wafer",
            industry="electronics",
            technical_specs="EUV lithography + CoWoS packaging",
            unit_of_measure="wafer_300mm",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        )
    ]
    caps = [
        SupplierCapabilityRecord(
            capability_id="cap_intc_real",
            company_id="intc",
            component_id="comp_wafer_euv",
            capability_type="EUV lithography and EMIB packaging",
            annual_capacity_value=None,
            capacity_unit=None,
            period="2025",
            measurement_status="unknown",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="disclosed",
        ),
        SupplierCapabilityRecord(
            capability_id="scen_cap_intc",
            company_id="intc",
            component_id="comp_wafer_euv",
            capability_type="Scenario wafer assumption",
            annual_capacity_value=50000.0,
            capacity_unit="wafer_300mm",
            period="2026",
            measurement_status="scenario",
            source_id="src_phase_o1_scenario",
            retrieval_date="2026-12-17",
            evidence_status="scenario-only",
        ),
    ]

    # When requiring EUV + CoWoS, Intel fails technical_spec_compatible (no CoWoS),
    # and its capacity remains strictly 'unknown' when include_scenario=False.
    res_strict = assess_alternative_suppliers(
        buyer_company_id="nvda",
        component_id="comp_wafer_euv",
        companies=companies,
        facilities=facilities,
        products=[],
        components=components,
        bom_items=[],
        capabilities=caps,
        relationships=[],
        inventories=[],
        required_spec_keywords=["EUV", "CoWoS"],
        include_scenario=False,
    )
    by_id = {r.candidate_supplier_id: r for r in res_strict}
    assert by_id["intc"].eligibility == "ineligible"
    assert by_id["intc"].technical_spec_compatible is False
    assert by_id["intc"].capacity_availability == "unknown"
    assert by_id["intc"].capacity_value is None

    assert by_id["amd"].eligibility == "ineligible"
    assert by_id["amd"].headquarters_only is True
    assert by_id["amd"].has_manufacturing_facility is False

    assert by_id["pfe"].eligibility == "ineligible"
    assert by_id["pfe"].component_category_compatible is False

    # Relaxed to EUV only: Intel becomes conditionally_eligible with unknown capacity (not unlimited)
    res_euv = assess_alternative_suppliers(
        buyer_company_id="nvda",
        component_id="comp_wafer_euv",
        companies=companies,
        facilities=facilities,
        products=[],
        components=components,
        bom_items=[],
        capabilities=caps,
        relationships=[],
        inventories=[],
        required_spec_keywords=["EUV"],
        include_scenario=False,
    )
    intc_euv = next(r for r in res_euv if r.candidate_supplier_id == "intc")
    assert intc_euv.eligibility == "conditionally_eligible"
    assert intc_euv.capacity_availability == "unknown"
    assert intc_euv.capacity_value is None
