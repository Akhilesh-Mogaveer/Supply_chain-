"""
Strict Pydantic v2 schemas for Phase O1 multi-industry operational datasets.

Enforces stable identifiers, explicit evidence/measurement provenance, valid ISO dates,
unit requirements for non-unknown numeric quantities, and scenario-vs-real data separation.
"""

from __future__ import annotations

import re
from datetime import date
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

IndustryType = Literal["electronics", "automotive", "pharmaceuticals", "food_agriculture"]
EvidenceStatus = Literal["verified", "disclosed", "candidate", "scenario-only"]
MeasurementStatus = Literal["verified", "disclosed", "scenario", "unknown"]
IdentityStatus = Literal["verified", "candidate", "unverified"]
IdentityMatchStatus = Literal["matched_existing", "new_operational_entity"]
SourceAccessStatus = Literal["acquired", "manual_acquisition_required", "restricted"]
FacilityRole = Literal[
    "headquarters_legal",
    "manufacturing_plant",
    "rd_center",
    "distribution_warehouse",
    "processing_facility",
    "unknown",
]
InventoryClass = Literal[
    "financial_balance_sheet",
    "physical_stock",
    "scenario_physical_stock",
    "unknown",
]
BomType = Literal[
    "formulation_composition",
    "manufacturing_procurement_bom",
    "trade_commodity_reference",
    "scenario_bom",
]
CompatibilityStatus = Literal[
    "eligible",
    "conditionally_eligible",
    "ineligible",
    "unknown",
]

_ID_PATTERN = re.compile(r"^[a-z0-9][a-z0-9_\-]{0,63}$")


def normalize_identifier(value: str, field_name: str = "id") -> str:
    """Normalize and validate stable lowercase alphanumeric/underscore/hyphen identifiers."""
    cleaned = str(value).strip().lower()
    if not cleaned or not _ID_PATTERN.match(cleaned):
        raise ValueError(
            f"Invalid {field_name} '{value}': must match ^[a-z0-9][a-z0-9_-]{{0,63}}$."
        )
    return cleaned


def validate_iso_date(value: str, field_name: str = "retrieval_date") -> str:
    """Validate ISO YYYY-MM-DD date strings."""
    cleaned = str(value).strip()
    try:
        date.fromisoformat(cleaned)
    except ValueError as exc:
        raise ValueError(f"Invalid {field_name} '{value}': expected ISO YYYY-MM-DD.") from exc
    return cleaned


def validate_period(value: Optional[str]) -> Optional[str]:
    """Validate period labels such as YYYY, YYYY-QN, YYYY-MM, YYYY-MM-DD, or YYYY/YYYY."""
    if value is None:
        return None
    cleaned = str(value).strip()
    if not cleaned:
        return None
    if not re.match(
        r"^(\d{4}(-\d{2}(-\d{2})?|-Q[1-4])?|\d{4}-\d{2}-\d{2}/\d{4}-\d{2}-\d{2}|point_in_time)$",
        cleaned,
    ):
        raise ValueError(f"Invalid period format '{value}'.")
    return cleaned


