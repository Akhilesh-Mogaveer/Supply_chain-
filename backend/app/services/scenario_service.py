"""Phase 5 scenario recommendation and risk comparison service."""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Sequence

from app.core.dependencies import EngineRegistry
from app.core.exceptions import ResourceDataUnavailableError, ResourceNotFoundError
from app.services.network_service import (
    load_criticality_dataframe,
    load_vulnerability_dataframe,
)
from app.utils.path_utils import resolve_results_file
from app.utils.response_utils import dataframe_to_records
from sccs.risk_intelligence.risk_intelligence import (
    compare_scenario_risks,
    compute_supplier_criticality,
    recommend_disruption_scenarios,
)


def get_recommended_scenarios(registry: EngineRegistry) -> List[Dict[str, Any]]:
    """Return Phase 5 recommended multi-supplier disruption scenarios."""
    csv_path = resolve_results_file(
        registry.settings, "risk_intelligence", "recommended_disruption_scenarios.csv"
    )
    df = registry.load_csv_cached("scenarios:recommended_csv", csv_path)
    if df is not None:
        return dataframe_to_records(df)

    def _compute():
        G = registry.get_master_graph()
        sim = registry.get_simulator()
        crit_df, supplier_stats, _, _ = compute_supplier_criticality(G, simulator=sim)
        rec_df, _ = recommend_disruption_scenarios(G, crit_df, supplier_stats, simulator=sim)
        return rec_df

    computed = registry.get_or_load_cached("scenarios:computed_recommended", (), _compute)
    return dataframe_to_records(computed)


def compare_scenarios(
    registry: EngineRegistry,
    scenario_ids: Optional[Sequence[str]] = None,
    scenario_type: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Return Phase 5 scenario risk comparison rows, optionally filtered to selected `scenario_ids`
    or `scenario_type` ('single' or 'multi').
    """
    csv_path = resolve_results_file(
        registry.settings, "risk_intelligence", "scenario_risk_comparison.csv"
    )
    df = registry.load_csv_cached("scenarios:comparison_csv", csv_path)
    if df is None:
        def _compute():
            G = registry.get_master_graph()
            sim = registry.get_simulator()
            crit_df, supplier_stats, upstream_exp, unbuf_exp = compute_supplier_criticality(
                G, simulator=sim
            )
            vuln_df = load_vulnerability_dataframe(registry)
            _, multi_results = recommend_disruption_scenarios(
                G, crit_df, supplier_stats, simulator=sim
            )
            return compare_scenario_risks(G, multi_results, crit_df, vuln_df, simulator=sim)

        df = registry.get_or_load_cached("scenarios:computed_comparison", (), _compute)

    if df is None or df.empty:
        raise ResourceDataUnavailableError("Scenario risk comparison data is unavailable.")

    available_ids = df["scenario_id"].astype(str).tolist()
    filtered_df = df.copy()

    if scenario_type and scenario_type.strip():
        stype = scenario_type.strip().lower()
        filtered_df = filtered_df[
            filtered_df["scenario_type"].astype(str).str.lower() == stype
        ]

    if scenario_ids:
        requested = [sid.strip() for sid in scenario_ids if sid and sid.strip()]
        if requested:
            available_lower = {sid.lower(): sid for sid in available_ids}
            missing = [sid for sid in requested if sid.lower() not in available_lower]
            if missing:
                raise ResourceNotFoundError(
                    f"Unknown scenario_id(s) requested: {', '.join(missing)}"
                )
            canonical_req = [available_lower[sid.lower()] for sid in requested]
            filtered_df = filtered_df[filtered_df["scenario_id"].isin(canonical_req)]

    return {
        "scenarios": dataframe_to_records(filtered_df),
        "available_scenario_ids": available_ids,
    }
