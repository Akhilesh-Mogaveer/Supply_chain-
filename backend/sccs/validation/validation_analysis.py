"""
Supply Chain Cascade Simulator - Phase 6: Risk Intelligence Validation & Robustness Testing
===========================================================================================
Validates the mathematical consistency, sensitivity, and structural robustness of the
Phase 5 risk intelligence engine across seven analytical modules:

1. Module 1 — Criticality Score Sensitivity Analysis (6 weighting schemes, Spearman rho,
   Top-10 / Top-20 overlap, and rank-movement diagnostics).
2. Module 2 — Supplier Concentration Metric Validation (supplier count, inverse count,
   equal-share structural HHI proxy, normalized equal-share HHI proxy, and log concentration).
3. Module 3 — Structural Vulnerability Validation (directional checks, denominators,
   isolated/source/sink edge cases, and justification of structural ties such as 77.93).
4. Module 4 — Scenario Recommendation Quality (exposure, overlap, resilience, diversity,
   duplication check, and verification of the 100% Cadence + Synopsys overlap).
5. Module 5 — Synthetic Graph Robustness Tests (all 10 controlled graph topologies).
6. Module 6 — Ranking Stability & Risk Category Sensitivity Analysis.
7. Module 7 — Validation CSV, JSON, and PNG Reports in `results/validation/`.

Scientific Integrity Guardrails:
- Unweighted binary topology only (no procurement spend, volumes, or failure probabilities).
- Equal-share HHI is explicitly labeled as an equal-share structural proxy, NOT empirical
  procurement concentration.
- Ranking stability verifies mathematical robustness, NOT real-world predictive accuracy.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import networkx as nx
import pandas as pd

from sccs.network.build_network import build_network
from sccs.simulation.disruption_simulator import DisruptionSimulator
from sccs.risk_intelligence.risk_intelligence import (
    CRITICALITY_WEIGHTS,
    RISK_INTELLIGENCE_LIMITATIONS,
    VULNERABILITY_WEIGHTS,
    classify_risk_category,
    compute_supplier_criticality,
    compute_supplier_vulnerability,
    min_max_normalize,
    recommend_disruption_scenarios,
    validate_weights,
)
from sccs.utils.paths import get_results_dir as _get_project_results_dir


SENSITIVITY_CONFIGS: Dict[str, Dict[str, float]] = {
    "baseline": dict(CRITICALITY_WEIGHTS),
    "equal": {
        "downstream_reach_norm": 0.20,
        "non_resilient_downstream_norm": 0.20,
        "reverse_pagerank_norm": 0.20,
        "betweenness_norm": 0.20,
        "max_cascade_depth_norm": 0.20,
    },
    "reach_heavy": {
        "downstream_reach_norm": 0.50,
        "non_resilient_downstream_norm": 0.20,
        "reverse_pagerank_norm": 0.15,
        "betweenness_norm": 0.10,
        "max_cascade_depth_norm": 0.05,
    },
    "unbuffered_heavy": {
        "downstream_reach_norm": 0.20,
        "non_resilient_downstream_norm": 0.50,
        "reverse_pagerank_norm": 0.15,
        "betweenness_norm": 0.10,
        "max_cascade_depth_norm": 0.05,
    },
    "centrality_heavy": {
        "downstream_reach_norm": 0.15,
        "non_resilient_downstream_norm": 0.15,
        "reverse_pagerank_norm": 0.35,
        "betweenness_norm": 0.30,
        "max_cascade_depth_norm": 0.05,
    },
    "depth_heavy": {
        "downstream_reach_norm": 0.20,
        "non_resilient_downstream_norm": 0.15,
        "reverse_pagerank_norm": 0.10,
        "betweenness_norm": 0.10,
        "max_cascade_depth_norm": 0.45,
    },
}

FOOTNOTE_TEXT = (
    "Validation Note: Sensitivity and proxy checks verify mathematical behavior on unweighted "
    "recorded edges only; stability does not prove real-world risk accuracy."
)


def get_validation_results_dir(base_dir: Optional[Path] = None) -> Path:
    """Return and create the `results/validation` output directory."""
    return _get_project_results_dir("validation", base_dir=base_dir)


def compute_spearman_rho(series_a: Sequence[float], series_b: Sequence[float]) -> float:
    """
    Compute tie-aware Spearman rank correlation without external SciPy dependencies.
    Uses average ranks for ties followed by exact Pearson correlation on ranks.
    """
    if len(series_a) != len(series_b):
        raise ValueError("Input sequences must have identical length.")
    if len(series_a) < 2:
        return 0.0
    ra = pd.Series(list(series_a), dtype=float).rank(method="average")
    rb = pd.Series(list(series_b), dtype=float).rank(method="average")
    if ra.std(ddof=0) == 0.0 or rb.std(ddof=0) == 0.0:
        return 0.0
    corr = float(ra.corr(rb, method="pearson"))
    return round(0.0 if math.isnan(corr) else corr, 6)


def compute_topk_overlap(ranked_ids_a: Sequence[str], ranked_ids_b: Sequence[str], k: int) -> Tuple[int, float]:
    """Return (intersection_count, overlap_percentage_of_k) for Top-K ID lists."""
    if k <= 0:
        raise ValueError("k must be positive.")
    top_a = list(ranked_ids_a)[:k]
    top_b = list(ranked_ids_b)[:k]
    denom = min(k, len(top_a), len(top_b))
    if denom == 0:
        return 0, 0.0
    common = len(set(top_a) & set(top_b))
    return common, round((common / denom) * 100.0, 2)


def score_criticality_with_weights(
    base_crit_df: pd.DataFrame,
    weights: Dict[str, float],
    label: str = "custom",
) -> pd.DataFrame:
    """
    Recompute criticality scores and rankings from already-normalized Phase 5 component
    columns using an arbitrary validated weight configuration.
    """
    validate_weights(weights, label)
    required = set(CRITICALITY_WEIGHTS.keys())
    if set(weights.keys()) != required:
        raise ValueError(f"Weight keys for '{label}' must match {sorted(required)}.")

    df = base_crit_df.copy()
    new_scores: List[float] = []
    new_cats: List[str] = []
    for _, row in df.iterrows():
        if int(row["out_degree"]) == 0:
            score = 0.0
        else:
            score = round(
                sum(weights[k] * float(row[k]) * 100.0 for k in required),
                2,
            )
        new_scores.append(score)
        new_cats.append(classify_risk_category(score))

    df["score"] = new_scores
    df["category"] = new_cats
    df = df.sort_values(
        by=["score", "downstream_reachable_count", "out_degree", "company_name"],
        ascending=[False, False, False, True],
    ).reset_index(drop=True)
    df["rank"] = range(1, len(df) + 1)
    return df


def run_criticality_sensitivity(
    base_crit_df: pd.DataFrame,
    configs: Optional[Dict[str, Dict[str, float]]] = None,
) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, Dict[str, pd.DataFrame]]:
    """
    Module 1 & 6: Evaluate criticality stability across weighting schemes.
    Returns (sensitivity_summary_df, rank_stability_df, risk_category_sensitivity_df, per_scheme_dfs).
    """
    schemes = configs if configs is not None else SENSITIVITY_CONFIGS
    per_scheme_dfs: Dict[str, pd.DataFrame] = {}
    for name, w in schemes.items():
        per_scheme_dfs[name] = score_criticality_with_weights(base_crit_df, w, label=name)

    base_df = per_scheme_dfs["baseline"]
    base_active = base_df[base_df["out_degree"] > 0].copy()
    base_scores_all = base_df.set_index("company_id")["score"]
    base_scores_active = base_active.set_index("company_id")["score"]
    base_ranks_all = base_df.set_index("company_id")["rank"]
    base_cats_all = base_df.set_index("company_id")["category"]
    base_ranked_ids = base_df["company_id"].tolist()

    summary_rows: List[Dict[str, Any]] = []
    cat_rows: List[Dict[str, Any]] = []

    for name, df in per_scheme_dfs.items():
        active_df = df[df["out_degree"] > 0]
        aligned_scores = df.set_index("company_id").loc[base_scores_all.index, "score"]
        aligned_active = active_df.set_index("company_id").loc[base_scores_active.index, "score"]
        aligned_ranks = df.set_index("company_id").loc[base_ranks_all.index, "rank"]
        aligned_cats = df.set_index("company_id").loc[base_cats_all.index, "category"]

        rho_all = compute_spearman_rho(base_scores_all.tolist(), aligned_scores.tolist())
        rho_active = compute_spearman_rho(base_scores_active.tolist(), aligned_active.tolist())
        top10_cnt, top10_pct = compute_topk_overlap(base_ranked_ids, df["company_id"].tolist(), 10)
        top20_cnt, top20_pct = compute_topk_overlap(base_ranked_ids, df["company_id"].tolist(), 20)

        rank_shifts = (aligned_ranks - base_ranks_all).abs()
        cat_changes = int((aligned_cats != base_cats_all).sum())

        summary_rows.append({
            "weighting_scheme": name,
            "w_downstream_reach": schemes[name]["downstream_reach_norm"],
            "w_unbuffered_downstream": schemes[name]["non_resilient_downstream_norm"],
            "w_reverse_pagerank": schemes[name]["reverse_pagerank_norm"],
            "w_betweenness": schemes[name]["betweenness_norm"],
            "w_cascade_depth": schemes[name]["max_cascade_depth_norm"],
            "spearman_rho_all_nodes": rho_all,
            "spearman_rho_active_suppliers": rho_active,
            "top_10_overlap_count": top10_cnt,
            "top_10_overlap_pct": top10_pct,
            "top_20_overlap_count": top20_cnt,
            "top_20_overlap_pct": top20_pct,
            "mean_abs_rank_shift_all": round(float(rank_shifts.mean()), 2),
            "max_abs_rank_shift_all": int(rank_shifts.max()),
            "category_changes_vs_baseline": cat_changes,
            "active_score_mean": round(float(active_df["score"].mean()), 2),
            "active_score_median": round(float(active_df["score"].median()), 2),
            "active_score_std": round(float(active_df["score"].std(ddof=0)), 2),
            "active_score_max": round(float(active_df["score"].max()), 2),
        })

        cat_counts = df["category"].value_counts().to_dict()
        cat_rows.append({
            "weighting_scheme": name,
            "Critical_ge_60": int(cat_counts.get("Critical", 0)),
            "High_40_to_60": int(cat_counts.get("High", 0)),
            "Moderate_20_to_40": int(cat_counts.get("Moderate", 0)),
            "Low_gt_0_to_20": int(cat_counts.get("Low", 0)),
            "Minimal_0": int(cat_counts.get("Minimal", 0)),
            "category_changes_vs_baseline": cat_changes,
        })

    # Per-supplier rank stability across active suppliers (and top movers)
    stability_rows: List[Dict[str, Any]] = []
    for _, row in base_active.iterrows():
        cid = row["company_id"]
        ranks_by_scheme = {}
        scores_by_scheme = {}
        cats_by_scheme = set()
        for name, df in per_scheme_dfs.items():
            sub = df.set_index("company_id").loc[cid]
            ranks_by_scheme[name] = int(sub["rank"])
            scores_by_scheme[name] = float(sub["score"])
            cats_by_scheme.add(str(sub["category"]))

        min_r = min(ranks_by_scheme.values())
        max_r = max(ranks_by_scheme.values())
        rank_range = max_r - min_r
        in_all_top20 = all(r <= 20 for r in ranks_by_scheme.values())
        in_all_top10 = all(r <= 10 for r in ranks_by_scheme.values())

        # Identify why rank changed across schemes
        best_scheme = min(ranks_by_scheme, key=lambda k: ranks_by_scheme[k])
        worst_scheme = max(ranks_by_scheme, key=lambda k: ranks_by_scheme[k])
        if rank_range <= 3:
            movement_note = "Highly stable ranking across all six weighting schemes."
        else:
            movement_note = (
                f"Rank varies from #{min_r} ({best_scheme}) to #{max_r} ({worst_scheme}) "
                f"due to trade-off between out_degree/reach={int(row['downstream_reachable_count'])}, "
                f"betweenness={row['betweenness_centrality']:.5f}, reverse_PR={row['pagerank_upstream_influence']:.5f}, "
                f"and depth={int(row['max_cascade_depth'])}."
            )

        stability_rows.append({
            "company_id": cid,
            "company_name": row["company_name"],
            "out_degree": int(row["out_degree"]),
            "in_degree": int(row["in_degree"]),
            "downstream_reachable_count": int(row["downstream_reachable_count"]),
            "non_resilient_downstream_count": int(row["non_resilient_downstream_count"]),
            "max_cascade_depth": int(row["max_cascade_depth"]),
            "betweenness_centrality": float(row["betweenness_centrality"]),
            "pagerank_upstream_influence": float(row["pagerank_upstream_influence"]),
            "baseline_rank": ranks_by_scheme["baseline"],
            "equal_rank": ranks_by_scheme["equal"],
            "reach_heavy_rank": ranks_by_scheme["reach_heavy"],
            "unbuffered_heavy_rank": ranks_by_scheme["unbuffered_heavy"],
            "centrality_heavy_rank": ranks_by_scheme["centrality_heavy"],
            "depth_heavy_rank": ranks_by_scheme["depth_heavy"],
            "min_rank": min_r,
            "max_rank": max_r,
            "rank_range": rank_range,
            "baseline_score": scores_by_scheme["baseline"],
            "min_score": min(scores_by_scheme.values()),
            "max_score": max(scores_by_scheme.values()),
            "distinct_categories_assigned": len(cats_by_scheme),
            "consistently_top_10": in_all_top10,
            "consistently_top_20": in_all_top20,
            "rank_shift_explanation": movement_note,
        })

    rank_stability_df = pd.DataFrame(stability_rows).sort_values(
        by=["baseline_rank", "rank_range"], ascending=[True, False]
    ).reset_index(drop=True)

    return pd.DataFrame(summary_rows), rank_stability_df, pd.DataFrame(cat_rows), per_scheme_dfs


def evaluate_concentration_metrics(
    G: nx.DiGraph,
    vuln_df: pd.DataFrame,
    crit_df: pd.DataFrame,
    upstream_exp: Dict[str, int],
    unbuf_exp: Dict[str, int],
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    Module 2: Evaluate alternative supplier concentration indicators on unweighted
    binary data and compare resulting vulnerability rankings.
    Explicitly labels HHI variants as equal-share structural proxies.
    """
    max_in = max((G.in_degree(n) for n in G.nodes()), default=1)
    log_max = math.log(max_in) if max_in > 1 else 1.0

    nodes = list(G.nodes())
    crit_map = dict(zip(crit_df["company_id"], crit_df["supplier_criticality_score"]))
    raw_unbuf = min_max_normalize([float(unbuf_exp.get(n, 0)) for n in nodes])
    raw_up = min_max_normalize([float(upstream_exp.get(n, 0)) for n in nodes])
    raw_crit = [float(crit_map[n]) / 100.0 for n in nodes]

    alt_proxies: Dict[str, List[float]] = {
        "inverse_supplier_count": [],
        "hhi_equal_share_proxy_0_1": [],
        "normalized_hhi_equal_share_proxy": [],
        "log_diversification_concentration": [],
    }
    in_degrees: List[int] = []

    for n in nodes:
        k = int(G.in_degree(n))
        in_degrees.append(k)
        if k == 0:
            inv_k = 0.0
            hhi_eq = 0.0
            norm_hhi_eq = 0.0
            log_conc = 0.0
        elif k == 1:
            inv_k = 1.0
            hhi_eq = 1.0
            norm_hhi_eq = 1.0
            log_conc = 1.0
        else:
            inv_k = 1.0 / k
            hhi_eq = k * ((1.0 / k) ** 2)  # Equal-share structural proxy == 1/k
            norm_hhi_eq = 0.0  # Under assumed equal shares, intra-supplier variance is 0
            log_conc = max(0.0, 1.0 - (math.log(k) / log_max)) if max_in > 1 else 0.0

        alt_proxies["inverse_supplier_count"].append(inv_k)
        alt_proxies["hhi_equal_share_proxy_0_1"].append(hhi_eq)
        alt_proxies["normalized_hhi_equal_share_proxy"].append(norm_hhi_eq)
        alt_proxies["log_diversification_concentration"].append(log_conc)

    # Recompute vulnerability under each concentration proxy
    vuln_variants: Dict[str, pd.DataFrame] = {}
    for proxy_name, proxy_vals in alt_proxies.items():
        rows = []
        for idx, n in enumerate(nodes):
            v_score = round(
                100.0 * (
                    VULNERABILITY_WEIGHTS["unbuffered_exposure_norm"] * raw_unbuf[idx]
                    + VULNERABILITY_WEIGHTS["supplier_concentration_index"] * proxy_vals[idx]
                    + VULNERABILITY_WEIGHTS["upstream_exposure_norm"] * raw_up[idx]
                    + VULNERABILITY_WEIGHTS["criticality_norm"] * raw_crit[idx]
                ),
                2,
            )
            rows.append({
                "company_id": n,
                "company_name": G.nodes[n].get("name", n),
                "in_degree": in_degrees[idx],
                "concentration_proxy": round(proxy_vals[idx], 4),
                "vuln_score": v_score,
            })
        vdf = pd.DataFrame(rows).sort_values(
            by=["vuln_score", "company_name"], ascending=[False, True]
        ).reset_index(drop=True)
        vdf["rank"] = range(1, len(vdf) + 1)
        vuln_variants[proxy_name] = vdf

    base_v = vuln_df.set_index("company_id")
    base_ranked = vuln_df["company_id"].tolist()

    # Build per-firm comparison table (sorted by baseline vulnerability rank)
    comp_rows: List[Dict[str, Any]] = []
    idx_maps = {name: df.set_index("company_id") for name, df in vuln_variants.items()}
    for cid in base_ranked:
        b = base_v.loc[cid]
        k = int(b["in_degree"])
        hhi_10k = round((10000.0 / k), 2) if k >= 1 else 0.0
        comp_rows.append({
            "company_id": cid,
            "company_name": b["company_name"],
            "in_degree_supplier_count": k,
            "inverse_supplier_count": round(float(idx_maps["inverse_supplier_count"].loc[cid, "concentration_proxy"]), 4),
            "hhi_equal_share_proxy_0_1": round(float(idx_maps["hhi_equal_share_proxy_0_1"].loc[cid, "concentration_proxy"]), 4),
            "hhi_equal_share_proxy_10000": hhi_10k,
            "normalized_hhi_equal_share_proxy": round(float(idx_maps["normalized_hhi_equal_share_proxy"].loc[cid, "concentration_proxy"]), 4),
            "log_diversification_concentration": round(float(idx_maps["log_diversification_concentration"].loc[cid, "concentration_proxy"]), 4),
            "baseline_vuln_rank": int(b["vulnerability_rank"]),
            "baseline_vuln_score": float(b["structural_vulnerability_score"]),
            "vuln_score_with_norm_hhi_proxy": float(idx_maps["normalized_hhi_equal_share_proxy"].loc[cid, "vuln_score"]),
            "vuln_rank_with_norm_hhi_proxy": int(idx_maps["normalized_hhi_equal_share_proxy"].loc[cid, "rank"]),
            "vuln_score_with_log_conc": float(idx_maps["log_diversification_concentration"].loc[cid, "vuln_score"]),
            "vuln_rank_with_log_conc": int(idx_maps["log_diversification_concentration"].loc[cid, "rank"]),
        })

    # Compute summary correlations vs baseline vulnerability ranking
    summary_stats: Dict[str, Any] = {
        "equal_share_hhi_mathematical_identity": (
            "Under equal assumed supplier shares (1/in_degree), HHI = sum_{i=1..k}(1/k)^2 = 1/k, "
            "which is mathematically identical to inverse_supplier_count."
        ),
        "variant_comparisons_vs_baseline": {},
    }
    base_scores = base_v["structural_vulnerability_score"]
    for name, vdf in vuln_variants.items():
        aligned = vdf.set_index("company_id").loc[base_scores.index, "vuln_score"]
        t10_c, t10_p = compute_topk_overlap(base_ranked, vdf["company_id"].tolist(), 10)
        t20_c, t20_p = compute_topk_overlap(base_ranked, vdf["company_id"].tolist(), 20)
        summary_stats["variant_comparisons_vs_baseline"][name] = {
            "spearman_rho_vs_baseline_vuln": compute_spearman_rho(base_scores.tolist(), aligned.tolist()),
            "top_10_overlap_count": t10_c,
            "top_10_overlap_pct": t10_p,
            "top_20_overlap_count": t20_c,
            "top_20_overlap_pct": t20_p,
        }

    return pd.DataFrame(comp_rows), summary_stats


