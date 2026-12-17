"""Pytest fixtures providing isolated TestClient instances without touching production results/."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import Settings
from app.main import create_app


def _populate_temp_results(results_dir: Path) -> None:
    """Create isolated fixture Phase 1-6 result files inside `tmp_path` for fast API testing."""
    analysis_dir = results_dir / "analysis"
    resilience_dir = results_dir / "resilience"
    risk_dir = results_dir / "risk_intelligence"
    val_dir = results_dir / "validation"
    for d in (analysis_dir, resilience_dir, risk_dir, val_dir):
        d.mkdir(parents=True, exist_ok=True)

    # Validation fixture artifacts (read-only on validation GET endpoints)
    (val_dir / "phase6_validation_summary.json").write_text(
        json.dumps(
            {
                "metadata": {
                    "phase": "Phase 6 Validation Fixture",
                    "master_graph_nodes_verified": 250,
                    "master_graph_edges_verified": 445,
                    "scoring_logic_modified": False,
                },
                "criticality_sensitivity_summary": [
                    {"weighting_scheme": "baseline", "spearman_rho_all_nodes": 1.0}
                ],
                "ranking_stability_highlights": {"consistently_top_10_across_all_6_schemes": ["Nvidia"]},
                "concentration_metric_validation": {"metric_checked": "inverse_supplier_count"},
                "vulnerability_validation": {"tie_verified": True},
                "scenario_recommendation_validation": {"all_verified": True},
                "synthetic_robustness_summary": {"total_cases": 10, "passed_cases": 10, "all_passed": True},
            }
        ),
        encoding="utf-8",
    )

    pd.DataFrame(
        [
            {
                "company_id": "nvda",
                "company_name": "Nvidia",
                "out_degree": 8,
                "in_degree": 3,
                "downstream_reachable_count": 30,
                "non_resilient_downstream_count": 12,
                "max_cascade_depth": 4,
                "betweenness_centrality": 0.012,
                "pagerank_upstream_influence": 0.025,
                "baseline_rank": 1,
                "equal_rank": 1,
                "reach_heavy_rank": 1,
                "unbuffered_heavy_rank": 1,
                "centrality_heavy_rank": 1,
                "depth_heavy_rank": 1,
                "min_rank": 1,
                "max_rank": 1,
                "rank_range": 0,
                "baseline_score": 72.5,
                "min_score": 70.0,
                "max_score": 75.0,
                "distinct_categories_assigned": 1,
                "consistently_top_10": True,
                "consistently_top_20": True,
                "rank_shift_explanation": "Stable rank across all 6 schemes.",
            },
            {
                "company_id": "amzn",
                "company_name": "Amazon",
                "out_degree": 12,
                "in_degree": 2,
                "downstream_reachable_count": 40,
                "non_resilient_downstream_count": 15,
                "max_cascade_depth": 5,
                "betweenness_centrality": 0.015,
                "pagerank_upstream_influence": 0.030,
                "baseline_rank": 2,
                "equal_rank": 2,
                "reach_heavy_rank": 2,
                "unbuffered_heavy_rank": 2,
                "centrality_heavy_rank": 2,
                "depth_heavy_rank": 3,
                "min_rank": 2,
                "max_rank": 3,
                "rank_range": 1,
                "baseline_score": 68.0,
                "min_score": 64.0,
                "max_score": 71.0,
                "distinct_categories_assigned": 1,
                "consistently_top_10": True,
                "consistently_top_20": True,
                "rank_shift_explanation": "Minor shift under depth_heavy scheme.",
            },
        ]
    ).to_csv(val_dir / "criticality_rank_stability.csv", index=False)

    pd.DataFrame(
        [
            {
                "weighting_scheme": "baseline",
                "w_downstream_reach": 0.30,
                "w_unbuffered_downstream": 0.25,
                "w_reverse_pagerank": 0.20,
                "w_betweenness": 0.15,
                "w_cascade_depth": 0.10,
                "spearman_rho_all_nodes": 1.0,
                "spearman_rho_active_suppliers": 1.0,
                "top_10_overlap_count": 10,
                "top_10_overlap_pct": 100.0,
                "top_20_overlap_count": 20,
                "top_20_overlap_pct": 100.0,
                "mean_abs_rank_shift_all": 0.0,
                "max_abs_rank_shift_all": 0,
                "category_changes_vs_baseline": 0,
                "active_score_mean": 22.5,
                "active_score_median": 18.0,
                "active_score_std": 14.2,
                "active_score_max": 72.5,
            }
        ]
    ).to_csv(val_dir / "criticality_weight_sensitivity.csv", index=False)

    pd.DataFrame(
        [
            {
                "weighting_scheme": "baseline",
                "Critical_ge_60": 5,
                "High_40_to_60": 10,
                "Moderate_20_to_40": 35,
                "Low_gt_0_to_20": 111,
                "Minimal_0": 89,
                "category_changes_vs_baseline": 0,
            }
        ]
    ).to_csv(val_dir / "risk_category_sensitivity.csv", index=False)


@pytest.fixture()
def isolated_settings(tmp_path: Path) -> Settings:
    """Settings pointing to real read-only `data/` and an isolated temp `results/` directory."""
    temp_results = tmp_path / "results"
    _populate_temp_results(temp_results)
    return Settings(
        RESULTS_DIR=temp_results,
        CORS_ORIGINS=["http://localhost:5173"],
        CORS_ALLOW_CREDENTIALS=True,
    )


@pytest.fixture()
def api_client(isolated_settings: Settings) -> TestClient:
    """FastAPI TestClient with lifespan enabled against isolated temp `results/`."""
    app = create_app(custom_settings=isolated_settings)
    with TestClient(app) as client:
        yield client