class StrictOperationalModel(BaseModel):
    """Base schema stripping string whitespace and rejecting unknown keys."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class SourceRegistryEntry(StrictOperationalModel):
    """Provenance, licensing, and attribution entry for an external or internal dataset."""

    source_id: str
    source_name: str = Field(min_length=2)
    source_url: str = Field(min_length=8)
    publisher: str = Field(min_length=2)
    license: str = Field(min_length=2)
    access_method: str = Field(min_length=2)
    retrieval_date: str
    dataset_version: str = Field(min_length=1)
    usage_restrictions: str = Field(min_length=2)
    attribution_requirements: str = Field(min_length=2)
    access_status: SourceAccessStatus = "acquired"
    notes: Optional[str] = None

    @field_validator("source_id")
    @classmethod
    def _check_source_id(cls, v: str) -> str:
        return normalize_identifier(v, "source_id")

    @field_validator("source_url")
    @classmethod
    def _check_url(cls, v: str) -> str:
        if not (v.startswith("https://") or v.startswith("http://") or v.startswith("repo://")):
            raise ValueError(f"Invalid source_url '{v}': expected http(s):// or repo:// scheme.")
        return v

    @field_validator("retrieval_date")
    @classmethod
    def _check_date(cls, v: str) -> str:
        return validate_iso_date(v, "retrieval_date")


class CompanyRecord(StrictOperationalModel):
    """Pilot master company record with structural identity reconciliation."""

    company_id: str
    official_name: str = Field(min_length=2)
    industry: IndustryType
    business_role: str = Field(min_length=2)
    country: str = Field(min_length=2)
    website: str = Field(min_length=4)
    identity_verification_status: IdentityStatus
    structural_company_id: Optional[str] = None
    identity_match_status: IdentityMatchStatus
    lei: Optional[str] = None
    cik: Optional[str] = None
    public_evidence_summary: str = Field(min_length=3)
    source_id: str
    retrieval_date: str
    evidence_status: EvidenceStatus

    @field_validator("company_id", "source_id")
    @classmethod
    def _check_ids(cls, v: str, info) -> str:
        return normalize_identifier(v, info.field_name)

    @field_validator("structural_company_id")
    @classmethod
    def _check_structural_id(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        return normalize_identifier(v, "structural_company_id")

    @field_validator("retrieval_date")
    @classmethod
    def _check_date(cls, v: str) -> str:
        return validate_iso_date(v, "retrieval_date")

    @model_validator(mode="after")
    def _check_identity_match(self) -> "CompanyRecord":
        if self.identity_match_status == "matched_existing" and not self.structural_company_id:
            raise ValueError("matched_existing company must provide structural_company_id.")
        if self.structural_company_id and self.company_id != self.structural_company_id:
            raise ValueError(
                f"company_id '{self.company_id}' should equal matched structural_company_id '{self.structural_company_id}'."
            )
        return self


class FacilityRecord(StrictOperationalModel):
    """Disclosed or registered facility/establishment location for a company."""

    facility_id: str
    company_id: str
    facility_name: str = Field(min_length=2)
    facility_type: str = Field(min_length=2)
    facility_role: FacilityRole = "unknown"
    is_manufacturing_capable: bool = False
    country: str = Field(min_length=2)
    region: Optional[str] = None
    city: Optional[str] = None
    address: Optional[str] = None
    registry_identifier: Optional[str] = None
    capacity_value: Optional[float] = None
    capacity_unit: Optional[str] = None
    capacity_status: MeasurementStatus = "unknown"
    source_id: str
    retrieval_date: str
    evidence_status: EvidenceStatus

    @field_validator("facility_id", "company_id", "source_id")
    @classmethod
    def _check_ids(cls, v: str, info) -> str:
        return normalize_identifier(v, info.field_name)

    @field_validator("retrieval_date")
    @classmethod
    def _check_date(cls, v: str) -> str:
        return validate_iso_date(v, "retrieval_date")

    @model_validator(mode="after")
    def _check_capacity(self) -> "FacilityRecord":
        if self.facility_role == "headquarters_legal" and self.is_manufacturing_capable:
            raise ValueError(
                "A 'headquarters_legal' facility cannot set is_manufacturing_capable=True without manufacturing evidence."
            )
        if self.capacity_status == "unknown" and self.capacity_value is not None:
            raise ValueError("capacity_value must be None when capacity_status is 'unknown'.")
        if self.capacity_status != "unknown":
            if self.capacity_value is None or self.capacity_value < 0:
                raise ValueError("Non-unknown capacity requires non-negative capacity_value.")
            if not self.capacity_unit:
                raise ValueError("Non-unknown capacity requires capacity_unit.")
        return self


class ProductRecord(StrictOperationalModel):
    """Recorded finished or regulated product associated with a company."""

    product_id: str
    company_id: str
    product_name: str = Field(min_length=2)
    industry: IndustryType
    product_code: Optional[str] = None
    code_system: Optional[str] = None
    dosage_or_variant: Optional[str] = None
    unit_of_measure: str = Field(min_length=1)
    source_id: str
    retrieval_date: str
    evidence_status: EvidenceStatus

    @field_validator("product_id", "company_id", "source_id")
    @classmethod
    def _check_ids(cls, v: str, info) -> str:
        return normalize_identifier(v, info.field_name)

    @field_validator("retrieval_date")
    @classmethod
    def _check_date(cls, v: str) -> str:
        return validate_iso_date(v, "retrieval_date")


class ComponentRecord(StrictOperationalModel):
    """Component, active pharmaceutical ingredient, commodity, or subsystem item."""

    component_id: str
    component_name: str = Field(min_length=2)
    component_category: str = Field(min_length=2)
    industry: IndustryType
    standard_code: Optional[str] = None
    technical_specs: Optional[str] = None
    unit_of_measure: str = Field(min_length=1)
    source_id: str
    retrieval_date: str
    evidence_status: EvidenceStatus

    @field_validator("component_id", "source_id")
    @classmethod
    def _check_ids(cls, v: str, info) -> str:
        return normalize_identifier(v, info.field_name)

    @field_validator("retrieval_date")
    @classmethod
    def _check_date(cls, v: str) -> str:
        return validate_iso_date(v, "retrieval_date")


class ProductBomItemRecord(StrictOperationalModel):
    """Bill-of-materials mapping between a product and an upstream component/ingredient."""

    bom_item_id: str
    product_id: str
    component_id: str
    company_id: str
    bom_type: BomType = "formulation_composition"
    technical_spec: Optional[str] = None
    quantity_per_unit: Optional[float] = None
    quantity_unit: Optional[str] = None
    measurement_status: MeasurementStatus = "unknown"
    source_id: str
    retrieval_date: str
    evidence_status: EvidenceStatus

    @field_validator("bom_item_id", "product_id", "component_id", "company_id", "source_id")
    @classmethod
    def _check_ids(cls, v: str, info) -> str:
        return normalize_identifier(v, info.field_name)

    @field_validator("retrieval_date")
    @classmethod
    def _check_date(cls, v: str) -> str:
        return validate_iso_date(v, "retrieval_date")

    @model_validator(mode="after")
    def _check_qty(self) -> "ProductBomItemRecord":
        if self.measurement_status != "unknown" and self.quantity_per_unit is not None:
            if not self.quantity_unit:
                raise ValueError("quantity_unit is required when quantity_per_unit is populated.")
        return self


class SupplierCapabilityRecord(StrictOperationalModel):
    """Supplier capability / production scope record without fabricated capacity."""

    capability_id: str
    company_id: str
    component_id: Optional[str] = None
    product_id: Optional[str] = None
    capability_type: str = Field(min_length=2)
    annual_capacity_value: Optional[float] = None
    capacity_unit: Optional[str] = None
    period: Optional[str] = None
    measurement_status: MeasurementStatus = "unknown"
    lead_time_days: Optional[float] = None
    lead_time_status: MeasurementStatus = "unknown"
    source_id: str
    retrieval_date: str
    evidence_status: EvidenceStatus

    @field_validator("capability_id", "company_id", "source_id")
    @classmethod
    def _check_ids(cls, v: str, info) -> str:
        return normalize_identifier(v, info.field_name)

    @field_validator("component_id", "product_id")
    @classmethod
    def _check_opt_ids(cls, v: Optional[str], info) -> Optional[str]:
        if v is None or not v.strip():
            return None
        return normalize_identifier(v, info.field_name)

    @field_validator("period")
    @classmethod
    def _check_period(cls, v: Optional[str]) -> Optional[str]:
        return validate_period(v)

    @field_validator("retrieval_date")
    @classmethod
    def _check_date(cls, v: str) -> str:
        return validate_iso_date(v, "retrieval_date")

    @model_validator(mode="after")
    def _check_capability(self) -> "SupplierCapabilityRecord":
        if not self.component_id and not self.product_id:
            raise ValueError("SupplierCapabilityRecord requires at least component_id or product_id.")
        if self.measurement_status != "unknown":
            if self.annual_capacity_value is None or not self.capacity_unit:
                raise ValueError("Non-unknown capability measurement requires annual_capacity_value and capacity_unit.")
        return self


class SupplyRelationshipRecord(StrictOperationalModel):
    """Directed supplier-to-customer operational relationship with explicit evidence status."""

    relationship_id: str
    supplier_id: str
    customer_id: str
    component_id: Optional[str] = None
    product_id: Optional[str] = None
    relationship_type: str = "structural_candidate"
    evidence_status: EvidenceStatus
    relationship_scope: str = Field(min_length=2)
    evidence_url: Optional[str] = None
    supporting_excerpt: Optional[str] = None
    evidence_date: Optional[str] = None
    source_id: str
    retrieval_date: str
    period: Optional[str] = None
    provenance_note: str = Field(min_length=3)

    @field_validator("relationship_id", "supplier_id", "customer_id", "source_id")
    @classmethod
    def _check_ids(cls, v: str, info) -> str:
        return normalize_identifier(v, info.field_name)

    @field_validator("component_id", "product_id")
    @classmethod
    def _check_opt_ids(cls, v: Optional[str], info) -> Optional[str]:
        if v is None or not v.strip():
            return None
        return normalize_identifier(v, info.field_name)

    @field_validator("period")
    @classmethod
    def _check_period(cls, v: Optional[str]) -> Optional[str]:
        return validate_period(v)

    @field_validator("retrieval_date")
    @classmethod
    def _check_date(cls, v: str) -> str:
        return validate_iso_date(v, "retrieval_date")

    @field_validator("evidence_date")
    @classmethod
    def _check_ev_date(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        return validate_iso_date(v, "evidence_date")

    @model_validator(mode="after")
    def _check_no_self_loop_or_fake_verified(self) -> "SupplyRelationshipRecord":
        if self.supplier_id == self.customer_id:
            raise ValueError(f"Self-loop supplier_id == customer_id ('{self.supplier_id}') is not permitted.")
        if self.source_id == "src_openfda_ndc":
            raise ValueError(
                "Drug composition records from 'src_openfda_ndc' belong in ProductBomItemRecord, not SupplyRelationshipRecord."
            )
        if self.evidence_status in {"verified", "disclosed"}:
            if not self.evidence_url or not self.supporting_excerpt or not self.evidence_date:
                raise ValueError(
                    "Relationships marked 'verified' or 'disclosed' require evidence_url, supporting_excerpt, and evidence_date."
                )
            if self.source_id == "src_sectivia_relations":
                raise ValueError(
                    "Baseline Sectivia candidate links cannot be silently marked 'verified' or 'disclosed' without primary source evidence."
                )
        return self


class InventoryRecord(StrictOperationalModel):
    """Company or facility inventory balance/quantity with mandatory measurement status and unit."""

    inventory_id: str
    company_id: str
    facility_id: Optional[str] = None
    item_id: Optional[str] = None
    item_type: str = Field(min_length=2)
    inventory_class: InventoryClass = "unknown"
    usable_for_physical_stock: bool = False
    quantity_or_value: Optional[float] = None
    unit: Optional[str] = None
    period: str
    measurement_status: MeasurementStatus
    source_id: str
    retrieval_date: str
    provenance_note: str = Field(min_length=3)

    @field_validator("inventory_id", "company_id", "source_id")
    @classmethod
    def _check_ids(cls, v: str, info) -> str:
        return normalize_identifier(v, info.field_name)

    @field_validator("facility_id", "item_id")
    @classmethod
    def _check_opt_ids(cls, v: Optional[str], info) -> Optional[str]:
        if v is None or not v.strip():
            return None
        return normalize_identifier(v, info.field_name)

    @field_validator("period")
    @classmethod
    def _check_period(cls, v: str) -> str:
        checked = validate_period(v)
        if not checked:
            raise ValueError("InventoryRecord period cannot be empty.")
        return checked

    @field_validator("retrieval_date")
    @classmethod
    def _check_date(cls, v: str) -> str:
        return validate_iso_date(v, "retrieval_date")

    @model_validator(mode="after")
    def _check_measurement(self) -> "InventoryRecord":
        unit_upper = (self.unit or "").strip().upper()
        if self.inventory_class == "financial_balance_sheet" or unit_upper == "USD":
            if self.usable_for_physical_stock:
                raise ValueError(
                    "Financial USD inventory balance cannot set usable_for_physical_stock=True."
                )
        if self.measurement_status == "unknown":
            if self.quantity_or_value is not None or self.usable_for_physical_stock:
                raise ValueError("Unknown inventory cannot set numeric quantity_or_value or usable_for_physical_stock=True.")
        else:
            if self.quantity_or_value is None or self.quantity_or_value < 0:
                raise ValueError("Non-unknown inventory record requires non-negative quantity_or_value.")
            if not self.unit:
                raise ValueError("Non-unknown inventory record requires explicit unit.")
        return self


class BuyerRequirementRecord(StrictOperationalModel):
    """Buyer demand/requirement record strictly distinguishing verified/disclosed vs scenario."""

    requirement_id: str
    buyer_company_id: str
    component_id: Optional[str] = None
    product_id: Optional[str] = None
    demand_value: Optional[float] = None
    unit: Optional[str] = None
    period: str
    measurement_status: MeasurementStatus
    source_id: str
    retrieval_date: str
    provenance_note: str = Field(min_length=3)

    @field_validator("requirement_id", "buyer_company_id", "source_id")
    @classmethod
    def _check_ids(cls, v: str, info) -> str:
        return normalize_identifier(v, info.field_name)

    @field_validator("component_id", "product_id")
    @classmethod
    def _check_opt_ids(cls, v: Optional[str], info) -> Optional[str]:
        if v is None or not v.strip():
            return None
        return normalize_identifier(v, info.field_name)

    @field_validator("period")
    @classmethod
    def _check_period(cls, v: str) -> str:
        checked = validate_period(v)
        if not checked:
            raise ValueError("BuyerRequirementRecord period cannot be empty.")
        return checked

    @field_validator("retrieval_date")
    @classmethod
    def _check_date(cls, v: str) -> str:
        return validate_iso_date(v, "retrieval_date")

    @model_validator(mode="after")
    def _check_requirement(self) -> "BuyerRequirementRecord":
        if not self.component_id and not self.product_id:
            raise ValueError("BuyerRequirementRecord requires at least component_id or product_id.")
        if self.measurement_status != "unknown":
            if self.demand_value is None or self.demand_value < 0 or not self.unit:
                raise ValueError("Non-unknown buyer requirement requires non-negative demand_value and unit.")
        return self