def validate_vulnerability_mechanics(
    G: nx.DiGraph,
    vuln_df: pd.DataFrame,
    crit_df: pd.DataFrame,
    upstream_exp: Dict[str, int],
    unbuf_exp: Dict[str, int],
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    Module 3: Verify directional correctness, denominators, isolated/source/sink edge
    cases, and mathematically audit structural ties (e.g., 77.93 tie group).
    """
    active_suppliers_count = sum(1 for n in G.nodes() if G.out_degree(n) > 0)
    crit_lookup = crit_df.set_index("company_id").to_dict(orient="index")

    rows: List[Dict[str, Any]] = []
    for _, r in vuln_df.iterrows():
        cid = r["company_id"]
        in_d = int(G.in_degree(cid))
        out_d = int(G.out_degree(cid))
        up_cnt = int(upstream_exp.get(cid, 0))
        unbuf_cnt = int(unbuf_exp.get(cid, 0))
        preds = sorted(G.predecessors(cid))
        succs = sorted(G.successors(cid))

        role = (
            "Isolated" if (in_d == 0 and out_d == 0)
            else "Pure Source" if (in_d == 0 and out_d > 0)
            else "Pure Sink" if (in_d > 0 and out_d == 0)
            else "Intermediary Hub"
        )

        # Verify denominator transparency
        unbuf_of_active_pct = round((unbuf_cnt / active_suppliers_count) * 100.0, 2) if active_suppliers_count > 0 else 0.0
        unbuf_given_exposed_pct = round((unbuf_cnt / up_cnt) * 100.0, 2) if up_cnt > 0 else 0.0

        # Confirm exact score reconstruction
        expected_sum = round(
            float(r["contrib_unbuffered_exposure"])
            + float(r["contrib_supplier_concentration"])
            + float(r["contrib_upstream_exposure"])
            + float(r["contrib_criticality_spillover"]),
            2,
        )
        score_matches = abs(float(r["structural_vulnerability_score"]) - expected_sum) <= 0.06

        rows.append({
            "vulnerability_rank": int(r["vulnerability_rank"]),
            "company_id": cid,
            "company_name": r["company_name"],
            "structural_role": role,
            "in_degree": in_d,
            "out_degree": out_d,
            "direct_suppliers_list": "; ".join(preds) if preds else "None",
            "direct_customers_count": len(succs),
            "upstream_exposure_count": up_cnt,
            "unbuffered_exposure_count": unbuf_cnt,
            "active_suppliers_denominator": active_suppliers_count,
            "unbuffered_pct_of_active_suppliers": unbuf_of_active_pct,
            "unbuffered_pct_when_exposed": unbuf_given_exposed_pct,
            "supplier_criticality_score": crit_lookup[cid]["supplier_criticality_score"],
            "structural_vulnerability_score": float(r["structural_vulnerability_score"]),
            "vulnerability_category": r["vulnerability_category"],
            "score_decomposition_consistent": score_matches,
        })

    val_df = pd.DataFrame(rows)

    # Audit the 77.93 tie group (Adobe, Cognizant, Commvault Systems, ServiceNow, Varonis Systems)
    tied_group = ["adbe", "ctsh", "cvlt", "now", "vrns"]
    tie_records = []
    neighborhoods = set()
    for tid in tied_group:
        if tid in G:
            preds = tuple(sorted(G.predecessors(tid)))
            succs = tuple(sorted(G.successors(tid)))
            neighborhoods.add((preds, succs))
            trow = val_df.set_index("company_id").loc[tid]
            tie_records.append({
                "company_id": tid,
                "company_name": trow["company_name"],
                "predecessors": list(preds),
                "successors": list(succs),
                "upstream_exposure_count": int(trow["upstream_exposure_count"]),
                "unbuffered_exposure_count": int(trow["unbuffered_exposure_count"]),
                "structural_vulnerability_score": float(trow["structural_vulnerability_score"]),
            })

    isolated_rows = val_df[val_df["structural_role"] == "Isolated"]
    no_supplier_rows = val_df[val_df["in_degree"] == 0]

    audit_summary = {
        "active_suppliers_count": active_suppliers_count,
        "isolated_nodes_count": len(isolated_rows),
        "all_isolated_score_zero": bool((isolated_rows["structural_vulnerability_score"] == 0.0).all()) if not isolated_rows.empty else True,
        "zero_in_degree_nodes_count": len(no_supplier_rows),
        "all_zero_in_degree_concentration_zero": bool((vuln_df.loc[vuln_df["in_degree"] == 0, "supplier_concentration_index"] == 0.0).all()),
        "all_scores_decomposition_consistent": bool(val_df["score_decomposition_consistent"].all()),
        "tie_group_77_93_audit": {
            "firms": tie_records,
            "identical_graph_neighborhoods": len(neighborhoods) == 1,
            "is_mathematically_justified": len(neighborhoods) == 1 and len({r["structural_vulnerability_score"] for r in tie_records}) == 1,
            "justification": (
                "All five firms (Adobe, Cognizant, Commvault Systems, ServiceNow, Varonis Systems) "
                "are structurally automorphic leaf nodes with identical neighborhoods (predecessors=['msft'], "
                "successors=[]). On an unweighted graph without firm-level revenue or buffer attributes, "
                "identical topological positions must yield identical structural vulnerability scores."
            ),
        },
    }

    return val_df, audit_summary


def validate_scenario_recommendations(
    G: nx.DiGraph,
    rec_df: pd.DataFrame,
    multi_results: List[Dict[str, Any]],
    simulator: DisruptionSimulator,
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    Module 4: Verify recommended scenarios, deduplication, exposure/overlap math,
    scenario diversity, and the 100% Cadence + Synopsys structural overlap.
    """
    rows: List[Dict[str, Any]] = []
    canonical_target_sets: List[Tuple[str, ...]] = []

    for (_, r), m_res in zip(rec_df.iterrows(), multi_results):
        targets = m_res["target_company_ids"]
        canonical = tuple(sorted(targets))
        canonical_target_sets.append(canonical)

        # Independent NetworkX descendant verification
        expected_union: set = set()
        per_source_sets: Dict[str, set] = {}
        for tid in targets:
            desc = nx.descendants(G, tid)
            per_source_sets[tid] = desc
            expected_union |= desc
        expected_exposed = expected_union - set(targets)

        actual_exposed = set(m_res["exposed_df"]["company_id"]) if not m_res["exposed_df"].empty else set()
        reachability_exact = (actual_exposed == expected_exposed)

        # Independent overlap verification
        expected_overlap = {
            cid for cid in expected_exposed
            if sum(1 for tid in targets if cid in per_source_sets[tid]) >= 2
        }
        overlap_exact = (len(expected_overlap) == m_res["overlapping_exposed_companies_count"])

        # Practical vs structural distinction note
        ovlp_pct = m_res["overlap_percentage_of_exposed"]
        res_pct = m_res["structural_resilience_percentage"]
        if ovlp_pct == 100.0:
            pattern_note = (
                "Identical downstream reachability (100% overlap): targets share identical recorded "
                "direct customer neighborhoods; high structural redundancy collapse does not imply "
                "simultaneous real-world disruption probability without correlated failure drivers."
            )
        elif ovlp_pct < 20.0:
            pattern_note = "Low-overlap complementary hubs: distinct customer footprints with severe combined resilience drop."
        else:
            pattern_note = "Partial/compound overlap across shared downstream supply tiers."

        rows.append({
            "recommendation_rank": int(r["recommendation_rank"]),
            "scenario_id": m_res["scenario_id"],
            "selection_strategy": r["selection_strategy"],
            "target_supplier_ids": "; ".join(targets),
            "target_supplier_names": "; ".join(m_res["target_company_names"]),
            "num_targets": len(targets),
            "unique_downstream_exposure": m_res["total_unique_exposed"],
            "individual_exposure_sum": m_res["sum_of_individual_exposures"],
            "double_counting_avoided": m_res["double_counting_avoided"],
            "overlapping_exposure_count": m_res["overlapping_exposed_companies_count"],
            "overlap_percentage_of_exposed": ovlp_pct,
            "structural_resilience_pct": res_pct,
            "nx_reachability_verified": reachability_exact,
            "overlap_count_verified": overlap_exact,
            "risk_pattern_assessment": pattern_note,
        })

    val_df = pd.DataFrame(rows)

    # Audit Cadence + Synopsys specifically
    cdns_succ = sorted(G.successors("cdns")) if "cdns" in G else []
    snps_succ = sorted(G.successors("snps")) if "snps" in G else []
    cdns_desc = nx.descendants(G, "cdns") if "cdns" in G else set()
    snps_desc = nx.descendants(G, "snps") if "snps" in G else set()

    # Check diversity (pairwise Jaccard distance between exposed sets of recommended scenarios)
    exposed_sets = [
        set(m_res["exposed_df"]["company_id"]) if not m_res["exposed_df"].empty else set()
        for m_res in multi_results
    ]
    distinct_exposed_profiles = len({frozenset(s) for s in exposed_sets})

    summary = {
        "total_recommended_scenarios": len(val_df),
        "duplicate_target_sets_count": len(canonical_target_sets) - len(set(canonical_target_sets)),
        "all_reachability_verified_by_nx": bool(val_df["nx_reachability_verified"].all()) if not val_df.empty else True,
        "all_overlap_verified": bool(val_df["overlap_count_verified"].all()) if not val_df.empty else True,
        "distinct_selection_strategies": int(val_df["selection_strategy"].nunique()) if not val_df.empty else 0,
        "distinct_exposed_set_profiles": distinct_exposed_profiles,
        "cdns_snps_overlap_audit": {
            "cdns_predecessors": list(G.predecessors("cdns")) if "cdns" in G else [],
            "snps_predecessors": list(G.predecessors("snps")) if "snps" in G else [],
            "cdns_successors": cdns_succ,
            "snps_successors": snps_succ,
            "identical_direct_customers": cdns_succ == snps_succ,
            "cdns_downstream_count": len(cdns_desc),
            "snps_downstream_count": len(snps_desc),
            "identical_downstream_sets": cdns_desc == snps_desc,
            "practical_caveat": (
                "Cadence (cdns) and Synopsys (snps) exhibit 100% overlap in recorded edges because "
                "both connect exclusively as suppliers to ['amd', 'avgo', 'intc', 'nvda', 'qcom']. "
                "This reflects identical recorded EDA-to-chipmaker graph links, not necessarily "
                "identical practical risk or simultaneous failure likelihood."
            ),
        },
    }

    return val_df, summary


def build_synthetic_test_graphs() -> List[Tuple[str, nx.DiGraph, Dict[str, Any]]]:
    """
    Module 5: Construct all 10 required controlled synthetic graphs with explicit
    expected structural invariants.
    """
    cases: List[Tuple[str, nx.DiGraph, Dict[str, Any]]] = []

    def _add(G: nx.DiGraph, cid: str, nm: str) -> None:
        G.add_node(cid, name=nm, sector="test", country="USA", segment="synthetic")

    # 1. Single highly connected supplier
    g1 = nx.DiGraph()
    _add(g1, "hub", "Hub")
    for i in range(1, 7):
        _add(g1, f"c{i}", f"Cust {i}")
        g1.add_edge("hub", f"c{i}")
    cases.append(("1_single_highly_connected_supplier", g1, {"top_critical": "hub", "expected_reach": 6}))

    # 2. Multiple independent suppliers
    g2 = nx.DiGraph()
    for cid, nm in [("s1", "S1"), ("s2", "S2"), ("c1", "C1"), ("c2", "C2")]:
        _add(g2, cid, nm)
    g2.add_edges_from([("s1", "c1"), ("s2", "c2")])
    cases.append(("2_multiple_independent_suppliers", g2, {"multi_targets": ["s1", "s2"], "expected_union": 2, "expected_overlap": 0}))

    # 3. Chain-shaped supply network
    g3 = nx.DiGraph()
    for cid, nm in [("s", "Source"), ("m1", "Mid1"), ("m2", "Mid2"), ("sink", "Sink")]:
        _add(g3, cid, nm)
    g3.add_edges_from([("s", "m1"), ("m1", "m2"), ("m2", "sink")])
    cases.append(("3_chain_shaped_network", g3, {"top_critical": "s", "expected_reach": 3, "expected_depth": 3}))

    # 4. Branching network
    g4 = nx.DiGraph()
    for cid in ("s", "b1", "b2", "l1", "l2", "l3", "l4"):
        _add(g4, cid, cid.upper())
    g4.add_edges_from([("s", "b1"), ("s", "b2"), ("b1", "l1"), ("b1", "l2"), ("b2", "l3"), ("b2", "l4")])
    cases.append(("4_branching_network", g4, {"top_critical": "s", "expected_reach": 6, "expected_depth": 2}))

    # 5. Network with redundant alternative suppliers
    g5 = nx.DiGraph()
    for cid, nm in [("s", "Disrupted S"), ("u", "Backup U"), ("c", "Customer C")]:
        _add(g5, cid, nm)
    g5.add_edges_from([("s", "c"), ("u", "c")])
    cases.append(("5_redundant_alternative_suppliers", g5, {"target": "s", "expected_resilient": 1, "expected_conc_c": 0.5}))

    # 6. Network with overlapping supplier cascades
    g6 = nx.DiGraph()
    for cid in ("s1", "s2", "a", "b", "c"):
        _add(g6, cid, cid.upper())
    g6.add_edges_from([("s1", "a"), ("a", "b"), ("s2", "a"), ("s2", "c")])
    cases.append(("6_overlapping_supplier_cascades", g6, {"multi_targets": ["s1", "s2"], "expected_union": 3, "expected_overlap": 2}))

    # 7. Disconnected graph
    g7 = nx.DiGraph()
    for cid in ("a1", "a2", "b1", "b2", "b3"):
        _add(g7, cid, cid.upper())
    g7.add_edges_from([("a1", "a2"), ("b1", "b2"), ("b1", "b3")])
    cases.append(("7_disconnected_graph", g7, {"top_critical": "b1", "expected_reach": 2}))

    # 8. Isolated company
    g8 = nx.DiGraph()
    _add(g8, "iso", "Isolated")
    _add(g8, "s", "Supplier")
    _add(g8, "c", "Customer")
    g8.add_edge("s", "c")
    cases.append(("8_isolated_company", g8, {"check_zero_node": "iso"}))

    # 9. Supplier/node with no downstream customers (pure sink)
    g9 = nx.DiGraph()
    _add(g9, "s", "Supplier")
    _add(g9, "sink", "Pure Sink")
    g9.add_edge("s", "sink")
    cases.append(("9_node_with_no_downstream_customers", g9, {"check_zero_crit_node": "sink"}))

    # 10. Company with exactly one recorded supplier
    g10 = nx.DiGraph()
    _add(g10, "s", "Sole Supplier")
    _add(g10, "c", "Sole Buyer")
    g10.add_edge("s", "c")
    cases.append(("10_single_recorded_supplier_buyer", g10, {"sole_buyer": "c", "expected_conc": 1.0}))

    return cases


def run_synthetic_robustness_suite() -> pd.DataFrame:
    """Execute all 10 synthetic graph validation cases and return structured outcomes."""
    rows: List[Dict[str, Any]] = []
    for case_name, G, expectations in build_synthetic_test_graphs():
        orig_n, orig_e = G.number_of_nodes(), G.number_of_edges()
        sim = DisruptionSimulator(G)
        crit_df, _, up_exp, unbuf_exp = compute_supplier_criticality(G, simulator=sim)
        vuln_df = compute_supplier_vulnerability(G, crit_df, up_exp, unbuf_exp)

        c_idx = crit_df.set_index("company_id")
        v_idx = vuln_df.set_index("company_id")

        passed = True
        observed_detail = ""
        if "top_critical" in expectations:
            top_id = crit_df.iloc[0]["company_id"]
            reach = int(c_idx.loc[top_id, "downstream_reachable_count"])
            depth = int(c_idx.loc[top_id, "max_cascade_depth"])
            passed = (top_id == expectations["top_critical"]) and (reach == expectations["expected_reach"])
            if "expected_depth" in expectations:
                passed = passed and (depth == expectations["expected_depth"])
            observed_detail = f"top={top_id}, reach={reach}, depth={depth}"
        elif "multi_targets" in expectations:
            m_res = sim.run_multi_simulation(expectations["multi_targets"])
            passed = (
                m_res["total_unique_exposed"] == expectations["expected_union"]
                and m_res["overlapping_exposed_companies_count"] == expectations["expected_overlap"]
            )
            observed_detail = f"union={m_res['total_unique_exposed']}, overlap={m_res['overlapping_exposed_companies_count']}"
        elif "target" in expectations:
            s_res = sim.run_simulation(expectations["target"])
            conc_c = float(v_idx.loc["c", "supplier_concentration_index"])
            passed = (
                s_res["companies_with_unaffected_suppliers"] == expectations["expected_resilient"]
                and abs(conc_c - expectations["expected_conc_c"]) < 1e-6
            )
            observed_detail = f"resilient={s_res['companies_with_unaffected_suppliers']}, conc_c={conc_c}"
        elif "check_zero_node" in expectations:
            nid = expectations["check_zero_node"]
            c_s = float(c_idx.loc[nid, "supplier_criticality_score"])
            v_s = float(v_idx.loc[nid, "structural_vulnerability_score"])
            passed = (c_s == 0.0 and v_s == 0.0)
            observed_detail = f"crit={c_s}, vuln={v_s}"
        elif "check_zero_crit_node" in expectations:
            nid = expectations["check_zero_crit_node"]
            c_s = float(c_idx.loc[nid, "supplier_criticality_score"])
            v_s = float(v_idx.loc[nid, "structural_vulnerability_score"])
            passed = (c_s == 0.0 and v_s > 0.0)
            observed_detail = f"sink_crit={c_s}, sink_vuln={v_s}"
        elif "sole_buyer" in expectations:
            nid = expectations["sole_buyer"]
            conc = float(v_idx.loc[nid, "supplier_concentration_index"])
            unbuf = int(v_idx.loc[nid, "unbuffered_exposure_count"])
            passed = (abs(conc - expectations["expected_conc"]) < 1e-6 and unbuf == 1)
            observed_detail = f"conc={conc}, unbuf_exp={unbuf}"

        immutability_ok = (G.number_of_nodes() == orig_n and G.number_of_edges() == orig_e)
        rows.append({
            "synthetic_case": case_name,
            "nodes": orig_n,
            "edges": orig_e,
            "graph_immutability_ok": immutability_ok,
            "validation_passed": bool(passed and immutability_ok),
            "observed_metrics": observed_detail,
        })

    return pd.DataFrame(rows)


def plot_criticality_sensitivity(
    sens_df: pd.DataFrame,
    rank_stability_df: pd.DataFrame,
    output_dir: Path,
) -> Path:
    """Plot Spearman rho & Top-K overlap across weighting schemes + score shifts for top suppliers."""
    fig, (ax_corr, ax_top) = plt.subplots(1, 2, figsize=(16.5, 6.6), dpi=300)
    fig.subplots_adjust(wspace=0.45, bottom=0.20)

    schemes = sens_df["weighting_scheme"].tolist()
    x = list(range(len(schemes)))
    w = 0.27

    rho_active = [v * 100.0 for v in sens_df["spearman_rho_active_suppliers"]]
    top10 = sens_df["top_10_overlap_pct"].tolist()
    top20 = sens_df["top_20_overlap_pct"].tolist()

    ax_corr.bar([i - w for i in x], rho_active, w, label="Spearman rho (Active) x100", color="#2563eb", edgecolor="#1e3a8a")
    ax_corr.bar(x, top10, w, label="Top-10 Overlap (%)", color="#0d9488", edgecolor="#115e59")
    ax_corr.bar([i + w for i in x], top20, w, label="Top-20 Overlap (%)", color="#d97706", edgecolor="#92400e")

    for i in x:
        ax_corr.text(i - w, rho_active[i] + 1.5, f"{rho_active[i]:.1f}", ha="center", va="bottom", fontsize=6.4, fontweight="bold")
        ax_corr.text(i, top10[i] + 4.5, f"{top10[i]:.0f}%", ha="center", va="bottom", fontsize=6.4, fontweight="bold")
        ax_corr.text(i + w, top20[i] + 1.5, f"{top20[i]:.0f}%", ha="center", va="bottom", fontsize=6.4, fontweight="bold")

    ax_corr.set_xticks(x)
    ax_corr.set_xticklabels([s.replace("_", "\n") for s in schemes], fontsize=8.5, fontweight="bold")
    ax_corr.set_ylabel("Agreement / Overlap (%)", fontsize=10, fontweight="bold")
    ax_corr.set_ylim(0, 122)
    ax_corr.set_title("Criticality Sensitivity Across Weighting Schemes", fontsize=11.5, fontweight="bold", pad=10)
    ax_corr.legend(loc="lower left", fontsize=8, frameon=True)
    ax_corr.grid(axis="y", linestyle="--", alpha=0.45)

    # Right panel: Min-Max score band around baseline for Top 12 suppliers
    top12 = rank_stability_df.head(12).iloc[::-1].reset_index(drop=True)
    y = list(range(len(top12)))
    ax_top.hlines(y, top12["min_score"], top12["max_score"], color="#64748b", linewidth=3.0, label="Min–Max Score Across Schemes")
    ax_top.scatter(top12["baseline_score"], y, color="#dc2626", s=55, zorder=3, label="Baseline Score")

    for i, r in top12.iterrows():
        ax_top.text(r["max_score"] + 1.2, i, f"rk {int(r['min_rank'])}–{int(r['max_rank'])}", va="center", fontsize=8, fontweight="bold", color="#0f172a")

    ax_top.set_yticks(y)
    ax_top.set_yticklabels([f"{r['company_name']} ({r['company_id']})" for _, r in top12.iterrows()], fontsize=8.5, fontweight="bold")
    ax_top.set_xlabel("Criticality Score Range (0–100)", fontsize=10, fontweight="bold")
    ax_top.set_xlim(0, 108)
    ax_top.set_ylim(-0.8, len(top12) + 0.6)
    ax_top.set_title("Top 12 Suppliers: Score & Rank Sensitivity Band", fontsize=11.5, fontweight="bold", pad=10)
    ax_top.legend(loc="upper left", fontsize=8, frameon=True)
    ax_top.grid(axis="x", linestyle="--", alpha=0.45)

    fig.text(0.5, 0.03, FOOTNOTE_TEXT, ha="center", fontsize=8.2, color="#475569", style="italic")

    out_path = output_dir / "criticality_sensitivity.png"
    plt.savefig(out_path, bbox_inches="tight")
    plt.close(fig)
    return out_path


def plot_ranking_stability(rank_stability_df: pd.DataFrame, output_dir: Path, top_n: int = 18) -> Path:
    """Plot rank trajectories across the 6 weighting configurations for top suppliers."""
    sub = rank_stability_df.head(top_n).copy().reset_index(drop=True)
    scheme_cols = [
        ("baseline_rank", "Baseline"),
        ("equal_rank", "Equal"),
        ("reach_heavy_rank", "Reach-Heavy"),
        ("unbuffered_heavy_rank", "Unbuf-Heavy"),
        ("centrality_heavy_rank", "Centrality-Heavy"),
        ("depth_heavy_rank", "Depth-Heavy"),
    ]

    fig, (ax_traj, ax_mov) = plt.subplots(1, 2, figsize=(16, 6.8), dpi=300, gridspec_kw={"width_ratios": [1.35, 1.0]})
    fig.subplots_adjust(wspace=0.35, bottom=0.18)

    x = list(range(len(scheme_cols)))
    for _, row in sub.iterrows():
        ranks = [int(row[col]) for col, _ in scheme_cols]
        is_const = bool(row["consistently_top_10"])
        ax_traj.plot(
            x, ranks, marker="o", linewidth=2.0 if is_const else 1.2,
            alpha=0.92 if is_const else 0.55,
            label=f"{row['company_name']} (#{int(row['baseline_rank'])})" if row["rank_range"] >= 4 or row["baseline_rank"] <= 6 else None,
        )

    ax_traj.invert_yaxis()
    ax_traj.set_xticks(x)
    ax_traj.set_xticklabels([lbl for _, lbl in scheme_cols], fontsize=8.5, fontweight="bold")
    ax_traj.set_ylabel("Supplier Rank (1 = Highest Criticality)", fontsize=10, fontweight="bold")
    ax_traj.set_title(f"Rank Stability Across 6 Weighting Schemes (Top {top_n})", fontsize=11.5, fontweight="bold", pad=10)
    ax_traj.legend(loc="lower left", fontsize=7.5, ncol=2, frameon=True)
    ax_traj.grid(True, linestyle="--", alpha=0.45)

    # Right panel: Top 12 rank movers by rank_range
    movers = rank_stability_df.sort_values(by=["rank_range", "baseline_rank"], ascending=[False, True]).head(12).iloc[::-1].reset_index(drop=True)
    y = list(range(len(movers)))
    ax_mov.barh(y, movers["rank_range"], color="#f59e0b", edgecolor="#92400e", alpha=0.9)
    for i, r in movers.iterrows():
        ax_mov.text(r["rank_range"] + 0.4, i, f"{int(r['min_rank'])}–{int(r['max_rank'])} (base #{int(r['baseline_rank'])})", va="center", fontsize=8, fontweight="bold")

    ax_mov.set_yticks(y)
    ax_mov.set_yticklabels([f"{r['company_name']} ({r['company_id']})" for _, r in movers.iterrows()], fontsize=8.5, fontweight="bold")
    ax_mov.set_xlabel("Rank Range (Max Rank - Min Rank)", fontsize=10, fontweight="bold")
    ax_mov.set_xlim(0, max(movers["rank_range"].max(), 5) * 1.38)
    ax_mov.set_title("Largest Rank Movements Across Weighting Schemes", fontsize=11.5, fontweight="bold", pad=10)
    ax_mov.grid(axis="x", linestyle="--", alpha=0.45)

    fig.text(0.5, 0.03, FOOTNOTE_TEXT, ha="center", fontsize=8.2, color="#475569", style="italic")

    out_path = output_dir / "ranking_stability.png"
    plt.savefig(out_path, bbox_inches="tight")
    plt.close(fig)
    return out_path


def plot_concentration_comparison(conc_df: pd.DataFrame, conc_summary: Dict[str, Any], output_dir: Path) -> Path:
    """Compare inverse supplier count, equal-share HHI proxy, normalized HHI proxy, and log concentration."""
    fig, (ax_curve, ax_vuln) = plt.subplots(1, 2, figsize=(15, 6.2), dpi=300)
    fig.subplots_adjust(wspace=0.28, bottom=0.18)

    nonzero = conc_df[conc_df["in_degree_supplier_count"] >= 1].sort_values("in_degree_supplier_count").drop_duplicates("in_degree_supplier_count")
    ks = nonzero["in_degree_supplier_count"].tolist()

    ax_curve.plot(ks, nonzero["inverse_supplier_count"], marker="o", linewidth=2.2, color="#2563eb", label="1/k == Equal-Share HHI Proxy (0–1)")
    ax_curve.plot(ks, nonzero["normalized_hhi_equal_share_proxy"], marker="s", linestyle="--", linewidth=2.0, color="#dc2626", label="Normalized HHI (Equal-Share Proxy)")
    ax_curve.plot(ks, nonzero["log_diversification_concentration"], marker="^", linestyle="-.", linewidth=2.0, color="#0d9488", label="Log Diversification Concentration")

    ax_curve.set_xlabel("Recorded Supplier Count (in_degree = k)", fontsize=10, fontweight="bold")
    ax_curve.set_ylabel("Concentration Proxy Value [0, 1]", fontsize=10, fontweight="bold")
    ax_curve.set_title("Concentration Proxy Curves vs. Recorded Supplier Count", fontsize=11.5, fontweight="bold", pad=10)
    ax_curve.legend(loc="upper right", fontsize=8.2, frameon=True)
    ax_curve.grid(True, linestyle="--", alpha=0.45)

    # Right panel: Vulnerability rank correlation & Top-20 overlap under alternative concentration proxies
    variants = conc_summary["variant_comparisons_vs_baseline"]
    names = list(variants.keys())
    x = list(range(len(names)))
    rhos = [variants[n]["spearman_rho_vs_baseline_vuln"] * 100.0 for n in names]
    t20s = [variants[n]["top_20_overlap_pct"] for n in names]
    w = 0.35

    ax_vuln.bar([i - w / 2 for i in x], rhos, w, label="Spearman rho x100", color="#6366f1", edgecolor="#312e81")
    ax_vuln.bar([i + w / 2 for i in x], t20s, w, label="Top-20 Overlap (%)", color="#f59e0b", edgecolor="#92400e")
    for i in x:
        ax_vuln.text(i - w / 2, rhos[i] + 1.5, f"{rhos[i]:.1f}", ha="center", va="bottom", fontsize=8, fontweight="bold")
        ax_vuln.text(i + w / 2, t20s[i] + 1.5, f"{t20s[i]:.0f}%", ha="center", va="bottom", fontsize=8, fontweight="bold")

    short_labels = ["Inverse k\n(Baseline)", "Equal-Share\nHHI Proxy", "Normalized HHI\n(Equal-Share)", "Log\nConcentration"]
    ax_vuln.set_xticks(x)
    ax_vuln.set_xticklabels(short_labels, fontsize=8.5, fontweight="bold")
    ax_vuln.set_ylabel("Agreement with Baseline Vulnerability (%)", fontsize=10, fontweight="bold")
    ax_vuln.set_ylim(0, 118)
    ax_vuln.set_title("Impact of Concentration Proxy on Vulnerability Ranking", fontsize=11.5, fontweight="bold", pad=10)
    ax_vuln.legend(loc="lower left", fontsize=8.2, frameon=True)
    ax_vuln.grid(axis="y", linestyle="--", alpha=0.45)

    fig.text(0.5, 0.03, FOOTNOTE_TEXT, ha="center", fontsize=8.2, color="#475569", style="italic")

    out_path = output_dir / "concentration_metric_comparison.png"
    plt.savefig(out_path, bbox_inches="tight")
    plt.close(fig)
    return out_path


def plot_scenario_validation(scen_val_df: pd.DataFrame, output_dir: Path) -> Path:
    """Plot validation comparison of recommended scenarios: overlap %, structural resilience %, and duplicate avoidance."""
    fig, (ax_ov, ax_res) = plt.subplots(1, 2, figsize=(16, 6.4), dpi=300)
    fig.subplots_adjust(wspace=0.26, bottom=0.22)

    labels = [
        f"{r['scenario_id']}\n({r['selection_strategy'][:18]})"
        for _, r in scen_val_df.iterrows()
    ]
    x = list(range(len(scen_val_df)))

    uniq = scen_val_df["unique_downstream_exposure"].tolist()
    avoided = scen_val_df["double_counting_avoided"].tolist()
    ov_pct = scen_val_df["overlap_percentage_of_exposed"].tolist()
    res_pct = scen_val_df["structural_resilience_pct"].tolist()

    ax_ov.bar(x, uniq, width=0.48, label="Unique Downstream Exposure", color="#2563eb", edgecolor="#1e3a8a")
    ax_ov.bar(x, avoided, width=0.48, bottom=uniq, label="Double-Counting Avoided", color="#cbd5e1", edgecolor="#475569")

    max_tot = max((u + a for u, a in zip(uniq, avoided)), default=1)
    for i in x:
        ax_ov.text(i, uniq[i] + avoided[i] + max_tot * 0.02, f"Uniq: {uniq[i]}\nSum: {uniq[i]+avoided[i]}", ha="center", va="bottom", fontsize=7.4, fontweight="bold")

    ax_ov.set_xticks(x)
    ax_ov.set_xticklabels(labels, fontsize=7.6, fontweight="bold", rotation=15, ha="right")
    ax_ov.set_ylabel("Company Count", fontsize=10, fontweight="bold")
    ax_ov.set_ylim(0, max_tot * 1.25)
    ax_ov.set_title("Recommended Scenarios: Union vs. Double-Counted Sum", fontsize=11.5, fontweight="bold", pad=10)
    ax_ov.legend(loc="upper left", fontsize=8.2, frameon=True)
    ax_ov.grid(axis="y", linestyle="--", alpha=0.45)

    w = 0.36
    ax_res.bar([i - w / 2 for i in x], ov_pct, w, label="Overlapping Exposure (%)", color="#7c3aed", edgecolor="#4c1d95")
    ax_res.bar([i + w / 2 for i in x], res_pct, w, label="Structural Resilience (%)", color="#0ea5e9", edgecolor="#0369a1")

    for i in x:
        ax_res.text(i - w / 2, ov_pct[i] + 1.5, f"{ov_pct[i]:.1f}%", ha="center", va="bottom", fontsize=7.3, fontweight="bold")
        ax_res.text(i + w / 2, res_pct[i] + 1.5, f"{res_pct[i]:.1f}%", ha="center", va="bottom", fontsize=7.3, fontweight="bold")

    ax_res.set_xticks(x)
    ax_res.set_xticklabels(labels, fontsize=7.6, fontweight="bold", rotation=15, ha="right")
    ax_res.set_ylabel("Percentage (%)", fontsize=10, fontweight="bold")
    ax_res.set_ylim(0, 118)
    ax_res.set_title("Overlap Concentration vs. Structural Resilience", fontsize=11.5, fontweight="bold", pad=10)
    ax_res.legend(loc="upper right", fontsize=8.2, frameon=True)
    ax_res.grid(axis="y", linestyle="--", alpha=0.45)

    fig.text(0.5, 0.03, FOOTNOTE_TEXT, ha="center", fontsize=8.2, color="#475569", style="italic")

    out_path = output_dir / "scenario_validation.png"
    plt.savefig(out_path, bbox_inches="tight")
    plt.close(fig)
    return out_path


def run_phase6_validation(
    master_graph: Optional[nx.DiGraph] = None,
    output_dir: Optional[Path] = None,
    expected_nodes: Optional[int] = 250,
    expected_edges: Optional[int] = 445,
) -> Dict[str, Any]:
    """
    Execute all Phase 6 validation modules and write the 12 required deliverables
    into `results/validation/`.
    """
    G = master_graph if master_graph is not None else build_network()
    out_dir = output_dir if output_dir is not None else get_validation_results_dir()
    out_dir.mkdir(parents=True, exist_ok=True)

    baseline_nodes = G.number_of_nodes()
    baseline_edges = G.number_of_edges()
    if expected_nodes is not None:
        assert baseline_nodes == expected_nodes, f"Expected {expected_nodes} nodes, got {baseline_nodes}"
    if expected_edges is not None:
        assert baseline_edges == expected_edges, f"Expected {expected_edges} edges, got {baseline_edges}"

    simulator = DisruptionSimulator(master_graph=G)

    # Reuse Phase 5 engine directly
    crit_df, supplier_stats, upstream_exp, unbuf_exp = compute_supplier_criticality(G, simulator=simulator)
    vuln_df = compute_supplier_vulnerability(G, crit_df, upstream_exp, unbuf_exp)
    rec_df, multi_results = recommend_disruption_scenarios(G, crit_df, supplier_stats, simulator=simulator)

    # Phase 6 validation modules
    sens_df, rank_stability_df, cat_sens_df, _ = run_criticality_sensitivity(crit_df)
    conc_df, conc_summary = evaluate_concentration_metrics(G, vuln_df, crit_df, upstream_exp, unbuf_exp)
    vuln_val_df, vuln_audit = validate_vulnerability_mechanics(G, vuln_df, crit_df, upstream_exp, unbuf_exp)
    scen_val_df, scen_summary = validate_scenario_recommendations(G, rec_df, multi_results, simulator)
    synth_df = run_synthetic_robustness_suite()

    # Verify original master graph invariance
    assert G.number_of_nodes() == baseline_nodes, "Master graph node count altered!"
    assert G.number_of_edges() == baseline_edges, "Master graph edge count altered!"

    # Save 7 CSV reports
    f_sens = out_dir / "criticality_weight_sensitivity.csv"
    f_stab = out_dir / "criticality_rank_stability.csv"
    f_conc = out_dir / "supplier_concentration_comparison.csv"
    f_vuln = out_dir / "vulnerability_score_validation.csv"
    f_scen = out_dir / "scenario_recommendation_validation.csv"
    f_synth = out_dir / "synthetic_robustness_results.csv"
    f_cat = out_dir / "risk_category_sensitivity.csv"

    sens_df.to_csv(f_sens, index=False)
    rank_stability_df.to_csv(f_stab, index=False)
    conc_df.to_csv(f_conc, index=False)
    vuln_val_df.to_csv(f_vuln, index=False)
    scen_val_df.to_csv(f_scen, index=False)
    synth_df.to_csv(f_synth, index=False)
    cat_sens_df.to_csv(f_cat, index=False)

    # Generate 4 PNG plots
    p_sens = plot_criticality_sensitivity(sens_df, rank_stability_df, out_dir)
    p_stab = plot_ranking_stability(rank_stability_df, out_dir)
    p_conc = plot_concentration_comparison(conc_df, conc_summary, out_dir)
    p_scen = plot_scenario_validation(scen_val_df, out_dir)

    # Save JSON validation summary
    consistent_top10 = rank_stability_df[rank_stability_df["consistently_top_10"]]["company_name"].tolist()
    consistent_top20 = rank_stability_df[rank_stability_df["consistently_top_20"]]["company_name"].tolist()
    largest_movers = rank_stability_df.sort_values(by=["rank_range", "baseline_rank"], ascending=[False, True]).head(5)[
        ["company_id", "company_name", "baseline_rank", "min_rank", "max_rank", "rank_range", "rank_shift_explanation"]
    ].to_dict(orient="records")

    summary_payload = {
        "metadata": {
            "phase": "Phase 6 - Risk Intelligence Validation & Robustness Testing",
            "master_graph_nodes_verified": G.number_of_nodes(),
            "master_graph_edges_verified": G.number_of_edges(),
            "scoring_logic_modified": False,
            "limitations": {
                **RISK_INTELLIGENCE_LIMITATIONS,
                "stability_not_predictive_accuracy": (
                    "High Spearman correlation and ranking stability demonstrate mathematical "
                    "robustness to weight perturbations on the recorded graph, NOT real-world "
                    "predictive accuracy or empirical procurement risk."
                ),
            },
        },
        "criticality_sensitivity_summary": sens_df.to_dict(orient="records"),
        "ranking_stability_highlights": {
            "consistently_top_10_across_all_6_schemes": consistent_top10,
            "consistently_top_20_across_all_6_schemes": consistent_top20,
            "largest_rank_movers": largest_movers,
        },
        "concentration_metric_validation": conc_summary,
        "vulnerability_validation": vuln_audit,
        "scenario_recommendation_validation": scen_summary,
        "synthetic_robustness_summary": {
            "total_cases": len(synth_df),
            "passed_cases": int(synth_df["validation_passed"].sum()),
            "all_passed": bool(synth_df["validation_passed"].all()),
            "cases": synth_df.to_dict(orient="records"),
        },
    }
    f_json = out_dir / "phase6_validation_summary.json"
    with open(f_json, "w", encoding="utf-8") as f:
        json.dump(summary_payload, f, indent=4)

    return {
        "output_dir": str(out_dir),
        "sensitivity_df": sens_df,
        "rank_stability_df": rank_stability_df,
        "concentration_df": conc_df,
        "vulnerability_validation_df": vuln_val_df,
        "scenario_validation_df": scen_val_df,
        "synthetic_df": synth_df,
        "category_sensitivity_df": cat_sens_df,
        "summary_json": summary_payload,
        "generated_files": [
            str(f_sens), str(f_stab), str(f_conc), str(f_vuln),
            str(f_scen), str(f_synth), str(f_cat), str(f_json),
            str(p_sens), str(p_stab), str(p_conc), str(p_scen),
        ],
    }


def print_validation_summary(res: Dict[str, Any]) -> None:
    """Print concise terminal summary of Phase 6 validation findings."""
    divider = "=" * 96
    print("\n" + divider)
    print("  PHASE 6: RISK INTELLIGENCE VALIDATION & ROBUSTNESS TESTING")
    print(divider)
    print("\n[1] CRITICALITY WEIGHT SENSITIVITY")
    print(
        res["sensitivity_df"][
            [
                "weighting_scheme",
                "spearman_rho_all_nodes",
                "spearman_rho_active_suppliers",
                "top_10_overlap_pct",
                "top_20_overlap_pct",
                "category_changes_vs_baseline",
            ]
        ].to_string(index=False)
    )
    print("\n[2] SYNTHETIC ROBUSTNESS SUITE")
    print(res["synthetic_df"][["synthetic_case", "nodes", "edges", "validation_passed", "observed_metrics"]].to_string(index=False))
    print(f"\nAll 12 Phase 6 deliverables saved to: {res['output_dir']}\n" + divider + "\n")


if __name__ == "__main__":
    output = run_phase6_validation()
    print_validation_summary(output)
