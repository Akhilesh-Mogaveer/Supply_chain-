"""
Phase O1 SCCS Operational Intelligence foundation package.
Isolated from the structural Phases 1-6 engine (`sccs`) and existing REST API (`app`).
"""

from sccs_operational.scenario_validation import (
    ScenarioConsistencyError,
    ScenarioConsistencyReport,
    validate_scenario_consistency,
)
from sccs_operational.schemas import (
    BomType,
    BuyerRequirementRecord,
    CompanyRecord,
    CompatibilityStatus,
    ComponentRecord,
    EvidenceStatus,
    FacilityRecord,
    FacilityRole,
    IdentityStatus,
    IndustryType,
    InventoryClass,
    InventoryRecord,
    MeasurementStatus,
    ProductBomItemRecord,
    ProductRecord,
    SourceRegistryEntry,
    SupplierCapabilityRecord,
    SupplyRelationshipRecord,
)
from sccs_operational.simulator import (
    OperationalSimulationRequest,
    run_multi_operational_simulation,
    run_operational_simulation,
)

__all__ = [
    "BomType",
    "BuyerRequirementRecord",
    "CompanyRecord",
    "CompatibilityStatus",
    "ComponentRecord",
    "EvidenceStatus",
    "FacilityRecord",
    "FacilityRole",
    "IdentityStatus",
    "IndustryType",
    "InventoryClass",
    "InventoryRecord",
    "MeasurementStatus",
    "OperationalSimulationRequest",
    "ProductBomItemRecord",
    "ProductRecord",
    "ScenarioConsistencyError",
    "ScenarioConsistencyReport",
    "SourceRegistryEntry",
    "SupplierCapabilityRecord",
    "SupplyRelationshipRecord",
    "run_multi_operational_simulation",
    "run_operational_simulation",
    "validate_scenario_consistency",
]
