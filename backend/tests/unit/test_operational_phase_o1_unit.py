"""Unit tests for Phase O1 operational schemas, source registry, CSV/Excel ingestion, and profiling."""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd
import pytest
from pydantic import ValidationError

BACKEND_ROOT = Path(__file__).resolve().parents[2]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sccs_operational.ingestion import export_models_to_csv, ingest_operational_table  # noqa: E402
from sccs_operational.registry import SourceRegistry  # noqa: E402
from sccs_operational.schemas import (  # noqa: E402
    BuyerRequirementRecord,
    CompanyRecord,
    InventoryRecord,
    SourceRegistryEntry,
    SupplierCapabilityRecord,
    SupplyRelationshipRecord,
)


def _sample_registry() -> SourceRegistry:
    return SourceRegistry(
        [
            SourceRegistryEntry(
                source_id="src_sec_edgar",
                source_name="SEC EDGAR",
                source_url="https://data.sec.gov/submissions/",
                publisher="U.S. SEC",
                license="Public Domain",
                access_method="REST API",
                retrieval_date="2026-12-17",
                dataset_version="v1",
                usage_restrictions="Rate limit compliant",
                attribution_requirements="Cite SEC EDGAR",
                access_status="acquired",
            ),
            SourceRegistryEntry(
                source_id="src_phase_o1_scenario",
                source_name="Scenario Store",
                source_url="repo://data/operational/scenarios/",
                publisher="SCCS",
                license="Synthetic Scenario Only",
                access_method="Local CSV",
                retrieval_date="2026-12-17",
                dataset_version="v1",
                usage_restrictions="Scenario-only",
                attribution_requirements="Label scenario-only",
                access_status="acquired",
            ),
        ]
    )


def test_schema_validation_and_unit_date_guards() -> None:
    """Verify stable ID normalization, date checks, unit requirements, and self-loop rejection."""
    comp = CompanyRecord(
        company_id=" NVDA ",
        official_name="NVIDIA Corporation",
        industry="electronics",
        business_role="GPU Designer",
        country="USA",
        website="https://www.nvidia.com",
        identity_verification_status="verified",
        structural_company_id="nvda",
        identity_match_status="matched_existing",
        public_evidence_summary="SEC EDGAR CIK 0001045810",
        source_id="src_sec_edgar",
        retrieval_date="2026-12-17",
        evidence_status="verified",
    )
    assert comp.company_id == "nvda"

    with pytest.raises(ValidationError):
        InventoryRecord(
            inventory_id="inv_bad_unit",
            company_id="nvda",
            item_type="Chips",
            quantity_or_value=500.0,
            unit=None,
            period="2026",
            measurement_status="disclosed",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            provenance_note="Missing unit must fail",
        )

    with pytest.raises(ValidationError):
        InventoryRecord(
            inventory_id="inv_bad_date",
            company_id="nvda",
            item_type="Chips",
            quantity_or_value=None,
            unit=None,
            period="2026",
            measurement_status="unknown",
            source_id="src_sec_edgar",
            retrieval_date="17-12-2026",
            provenance_note="Non-ISO date must fail",
        )

    with pytest.raises(ValidationError):
        SupplyRelationshipRecord(
            relationship_id="rel_self",
            supplier_id="nvda",
            customer_id="nvda",
            evidence_status="candidate",
            relationship_scope="Self-loop must fail",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            provenance_note="Self loop check",
        )

    with pytest.raises(ValidationError):
        SupplierCapabilityRecord(
            capability_id="cap_no_item",
            company_id="nvda",
            capability_type="Foundry",
            measurement_status="unknown",
            source_id="src_sec_edgar",
            retrieval_date="2026-12-17",
            evidence_status="candidate",
        )


def test_license_metadata_validation_and_duplicate_sources() -> None:
    """Verify SourceRegistry rejects invalid URLs, missing license metadata, and duplicate IDs."""
    with pytest.raises(ValidationError):
        SourceRegistryEntry(
            source_id="src_bad_url",
            source_name="Bad Source",
            source_url="ftp://invalid.example.org/data.csv",
            publisher="Test",
            license="CC0",
            access_method="CSV",
            retrieval_date="2026-12-17",
            dataset_version="1.0",
            usage_restrictions="None",
            attribution_requirements="Cite Test",
        )

    res = SourceRegistry.from_raw_records(
        [
            {
                "source_id": "src_a",
                "source_name": "Source A",
                "source_url": "https://example.org/a.csv",
                "publisher": "Pub A",
                "license": "CC0",
                "access_method": "CSV",
                "retrieval_date": "2026-12-17",
                "dataset_version": "1.0",
                "usage_restrictions": "None",
                "attribution_requirements": "Cite A",
            },
            {
                "source_id": "src_a",
                "source_name": "Source A Dup",
                "source_url": "https://example.org/a2.csv",
                "publisher": "Pub A",
                "license": "CC0",
                "access_method": "CSV",
                "retrieval_date": "2026-12-17",
                "dataset_version": "1.0",
                "usage_restrictions": "None",
                "attribution_requirements": "Cite A",
            },
            {
                "source_id": "src_missing_lic",
                "source_name": "Missing License",
                "source_url": "https://example.org/b.csv",
                "publisher": "Pub B",
                "license": "",
                "access_method": "CSV",
                "retrieval_date": "2026-12-17",
                "dataset_version": "1.0",
                "usage_restrictions": "None",
                "attribution_requirements": "Cite B",
            },
        ]
    )
    assert "src_a" in res.valid_entries
    assert res.duplicate_source_ids == ["src_a"]
    assert len(res.errors) == 2


