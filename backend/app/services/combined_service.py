"""Cached service adapter exposing `sccs_combined` through the FastAPI backend."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional

from app.core.dependencies import EngineRegistry
from app.core.exceptions import (
    CompanyNotFoundError,
    InvalidSimulationRequestError,
    ResourceDataUnavailableError,
)
from app.services.network_service import (
    load_criticality_dataframe,
    load_network_metrics_dataframes,
    load_vulnerability_dataframe,
)
from app.services.operational_service import get_operational_snapshot
from app.utils.path_utils import resolve_processed_dataset_paths, resolve_results_file
from sccs_combined.schemas import (
    ComparisonClassification,
    EvidenceProvenanceTier,
    MappingStatus,
)
from sccs_combined.service import (
    CombinedIntelligenceSnapshot,
    build_combined_snapshot,
    compare_combined_entities,
    get_combined_data_quality,
    get_combined_overview,
    list_combined_components,
    list_combined_exposure,
    resolve_combined_entity,
)

_COMBINED_SNAPSHOT_KEY = "combined_intelligence_snapshot_o6"

_OP_PROCESSED_FILENAMES = (
    "source_registry.csv",
    "companies_master.csv",
    "facilities.csv",
    "products.csv",
    "components.csv",
    "product_bom_items.csv",
    "supplier_capabilities.csv",
    "supply_relationships.csv",
    "inventory.csv",
    "buyer_requirements.csv",
)
_OP_SCENARIO_FILENAMES = (
    "scenario_supply_relationships.csv",
    "scenario_supplier_capabilities.csv",
    "scenario_inventory.csv",
    "scenario_buyer_requirements.csv",
)


def _watched_combined_files(registry: EngineRegistry) -> tuple[Path, ...]:
    companies_path, relations_path = resolve_processed_dataset_paths(registry.settings)
    structural_paths = [
        companies_path,
        relations_path,
        resolve_results_file(registry.settings, "analysis", "advanced_network_metrics.csv"),
        resolve_results_file(registry.settings, "analysis", "critical_company_analysis.csv"),
        resolve_results_file(registry.settings, "risk_intelligence", "supplier_criticality_ranking.csv"),
        resolve_results_file(registry.settings, "risk_intelligence", "supplier_vulnerability_ranking.csv"),
    ]
    op_root = registry.settings.resolved_data_dir / "operational"
    op_paths = [op_root / "processed" / n for n in _OP_PROCESSED_FILENAMES] + [
        op_root / "scenarios" / n for n in _OP_SCENARIO_FILENAMES
    ]
    return tuple(structural_paths + op_paths)


def get_combined_snapshot(
    registry: EngineRegistry,
    refresh: bool = False,
) -> CombinedIntelligenceSnapshot:
    """Build or return cached immutable `CombinedIntelligenceSnapshot`."""
    if refresh:
        registry.invalidate_artifact(_COMBINED_SNAPSHOT_KEY)

    watched = _watched_combined_files(registry)

    def _loader() -> CombinedIntelligenceSnapshot:
        try:
            G = registry.get_master_graph()
            orig_nodes = G.number_of_nodes()
            orig_edges = G.number_of_edges()
            adv_df, role_df = load_network_metrics_dataframes(registry)
            crit_df = load_criticality_dataframe(registry)
            vuln_df = load_vulnerability_dataframe(registry)
            op_snapshot = get_operational_snapshot(registry, refresh=refresh)
            snapshot = build_combined_snapshot(
                G=G,
                adv_df=adv_df,
                role_df=role_df,
                crit_df=crit_df,
                vuln_df=vuln_df,
                bundle=op_snapshot.bundle,
                consistency=op_snapshot.consistency,
            )
            assert G.number_of_nodes() == orig_nodes and G.number_of_edges() == orig_edges
            return snapshot
        except ResourceDataUnavailableError:
            raise
        except Exception as exc:
            raise ResourceDataUnavailableError(
                "Combined structural and operational datasets could not be reconciled cleanly."
            ) from exc

    return registry.get_or_load_cached(_COMBINED_SNAPSHOT_KEY, watched, _loader)


def get_overview(
    registry: EngineRegistry,
    include_scenario: bool = False,
    refresh: bool = False,
) -> Dict[str, Any]:
    """Return Combined Overview report as JSON-safe dictionary."""
    snapshot = get_combined_snapshot(registry, refresh=refresh)
    return get_combined_overview(snapshot, include_scenario=include_scenario).model_dump()


def get_company(
    registry: EngineRegistry,
    company_id: str,
    include_scenario: bool = False,
) -> Dict[str, Any]:
    """Return Combined comparison record for one company ID (404 if missing)."""
    snapshot = get_combined_snapshot(registry)
    try:
        record = resolve_combined_entity(snapshot, company_id, include_scenario=include_scenario)
    except KeyError as exc:
        raise CompanyNotFoundError(
            f"Company '{company_id}' was not found in reconciled structural or operational records."
        ) from exc
    return record.model_dump()


def get_exposure_list(
    registry: EngineRegistry,
    industry: Optional[str] = None,
    sector: Optional[str] = None,
    classification: Optional[ComparisonClassification] = None,
    mapping_status: Optional[MappingStatus] = None,
    evidence_tier: Optional[EvidenceProvenanceTier] = None,
    include_scenario: bool = False,
    search: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> Dict[str, Any]:
    """Return filtered and paginated combined exposure records."""
    snapshot = get_combined_snapshot(registry)
    items, total = list_combined_exposure(
        snapshot=snapshot,
        industry=industry,
        sector=sector,
        classification=classification,
        mapping_status=mapping_status,
        evidence_tier=evidence_tier,
        include_scenario=include_scenario,
        search=search,
        limit=limit,
        offset=offset,
    )
    return {
        "total_count": total,
        "limit": limit,
        "offset": offset,
        "include_scenario": include_scenario,
        "items": [item.model_dump() for item in items],
    }


def get_components_list(
    registry: EngineRegistry,
    industry: Optional[str] = None,
    component_id: Optional[str] = None,
    limited_alternatives_only: bool = False,
    include_scenario: bool = False,
    limit: int = 50,
    offset: int = 0,
) -> Dict[str, Any]:
    """Return component-level combined exposure & alternative scarcity report."""
    snapshot = get_combined_snapshot(registry)
    items, total = list_combined_components(
        snapshot=snapshot,
        industry=industry,
        component_id=component_id,
        limited_alternatives_only=limited_alternatives_only,
        include_scenario=include_scenario,
        limit=limit,
        offset=offset,
    )
    return {
        "total_count": total,
        "limit": limit,
        "offset": offset,
        "include_scenario": include_scenario,
        "items": [item.model_dump() for item in items],
    }


def get_data_quality(
    registry: EngineRegistry,
    refresh: bool = False,
) -> Dict[str, Any]:
    """Return Combined mapping, missing-metric, and operational gap audit."""
    snapshot = get_combined_snapshot(registry, refresh=refresh)
    return get_combined_data_quality(snapshot).model_dump()


def compare_companies(
    registry: EngineRegistry,
    company_ids: List[str],
    include_scenario: bool = False,
) -> Dict[str, Any]:
    """Compare selected companies deterministically without inventing a combined score."""
    snapshot = get_combined_snapshot(registry)
    try:
        result = compare_combined_entities(
            snapshot=snapshot,
            company_ids=company_ids,
            include_scenario=include_scenario,
        )
    except KeyError as exc:
        raise CompanyNotFoundError(str(exc).strip("'\"")) from exc
    except ValueError as exc:
        raise InvalidSimulationRequestError(str(exc)) from exc
    return result.model_dump()
