"""Phase 6 validation report reader service (read-only, no expensive recomputation on GET)."""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

from app.core.dependencies import EngineRegistry
from app.core.exceptions import ResourceDataUnavailableError
from app.utils.path_utils import resolve_results_file
from app.utils.response_utils import dataframe_to_records, paginate_items, to_json_safe


def get_validation_summary(registry: EngineRegistry) -> Dict[str, Any]:
    """Load verified Phase 6 validation summary JSON without triggering heavy recomputation."""
    json_path = resolve_results_file(
        registry.settings, "validation", "phase6_validation_summary.json"
    )
    payload = registry.require_json_cached(
        "validation:summary_json", json_path, "Phase 6 validation summary"
    )
    return to_json_safe(payload)


def get_rank_stability(
    registry: EngineRegistry,
    search: Optional[str] = None,
    consistently_top_10: Optional[bool] = None,
    consistently_top_20: Optional[bool] = None,
    page: int = 1,
    page_size: int = 50,
) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """Load verified Phase 6 criticality rank stability results with pagination and filtering."""
    csv_path = resolve_results_file(
        registry.settings, "validation", "criticality_rank_stability.csv"
    )
    df = registry.load_csv_cached("validation:rank_stability_csv", csv_path)
    if df is None:
        raise ResourceDataUnavailableError("Phase 6 rank stability report is unavailable.")

    if consistently_top_10 is not None:
        df = df[df["consistently_top_10"] == bool(consistently_top_10)]
    if consistently_top_20 is not None:
        df = df[df["consistently_top_20"] == bool(consistently_top_20)]
    if search and search.strip():
        q = search.strip().lower()
        mask = (
            df["company_id"].astype(str).str.lower().str.contains(q, regex=False)
            | df["company_name"].astype(str).str.lower().str.contains(q, regex=False)
        )
        df = df[mask]

    records = dataframe_to_records(df)
    return paginate_items(records, page=page, page_size=page_size)


def get_sensitivity_results(registry: EngineRegistry) -> Dict[str, Any]:
    """Load verified Phase 6 criticality weight sensitivity and risk category sensitivity CSVs."""
    sens_path = resolve_results_file(
        registry.settings, "validation", "criticality_weight_sensitivity.csv"
    )
    cat_path = resolve_results_file(
        registry.settings, "validation", "risk_category_sensitivity.csv"
    )

    sens_df = registry.load_csv_cached("validation:weight_sensitivity_csv", sens_path)
    if sens_df is None:
        raise ResourceDataUnavailableError("Phase 6 weight sensitivity report is unavailable.")

    cat_df = registry.load_csv_cached("validation:category_sensitivity_csv", cat_path)

    return {
        "weight_sensitivity": dataframe_to_records(sens_df),
        "risk_category_sensitivity": dataframe_to_records(cat_df) if cat_df is not None else [],
    }