def test_csv_and_excel_ingestion_duplicates_unknown_refs_and_scenario_separation(
    tmp_path: Path,
) -> None:
    """Verify CSV/Excel ingestion preserves raw rows and detects duplicates, missing sources, unknown companies, and scenario leaks."""
    registry = _sample_registry()
    known_companies = {"nvda", "tsm"}

    # 1. CSV with duplicate key, unknown company reference, and missing source evidence
    rel_csv = tmp_path / "relations.csv"
    pd.DataFrame(
        [
            {
                "relationship_id": "rel_1",
                "supplier_id": "tsm",
                "customer_id": "nvda",
                "component_id": None,
                "product_id": None,
                "evidence_status": "candidate",
                "relationship_scope": "Wafer supply",
                "source_id": "src_sec_edgar",
                "retrieval_date": "2026-12-17",
                "period": "2026",
                "provenance_note": "Valid candidate",
            },
            {
                "relationship_id": "rel_1",
                "supplier_id": "tsm",
                "customer_id": "unknown_firm",
                "component_id": None,
                "product_id": None,
                "evidence_status": "scenario-only",
                "relationship_scope": "Duplicate + bad ref + leaked scenario status",
                "source_id": "src_unregistered",
                "retrieval_date": "2026-12-17",
                "period": "2026",
                "provenance_note": "Contaminated row",
            },
        ]
    ).to_csv(rel_csv, index=False)

    raw_rows, valid_models, report = ingest_operational_table(
        table_name="supply_relationships",
        file_path=rel_csv,
        model_cls=SupplyRelationshipRecord,
        primary_key="relationship_id",
        required_columns=[
            "relationship_id",
            "supplier_id",
            "customer_id",
            "evidence_status",
            "relationship_scope",
            "source_id",
            "retrieval_date",
        ],
        company_ref_fields=("supplier_id", "customer_id"),
        known_company_ids=known_companies,
        source_registry=registry,
        is_scenario_dataset=False,
    )
    assert len(raw_rows) == 2
    assert report.raw_row_count == 2
    assert report.duplicate_id_count == 1
    assert report.duplicate_ids == ["rel_1"]
    assert "customer_id=unknown_firm" in report.unknown_company_refs
    assert "src_unregistered" in report.unknown_source_refs
    assert len(report.scenario_contamination_errors) == 1

    # 2. Excel (.xlsx) ingestion & scenario dataset rejecting 'verified' tag
    scen_xlsx = tmp_path / "scenario_reqs.xlsx"
    pd.DataFrame(
        [
            {
                "requirement_id": "req_fake_verified",
                "buyer_company_id": "nvda",
                "component_id": "comp_wafer",
                "product_id": None,
                "demand_value": "1000",
                "unit": "wafers",
                "period": "2026",
                "measurement_status": "verified",
                "source_id": "src_phase_o1_scenario",
                "retrieval_date": "2026-12-17",
                "provenance_note": "Improper verified label in scenario file",
            }
        ]
    ).to_excel(scen_xlsx, index=False)

    raw_x, _, rep_x = ingest_operational_table(
        table_name="scenario_buyer_requirements",
        file_path=scen_xlsx,
        model_cls=BuyerRequirementRecord,
        primary_key="requirement_id",
        required_columns=[
            "requirement_id",
            "buyer_company_id",
            "period",
            "measurement_status",
            "source_id",
            "retrieval_date",
        ],
        company_ref_fields=("buyer_company_id",),
        known_company_ids=known_companies,
        source_registry=registry,
        is_scenario_dataset=True,
    )
    assert len(raw_x) == 1
    assert len(rep_x.scenario_contamination_errors) == 1

    # Empty CSV header preservation helper check
    empty_out = tmp_path / "empty_caps.csv"
    export_models_to_csv([], empty_out, SupplierCapabilityRecord)
    df_empty = pd.read_csv(empty_out)
    assert "capability_id" in df_empty.columns
    assert len(df_empty) == 0
