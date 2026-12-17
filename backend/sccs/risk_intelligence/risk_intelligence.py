"""
Supply Chain Cascade Simulator - Phase 5: Intelligent Supply Chain Risk & Scenario Analysis
=========================================================================================
Transforms SCCS into an explainable structural risk intelligence system with five
modular analytical components:

1. Module 1 — Critical Supplier Identification (`compute_supplier_criticality`):
   Evaluates supplier systemic importance using normalized out-degree downstream
   reachability, unbuffered downstream count, reverse PageRank (upstream influence),
   betweenness centrality, and maximum cascade depth.
2. Module 2 — Supplier Vulnerability Ranking (`compute_supplier_vulnerability`):
   Ranks structural vulnerability using unbuffered upstream exposure frequency,
   recorded supplier concentration (1 / in_degree), total upstream exposure frequency,
   and systemic criticality spillover.
3. Module 3 — Intelligent Scenario Recommendation (`recommend_disruption_scenarios`):
   Selects an informative, deduplicated set of multi-supplier disruption scenarios
   by reusing the Phase 4 `DisruptionSimulator.run_multi_simulation()` engine.
4. Module 4 — Risk Comparison Engine (`compare_scenario_risks`):
   Compares single-supplier baselines against recommended multi-supplier scenarios
   using consistent denominators, union exposure, overlap, depth, and resilience.
5. Module 5 — Early Warning Intelligence (`generate_early_warnings`):
   Produces explainable structural warning messages citing triggering metrics,
   rationale, and what real-world operational data is needed to confirm risk.

Scientific Integrity Guardrails:
- Structural scores in [0, 100] reflect recorded network topology only. They are NOT
  failure probabilities, financial loss estimates, or live operational alerts.
- Master graph (250 nodes, 445 edges) is strictly read-only and verified unchanged.
"""

from __future__ import annotations

import json
from itertools import combinations
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import networkx as nx
import pandas as pd

from sccs.network.build_network import build_network
from sccs.simulation.disruption_simulator import DisruptionSimulator, SIMULATION_ASSUMPTIONS
from sccs.utils.paths import get_results_dir as _get_project_results_dir


# Documented, non-arbitrary scoring weights (each set sums to 1.00)
CRITICALITY_WEIGHTS: Dict[str, float] = {
    "downstream_reach_norm": 0.30,
    "non_resilient_downstream_norm": 0.25,
    "reverse_pagerank_norm": 0.20,
    "betweenness_norm": 0.15,
    "max_cascade_depth_norm": 0.10,
}

VULNERABILITY_WEIGHTS: Dict[str, float] = {
    "unbuffered_exposure_norm": 0.35,
    "supplier_concentration_index": 0.25,
    "upstream_exposure_norm": 0.20,
    "criticality_norm": 0.20,
}

RISK_CATEGORY_THRESHOLDS: List[Tuple[float, str]] = [
    (60.0, "Critical"),
    (40.0, "High"),
    (20.0, "Moderate"),
    (0.0, "Low"),
]

RISK_INTELLIGENCE_LIMITATIONS: Dict[str, str] = {
    **SIMULATION_ASSUMPTIONS,
    "scores_not_failure_probabilities": (
        "Criticality and structural vulnerability scores are normalized [0, 100] topological "
        "indices derived from recorded graph relationships. They do not represent actual "
        "supplier failure probabilities, disruption likelihoods, or dollar financial risk."
    ),
    "warnings_not_live_alerts": (
        "Early warnings identify structural concentration and cascade exposure patterns in "
        "recorded supply links. Confirming operational risk requires real-world volume, "
        "inventory buffer, lead-time, and contract substitutability data."
    ),
}

FOOTNOTE_TEXT = (
    "Scientific Note: Scores reflect recorded graph topology only (not failure probabilities, "
    "capacities, or financial losses). Master graph: 250 nodes, 445 edges."
)


def get_risk_intelligence_dir(base_dir: Optional[Path] = None) -> Path:
    """Return and create the `results/risk_intelligence` output directory."""
    return _get_project_results_dir("risk_intelligence", base_dir=base_dir)


def validate_weights(weights: Dict[str, float], label: str) -> None:
    """Ensure scoring weights are non-negative and sum to 1.0 within floating tolerance."""
    if not weights:
        raise ValueError(f"{label} weights must not be empty.")
    for k, w in weights.items():
        if w < 0.0:
            raise ValueError(f"Weight '{k}' in {label} must be non-negative (got {w}).")
    total = sum(weights.values())
    if abs(total - 1.0) > 1e-6:
        raise ValueError(f"{label} weights must sum to 1.0 (got {total:.6f}).")


def min_max_normalize(values: Sequence[float]) -> List[float]:
    """Min-max normalize a sequence of numbers into [0.0, 1.0] safely."""
    if not values:
        return []
    lo = min(values)
    hi = max(values)
    span = hi - lo
    if span <= 0.0:
        return [0.0 for _ in values]
    return [(v - lo) / span for v in values]


def classify_risk_category(score: float) -> str:
    """Map a [0, 100] structural score to a documented risk category."""
    if score <= 0.0:
        return "Minimal"
    for threshold, label in RISK_CATEGORY_THRESHOLDS:
        if score >= threshold:
            return label
    return "Low"


def _compute_downstream_exposure_profiles(
    G: nx.DiGraph,
    simulator: DisruptionSimulator,
) -> Tuple[Dict[str, Dict[str, Any]], Dict[str, int], Dict[str, int]]:
    """
    Run single-supplier simulations for all active suppliers (out_degree > 0) to
    capture downstream reach, depth, non-resilient exposure, and reverse per-node
    upstream exposure counts without mutating `G`.
    """
    supplier_stats: Dict[str, Dict[str, Any]] = {}
    upstream_exposure_counts: Dict[str, int] = {n: 0 for n in G.nodes()}
    unbuffered_exposure_counts: Dict[str, int] = {n: 0 for n in G.nodes()}

    for node in G.nodes():
        if G.out_degree(node) == 0:
            supplier_stats[node] = {
                "downstream_reachable_count": 0,
                "downstream_reachability_pct": 0.0,
                "max_cascade_depth": 0,
                "non_resilient_downstream_count": 0,
                "resilient_downstream_count": 0,
                "downstream_resilience_pct": 0.0,
                "downstream_set": set(),
                "exposed_df": pd.DataFrame(),
            }
            continue

        sim_res = simulator.run_simulation(node)
        df = sim_res["exposed_df"]
        ds_set = set(df["company_id"]) if not df.empty else set()

        for cid in ds_set:
            upstream_exposure_counts[cid] += 1
        if not df.empty:
            no_unaff_ids = df.loc[~df["has_unaffected_recorded_supplier"], "company_id"]
            for cid in no_unaff_ids:
                unbuffered_exposure_counts[cid] += 1

        supplier_stats[node] = {
            "downstream_reachable_count": sim_res["total_downstream_reachable"],
            "downstream_reachability_pct": sim_res["percentage_of_network_exposed"],
            "max_cascade_depth": sim_res["maximum_cascade_depth"],
            "non_resilient_downstream_count": sim_res["companies_without_unaffected_suppliers"],
            "resilient_downstream_count": sim_res["companies_with_unaffected_suppliers"],
            "downstream_resilience_pct": sim_res["structural_resilience_percentage"],
            "downstream_set": ds_set,
            "exposed_df": df,
        }

    return supplier_stats, upstream_exposure_counts, unbuffered_exposure_counts


def compute_supplier_criticality(
    G: nx.DiGraph,
    simulator: Optional[DisruptionSimulator] = None,
    weights: Optional[Dict[str, float]] = None,
) -> Tuple[pd.DataFrame, Dict[str, Dict[str, Any]], Dict[str, int], Dict[str, int]]:
    """
    Module 1: Explainable Supplier Criticality Identification.
    Direction-aware: distinguishes `out_degree` (direct customers) and reverse PageRank
    (upstream supplier influence on G^T) from `in_degree` (upstream supplier dependencies)
    and forward PageRank (downstream accumulation).
    """
    w = weights if weights is not None else CRITICALITY_WEIGHTS
    validate_weights(w, "CRITICALITY_WEIGHTS")

    if G.number_of_nodes() == 0:
        raise ValueError("Cannot compute criticality on an empty graph.")

    sim = simulator if simulator is not None else DisruptionSimulator(G)
    orig_nodes, orig_edges = G.number_of_nodes(), G.number_of_edges()

    betweenness = nx.betweenness_centrality(G, normalized=True)
    pagerank_fwd = nx.pagerank(G)
    pagerank_rev = nx.pagerank(G.reverse(copy=True))

    supplier_stats, upstream_exp, unbuf_exp = _compute_downstream_exposure_profiles(G, sim)

    nodes = list(G.nodes())
    raw_reach = [float(supplier_stats[n]["downstream_reachable_count"]) for n in nodes]
    raw_non_res = [float(supplier_stats[n]["non_resilient_downstream_count"]) for n in nodes]
    # Pure sinks (out_degree == 0) carry zero upstream supplier influence
    raw_pr_rev = [float(pagerank_rev[n]) if G.out_degree(n) > 0 else 0.0 for n in nodes]
    raw_betw = [float(betweenness[n]) for n in nodes]
    raw_depth = [float(supplier_stats[n]["max_cascade_depth"]) for n in nodes]

    norm_reach = min_max_normalize(raw_reach)
    norm_non_res = min_max_normalize(raw_non_res)
    norm_pr_rev = min_max_normalize(raw_pr_rev)
    norm_betw = min_max_normalize(raw_betw)
    norm_depth = min_max_normalize(raw_depth)

    rows: List[Dict[str, Any]] = []
    for idx, n in enumerate(nodes):
        out_d = int(G.out_degree(n))
        in_d = int(G.in_degree(n))
        stats = supplier_stats[n]

        c_reach = w["downstream_reach_norm"] * norm_reach[idx] * 100.0
        c_unbuf = w["non_resilient_downstream_norm"] * norm_non_res[idx] * 100.0
        c_pr = w["reverse_pagerank_norm"] * norm_pr_rev[idx] * 100.0
        c_betw = w["betweenness_norm"] * norm_betw[idx] * 100.0
        c_depth = w["max_cascade_depth_norm"] * norm_depth[idx] * 100.0

        score = round(c_reach + c_unbuf + c_pr + c_betw + c_depth, 2)
        if out_d == 0:
            score = 0.0
            c_reach = c_unbuf = c_pr = c_betw = c_depth = 0.0

        category = classify_risk_category(score)

        # Build concise human-readable explanation
        if out_d == 0:
            explanation = "Pure downstream sink (0 direct customers); no downstream cascade propagation."
        else:
            contribs = [
                ("downstream reach", c_reach),
                ("unbuffered downstream exposure", c_unbuf),
                ("upstream influence (reverse PageRank)", c_pr),
                ("chokepoint betweenness", c_betw),
                ("cascade depth", c_depth),
            ]
            top_driver = max(contribs, key=lambda x: x[1])[0]
            explanation = (
                f"Supplies {out_d} direct customer(s) and reaches {stats['downstream_reachable_count']} "
                f"downstream firm(s) ({stats['downstream_reachability_pct']:.1f}% of network, depth {stats['max_cascade_depth']}); "
                f"{stats['non_resilient_downstream_count']} exposed firm(s) lack unaffected recorded suppliers; "
                f"primary score driver: {top_driver}."
            )

        rows.append({
            "company_id": n,
            "company_name": G.nodes[n].get("name", n),
            "sector": G.nodes[n].get("sector", "Unknown"),
            "country": G.nodes[n].get("country", "Unknown"),
            "out_degree": out_d,
            "in_degree": in_d,
            "betweenness_centrality": round(float(betweenness[n]), 6),
            "pagerank_upstream_influence": round(float(pagerank_rev[n]), 6),
            "pagerank_downstream_dependency": round(float(pagerank_fwd[n]), 6),
            "downstream_reachable_count": stats["downstream_reachable_count"],
            "downstream_reachability_pct": stats["downstream_reachability_pct"],
            "max_cascade_depth": stats["max_cascade_depth"],
            "non_resilient_downstream_count": stats["non_resilient_downstream_count"],
            "resilient_downstream_count": stats["resilient_downstream_count"],
            "downstream_resilience_pct": stats["downstream_resilience_pct"],
            "downstream_reach_norm": round(norm_reach[idx], 6),
            "non_resilient_downstream_norm": round(norm_non_res[idx], 6),
            "reverse_pagerank_norm": round(norm_pr_rev[idx], 6),
            "betweenness_norm": round(norm_betw[idx], 6),
            "max_cascade_depth_norm": round(norm_depth[idx], 6),
            "contrib_downstream_reach": round(c_reach, 2),
            "contrib_non_resilient_downstream": round(c_unbuf, 2),
            "contrib_reverse_pagerank": round(c_pr, 2),
            "contrib_betweenness": round(c_betw, 2),
            "contrib_cascade_depth": round(c_depth, 2),
            "supplier_criticality_score": score,
            "criticality_category": category,
            "criticality_explanation": explanation,
        })

    crit_df = pd.DataFrame(rows).sort_values(
        by=["supplier_criticality_score", "downstream_reachable_count", "out_degree", "company_name"],
        ascending=[False, False, False, True],
    ).reset_index(drop=True)
    crit_df.insert(0, "criticality_rank", range(1, len(crit_df) + 1))

    assert G.number_of_nodes() == orig_nodes and G.number_of_edges() == orig_edges
    return crit_df, supplier_stats, upstream_exp, unbuf_exp


def compute_supplier_vulnerability(
    G: nx.DiGraph,
    crit_df: pd.DataFrame,
    upstream_exp: Dict[str, int],
    unbuf_exp: Dict[str, int],
    weights: Optional[Dict[str, float]] = None,
) -> pd.DataFrame:
    """
    Module 2: Structural Vulnerability Ranking.
    Combines unbuffered upstream exposure frequency, recorded supplier concentration
    (1 / in_degree), total upstream exposure frequency, and systemic criticality spillover.
    """
    w = weights if weights is not None else VULNERABILITY_WEIGHTS
    validate_weights(w, "VULNERABILITY_WEIGHTS")

    crit_lookup = crit_df.set_index("company_id").to_dict(orient="index")
    nodes = list(G.nodes())

    raw_unbuf = [float(unbuf_exp.get(n, 0)) for n in nodes]
    raw_up_exp = [float(upstream_exp.get(n, 0)) for n in nodes]
    raw_conc = [1.0 / G.in_degree(n) if G.in_degree(n) > 0 else 0.0 for n in nodes]
    raw_crit_norm = [float(crit_lookup[n]["supplier_criticality_score"]) / 100.0 for n in nodes]

    norm_unbuf = min_max_normalize(raw_unbuf)
    norm_up_exp = min_max_normalize(raw_up_exp)

    rows: List[Dict[str, Any]] = []
    for idx, n in enumerate(nodes):
        in_d = int(G.in_degree(n))
        out_d = int(G.out_degree(n))
        crit_info = crit_lookup[n]

        c_unbuf = w["unbuffered_exposure_norm"] * norm_unbuf[idx] * 100.0
        c_conc = w["supplier_concentration_index"] * raw_conc[idx] * 100.0
        c_up = w["upstream_exposure_norm"] * norm_up_exp[idx] * 100.0
        c_crit = w["criticality_norm"] * raw_crit_norm[idx] * 100.0

        vuln_score = round(c_unbuf + c_conc + c_up + c_crit, 2)
        vuln_cat = classify_risk_category(vuln_score)

        if vuln_score == 0.0:
            reason = "Isolated node with 0 recorded suppliers and 0 downstream customers."
        else:
            parts = []
            if in_d == 1:
                parts.append("single recorded direct supplier (concentration=1.00)")
            elif in_d > 1:
                parts.append(f"{in_d} recorded suppliers (concentration={raw_conc[idx]:.2f})")
            else:
                parts.append("upstream source node (0 recorded upstream suppliers)")
            if unbuf_exp.get(n, 0) > 0:
                parts.append(f"exposed without unaffected alternative in {unbuf_exp[n]} upstream scenario(s)")
            if out_d > 0:
                parts.append(f"downstream criticality score={crit_info['supplier_criticality_score']:.2f}")
            reason = "; ".join(parts) + "."

        rows.append({
            "company_id": n,
            "company_name": G.nodes[n].get("name", n),
            "sector": G.nodes[n].get("sector", "Unknown"),
            "country": G.nodes[n].get("country", "Unknown"),
            "in_degree": in_d,
            "out_degree": out_d,
            "supplier_concentration_index": round(raw_conc[idx], 4),
            "is_single_recorded_supplier": (in_d == 1),
            "upstream_exposure_count": int(upstream_exp.get(n, 0)),
            "unbuffered_exposure_count": int(unbuf_exp.get(n, 0)),
            "downstream_reachable_count": crit_info["downstream_reachable_count"],
            "downstream_resilience_pct": crit_info["downstream_resilience_pct"],
            "supplier_criticality_score": crit_info["supplier_criticality_score"],
            "criticality_category": crit_info["criticality_category"],
            "contrib_unbuffered_exposure": round(c_unbuf, 2),
            "contrib_supplier_concentration": round(c_conc, 2),
            "contrib_upstream_exposure": round(c_up, 2),
            "contrib_criticality_spillover": round(c_crit, 2),
            "structural_vulnerability_score": vuln_score,
            "vulnerability_category": vuln_cat,
            "vulnerability_explanation": reason,
        })

    vuln_df = pd.DataFrame(rows).sort_values(
        by=["structural_vulnerability_score", "unbuffered_exposure_count", "supplier_criticality_score", "company_name"],
        ascending=[False, False, False, True],
    ).reset_index(drop=True)
    vuln_df.insert(0, "vulnerability_rank", range(1, len(vuln_df) + 1))
    return vuln_df


def recommend_disruption_scenarios(
    G: nx.DiGraph,
    crit_df: pd.DataFrame,
    supplier_stats: Dict[str, Dict[str, Any]],
    simulator: Optional[DisruptionSimulator] = None,
    top_pool_size: int = 12,
    max_scenarios: int = 7,
) -> Tuple[pd.DataFrame, List[Dict[str, Any]]]:
    """
    Module 3: Intelligent Scenario Recommendation.
    Selects a curated, deduplicated set of informative multi-supplier scenarios
    from top-criticality candidates without brute-forcing all graph pairs.
    """
    if max_scenarios < 1:
        raise ValueError("max_scenarios must be >= 1.")

    sim = simulator if simulator is not None else DisruptionSimulator(G)
    active_crit = crit_df[crit_df["out_degree"] > 0].copy()
    if len(active_crit) < 2:
        return pd.DataFrame(), []

    pool_df = active_crit.head(min(top_pool_size, len(active_crit)))
    pool_ids = pool_df["company_id"].tolist()
    crit_score_map = dict(zip(crit_df["company_id"], crit_df["supplier_criticality_score"]))
    name_map = dict(zip(crit_df["company_id"], crit_df["company_name"]))

    # Pre-evaluate candidate pairs within the small top-criticality pool
    pair_evals: List[Dict[str, Any]] = []
    for a, b in combinations(pool_ids, 2):
        res = sim.run_multi_simulation([a, b])
        pair_evals.append({
            "targets": tuple(sorted((a, b))),
            "res": res,
            "union_exposed": res["total_unique_exposed"],
            "overlap_count": res["overlapping_exposed_companies_count"],
            "resilience_pct": res["structural_resilience_percentage"],
            "combined_crit": crit_score_map[a] + crit_score_map[b],
        })

    selected: List[Tuple[Tuple[str, ...], str, str]] = []
    seen_sets: set = set()

    def _add_candidate(targets: Sequence[str], strategy: str, reason: str) -> None:
        canonical = tuple(sorted(targets))
        if len(canonical) < 2 or canonical in seen_sets or len(selected) >= max_scenarios:
            return
        for tid in canonical:
            if tid not in G:
                return
        seen_sets.add(canonical)
        selected.append((canonical, strategy, reason))

    # 1. Top-2 Critical Suppliers
    _add_candidate(
        pool_ids[:2],
        "Top Criticality Pair",
        f"Combines the two highest-criticality suppliers ({name_map[pool_ids[0]]} and {name_map[pool_ids[1]]}) by structural criticality score.",
    )

    # 2. Highest Overlapping Exposure Pair
    if pair_evals:
        best_ovlp = max(pair_evals, key=lambda p: (p["overlap_count"], p["union_exposed"], p["combined_crit"]))
        t0, t1 = best_ovlp["targets"]
        _add_candidate(
            [t0, t1],
            "Maximum Overlapping Cascade",
            f"Produces maximum multi-source overlap ({best_ovlp['overlap_count']} firms simultaneously reached by both {name_map[t0]} and {name_map[t1]}).",
        )

    # 3. Widest Combined Union Reach Pair
    if pair_evals:
        best_reach = max(pair_evals, key=lambda p: (p["union_exposed"], -p["overlap_count"], p["combined_crit"]))
        t0, t1 = best_reach["targets"]
        _add_candidate(
            [t0, t1],
            "Maximum Combined Network Reach",
            f"Maximizes combined downstream union exposure ({best_reach['union_exposed']} unique firms across {name_map[t0]} and {name_map[t1]}).",
        )

    # 4. Lowest Combined Structural Resilience Pair (among pairs exposing >= 10 firms)
    substantial_pairs = [p for p in pair_evals if p["union_exposed"] >= 10]
    if substantial_pairs:
        worst_res = min(substantial_pairs, key=lambda p: (p["resilience_pct"], -p["union_exposed"], -p["combined_crit"]))
        t0, t1 = worst_res["targets"]
        _add_candidate(
            [t0, t1],
            "Lowest Combined Structural Resilience",
            f"Yields the lowest structural resilience ({worst_res['resilience_pct']:.2f}% with unaffected recorded suppliers across {worst_res['union_exposed']} exposed firms) for {name_map[t0]} + {name_map[t1]}.",
        )

    # 5. Top Dual-Hub / Bridge Chokepoint Pair (in_degree > 0 and out_degree > 0)
    bridges = active_crit[active_crit["in_degree"] > 0].sort_values(
        by=["betweenness_centrality", "supplier_criticality_score"], ascending=[False, False]
    )["company_id"].tolist()
    if len(bridges) >= 2:
        _add_candidate(
            bridges[:2],
            "Critical Intermediary Bridge Pair",
            f"Combines the two highest-betweenness dual-hub intermediaries ({name_map[bridges[0]]} and {name_map[bridges[1]]}) connecting upstream and downstream tiers.",
        )

    # 6. Top-3 Critical Suppliers (3-Way Compound Scenario)
    if len(pool_ids) >= 3:
        _add_candidate(
            pool_ids[:3],
            "Top-3 Compound Criticality",
            f"Evaluates 3-way simultaneous disruption of the top three critical suppliers ({', '.join(name_map[i] for i in pool_ids[:3])}).",
        )

    # 7. Benchmark Core Tech-Stack 4-Way Scenario (if all present)
    benchmark_ids = [cid for cid in ("amzn", "msft", "nvda", "intc") if cid in G]
    if len(benchmark_ids) == 4:
        _add_candidate(
            benchmark_ids,
            "Benchmark Semiconductor-Cloud Stack",
            "Evaluates 4-way simultaneous disruption across benchmark semiconductor and cloud suppliers (Amazon, Microsoft, Nvidia, Intel) for cross-phase continuity.",
        )

    rec_rows: List[Dict[str, Any]] = []
    multi_results: List[Dict[str, Any]] = []
    for idx, (targets, strategy, reason) in enumerate(selected, start=1):
        scen_id = "_".join(targets)
        res = sim.run_multi_simulation(list(targets), scenario_id=scen_id)
        multi_results.append(res)
        avg_crit = round(sum(crit_score_map[t] for t in targets) / len(targets), 2)
        rec_rows.append({
            "recommendation_rank": idx,
            "scenario_id": scen_id,
            "selection_strategy": strategy,
            "target_supplier_ids": "; ".join(targets),
            "target_supplier_names": "; ".join(name_map[t] for t in targets),
            "num_targets": len(targets),
            "mean_target_criticality": avg_crit,
            "total_unique_exposed": res["total_unique_exposed"],
            "overlapping_exposed_count": res["overlapping_exposed_companies_count"],
            "maximum_cascade_depth": res["maximum_cascade_depth"],
            "structural_resilience_pct": res["structural_resilience_percentage"],
            "recommendation_reason": reason,
        })

    return pd.DataFrame(rec_rows), multi_results


def compare_scenario_risks(
    G: nx.DiGraph,
    multi_results: List[Dict[str, Any]],
    crit_df: pd.DataFrame,
    vuln_df: pd.DataFrame,
    simulator: Optional[DisruptionSimulator] = None,
) -> pd.DataFrame:
    """
    Module 4: Risk Comparison Engine.
    Compares unique single-supplier baselines (for every target appearing in recommended
    scenarios) alongside recommended multi-supplier scenarios using consistent denominators.
    """
    sim = simulator if simulator is not None else DisruptionSimulator(G)
    crit_map = dict(zip(crit_df["company_id"], crit_df["supplier_criticality_score"]))
    vuln_map = dict(zip(vuln_df["company_id"], vuln_df["structural_vulnerability_score"]))

    comparison_rows: List[Dict[str, Any]] = []
    seen_singles: set = set()
    ordered_single_ids: List[str] = []
    for res in multi_results:
        for tid in res["target_company_ids"]:
            if tid not in seen_singles:
                seen_singles.add(tid)
                ordered_single_ids.append(tid)

    for tid in ordered_single_ids:
        s_res = sim.run_simulation(tid)
        df = s_res["exposed_df"]
        exposed_ids = df["company_id"].tolist() if not df.empty else []
        max_vuln = round(max((vuln_map[cid] for cid in exposed_ids), default=0.0), 2)
        comparison_rows.append({
            "scenario_id": tid,
            "scenario_type": "single",
            "target_supplier_ids": tid,
            "target_supplier_names": s_res["target_company_name"],
            "num_targets": 1,
            "mean_target_criticality": round(crit_map.get(tid, 0.0), 2),
            "unique_exposed_companies": s_res["total_downstream_reachable"],
            "direct_exposed_companies": s_res["total_direct_customers"],
            "indirect_exposed_companies": s_res["total_indirect_companies"],
            "overlapping_exposed_companies": 0,
            "sum_of_individual_exposures": s_res["total_downstream_reachable"],
            "double_counting_avoided": 0,
            "max_min_cascade_depth": s_res["maximum_cascade_depth"],
            "network_exposure_pct": s_res["percentage_of_network_exposed"],
            "companies_with_unaffected_suppliers": s_res["companies_with_unaffected_suppliers"],
            "companies_without_unaffected_suppliers": s_res["companies_without_unaffected_suppliers"],
            "structural_resilience_pct": s_res["structural_resilience_percentage"],
            "max_vulnerability_among_exposed": max_vuln,
        })

    for m_res in multi_results:
        df = m_res["exposed_df"]
        exposed_ids = df["company_id"].tolist() if not df.empty else []
        max_vuln = round(max((vuln_map[cid] for cid in exposed_ids), default=0.0), 2)
        t_ids = m_res["target_company_ids"]
        comparison_rows.append({
            "scenario_id": m_res["scenario_id"],
            "scenario_type": "multi",
            "target_supplier_ids": "; ".join(t_ids),
            "target_supplier_names": "; ".join(m_res["target_company_names"]),
            "num_targets": m_res["num_disrupted_suppliers"],
            "mean_target_criticality": round(sum(crit_map.get(t, 0.0) for t in t_ids) / len(t_ids), 2),
            "unique_exposed_companies": m_res["total_unique_exposed"],
            "direct_exposed_companies": m_res["total_direct_customers"],
            "indirect_exposed_companies": m_res["total_indirect_companies"],
            "overlapping_exposed_companies": m_res["overlapping_exposed_companies_count"],
            "sum_of_individual_exposures": m_res["sum_of_individual_exposures"],
            "double_counting_avoided": m_res["double_counting_avoided"],
            "max_min_cascade_depth": m_res["maximum_cascade_depth"],
            "network_exposure_pct": m_res["percentage_of_network_exposed"],
            "companies_with_unaffected_suppliers": m_res["companies_with_unaffected_suppliers"],
            "companies_without_unaffected_suppliers": m_res["companies_without_unaffected_suppliers"],
            "structural_resilience_pct": m_res["structural_resilience_percentage"],
            "max_vulnerability_among_exposed": max_vuln,
        })

    return pd.DataFrame(comparison_rows)


def generate_early_warnings(
    G: nx.DiGraph,
    crit_df: pd.DataFrame,
    vuln_df: pd.DataFrame,
    multi_results: List[Dict[str, Any]],
) -> pd.DataFrame:
    """
    Module 5: Early Warning Intelligence.
    Produces transparent structural warning signals grounded strictly in recorded
    topology, explaining trigger metrics, impact, and data needed to confirm risk.
    """
    warnings: List[Dict[str, Any]] = []
    seen_keys: set = set()

    def _add_warning(
        wtype: str,
        severity: str,
        entity_type: str,
        entity_id: str,
        entity_name: str,
        metric: str,
        value: str,
        threshold: str,
        why: str,
        needed_data: str,
        message: str,
    ) -> None:
        key = (wtype, entity_id)
        if key in seen_keys:
            return
        seen_keys.add(key)
        warnings.append({
            "warning_id": f"SW-{len(warnings) + 1:03d}",
            "warning_type": wtype,
            "severity": severity,
            "entity_type": entity_type,
            "entity_id": entity_id,
            "entity_name": entity_name,
            "trigger_metric": metric,
            "trigger_value": value,
            "threshold": threshold,
            "why_it_matters": why,
            "required_real_world_data_to_confirm": needed_data,
            "warning_message": message,
        })

    # 1. High Criticality Suppliers (score >= 45.0 or top structural hubs)
    high_crit = crit_df[crit_df["supplier_criticality_score"] >= 45.0]
    for _, r in high_crit.iterrows():
        sev = "Critical" if r["supplier_criticality_score"] >= 60.0 else "High"
        _add_warning(
            "HIGH_CRITICALITY_SUPPLIER",
            sev,
            "supplier",
            r["company_id"],
            r["company_name"],
            "supplier_criticality_score",
            f"{r['supplier_criticality_score']:.2f}",
            ">= 45.00",
            (
                f"{r['company_name']} reaches {r['downstream_reachable_count']} downstream firms "
                f"({r['downstream_reachability_pct']:.1f}% of network) up to Tier {r['max_cascade_depth']}, "
                f"with {r['non_resilient_downstream_count']} exposed firms lacking unaffected recorded suppliers."
            ),
            "Transaction volumes, customer inventory buffer days, and qualified backup supplier contracts.",
            (
                f"Structural Warning [{sev}]: {r['company_name']} has criticality score "
                f"{r['supplier_criticality_score']:.2f}/100, reaching {r['downstream_reachable_count']} downstream firms."
            ),
        )

    # 2. High Downstream-Reach Foundational Upstream Sources (in_degree == 0, reach >= 20%)
    broad_sources = crit_df[(crit_df["in_degree"] == 0) & (crit_df["downstream_reachability_pct"] >= 20.0)]
    for _, r in broad_sources.head(6).iterrows():
        _add_warning(
            "FOUNDATIONAL_UPSTREAM_REACH",
            "High",
            "supplier",
            r["company_id"],
            r["company_name"],
            "downstream_reachability_pct",
            f"{r['downstream_reachability_pct']:.2f}% ({r['downstream_reachable_count']} firms)",
            ">= 20.0% with in_degree == 0",
            (
                f"{r['company_name']} has only {r['out_degree']} direct customers yet structurally reaches "
                f"{r['downstream_reachable_count']} firms across {r['max_cascade_depth']} tiers—hidden from direct-degree rankings."
            ),
            "Component criticality, lead times, and whether downstream firms hold multi-month buffer stock.",
            (
                f"Structural Warning [High]: Foundational upstream supplier {r['company_name']} "
                f"(out-degree {r['out_degree']}) reaches {r['downstream_reachability_pct']:.1f}% of the recorded network."
            ),
        )

    # 3. Low Recorded Redundancy & Repeated Unbuffered Exposure (in_degree == 1, unbuffered >= 8)
    fragile_buyers = vuln_df[
        (vuln_df["is_single_recorded_supplier"]) & (vuln_df["unbuffered_exposure_count"] >= 8)
    ]
    for _, r in fragile_buyers.head(8).iterrows():
        _add_warning(
            "SINGLE_RECORDED_SUPPLIER_CONCENTRATION",
            "High" if r["structural_vulnerability_score"] >= 40.0 else "Moderate",
            "company",
            r["company_id"],
            r["company_name"],
            "unbuffered_exposure_count & supplier_concentration_index",
            f"unbuffered={r['unbuffered_exposure_count']}, concentration={r['supplier_concentration_index']:.2f}",
            "in_degree == 1 and unbuffered_exposure >= 8",
            (
                f"{r['company_name']} has 1 recorded direct supplier and lacks unaffected alternatives "
                f"across {r['unbuffered_exposure_count']} distinct upstream disruption scenarios."
            ),
            "Unrecorded secondary suppliers, multi-region sourcing, and switching feasibility.",
            (
                f"Structural Warning [High]: {r['company_name']} relies on 1 recorded supplier and has "
                f"no unaffected recorded alternative in {r['unbuffered_exposure_count']} simulated upstream disruptions."
            ),
        )

    # 4. Significant Overlapping Exposure in Recommended Multi-Disruption Scenarios
    for m_res in multi_results:
        ovlp_pct = m_res["overlap_percentage_of_exposed"]
        ovlp_cnt = m_res["overlapping_exposed_companies_count"]
        if ovlp_pct >= 30.0 or ovlp_cnt >= 15:
            sev = "Critical" if ovlp_pct >= 50.0 else "High"
            names = ", ".join(m_res["target_company_names"])
            _add_warning(
                "COMPOUND_OVERLAPPING_EXPOSURE",
                sev,
                "scenario",
                m_res["scenario_id"],
                names,
                "overlap_percentage_of_exposed",
                f"{ovlp_pct:.2f}% ({ovlp_cnt}/{m_res['total_unique_exposed']})",
                ">= 30.0% or >= 15 overlapping firms",
                (
                    f"Simultaneous disruption of {names} exposes {m_res['total_unique_exposed']} firms, "
                    f"with {ovlp_cnt} firms ({ovlp_pct:.1f}%) simultaneously hit through multiple disrupted sources."
                ),
                "Correlation of supplier disruption drivers, shared geographic/foundry risks, and surge capacity.",
                (
                    f"Structural Warning [{sev}]: Scenario '{m_res['scenario_id']}' creates {ovlp_cnt} "
                    f"overlapping exposures ({ovlp_pct:.1f}% of {m_res['total_unique_exposed']} exposed firms)."
                ),
            )

    # 5. Multi-Sourced Firms Whose Recorded Suppliers All Collapse Inside a Multi-Disruption Scenario
    for m_res in multi_results:
        df = m_res["exposed_df"]
        if df.empty:
            continue
        collapsed = df[(df["total_recorded_suppliers"] >= 2) & (~df["has_unaffected_recorded_supplier"])]
        for _, r in collapsed.head(5).iterrows():
            _add_warning(
                "CONCENTRATED_MULTI_SUPPLIER_COLLAPSE",
                "High",
                "company",
                f"{r['company_id']}@{m_res['scenario_id']}",
                f"{r['company_name']} ({m_res['scenario_id']})",
                "unaffected_suppliers_count",
                f"0 unaffected ({r['suppliers_in_affected_set_count']}/{r['total_recorded_suppliers']} affected)",
                "total_recorded_suppliers >= 2 and unaffected == 0",
                (
                    f"Although {r['company_name']} has {r['total_recorded_suppliers']} recorded suppliers "
                    f"({r['suppliers_in_affected_set_list']}), all fall inside the '{m_res['scenario_id']}' affected cascade set."
                ),
                "Contractual SLA protections, private backup vendors, and inventory runway.",
                (
                    f"Structural Warning [High]: {r['company_name']} loses all {r['total_recorded_suppliers']} "
                    f"recorded suppliers within the '{m_res['scenario_id']}' disruption cascade."
                ),
            )

    warn_df = pd.DataFrame(warnings)
    if not warn_df.empty:
        sev_order = {"Critical": 0, "High": 1, "Moderate": 2, "Low": 3}
        warn_df["_sev_rank"] = warn_df["severity"].map(lambda s: sev_order.get(s, 9))
        warn_df = warn_df.sort_values(by=["_sev_rank", "warning_type", "warning_id"]).drop(columns=["_sev_rank"]).reset_index(drop=True)
    return warn_df


def plot_supplier_criticality_ranking(crit_df: pd.DataFrame, output_dir: Path, top_n: int = 15) -> Path:
    """Horizontal stacked-contribution bar chart of the Top N suppliers by criticality score."""
    top_df = crit_df[crit_df["out_degree"] > 0].head(top_n).iloc[::-1].reset_index(drop=True)
    fig, ax = plt.subplots(figsize=(13.5, 7.5), dpi=300)
    fig.subplots_adjust(bottom=0.14, left=0.24)

    y_labels = [f"{r['company_name']} ({r['company_id']})" for _, r in top_df.iterrows()]
    y = list(range(len(top_df)))

    components = [
        ("contrib_downstream_reach", "Downstream Reach (0.30)", "#2563eb"),
        ("contrib_non_resilient_downstream", "Unbuffered Downstream (0.25)", "#dc2626"),
        ("contrib_reverse_pagerank", "Upstream Influence PR (0.20)", "#0d9488"),
        ("contrib_betweenness", "Betweenness Chokepoint (0.15)", "#d97706"),
        ("contrib_cascade_depth", "Cascade Depth (0.10)", "#7c3aed"),
    ]

    lefts = [0.0] * len(top_df)
    for col, label, color in components:
        vals = top_df[col].tolist()
        ax.barh(y, vals, left=lefts, height=0.65, label=label, color=color, edgecolor="#0f172a", linewidth=0.5, alpha=0.92)
        lefts = [l + v for l, v in zip(lefts, vals)]

    for i, r in top_df.iterrows():
        score = r["supplier_criticality_score"]
        ax.text(
            score + 1.0, i,
            f"{score:.1f} [{r['criticality_category']}] (reach={int(r['downstream_reachable_count'])})",
            va="center", ha="left", fontsize=8.2, fontweight="bold", color="#0f172a",
        )

    ax.axvline(60.0, color="#991b1b", linestyle="--", linewidth=1.0, alpha=0.7, label="Critical Threshold (60)")
    ax.axvline(40.0, color="#b45309", linestyle=":", linewidth=1.0, alpha=0.7, label="High Threshold (40)")

    ax.set_yticks(y)
    ax.set_yticklabels(y_labels, fontsize=9, fontweight="bold")
    ax.set_xlabel("Supplier Criticality Score (0–100 Structural Index)", fontsize=10, fontweight="bold")
    ax.set_xlim(0, 122)
    ax.set_title(f"Top {len(top_df)} Suppliers by Explainable Structural Criticality Score", fontsize=12.5, fontweight="bold", pad=12)
    ax.legend(loc="lower right", fontsize=8, frameon=True)
    ax.grid(axis="x", linestyle="--", alpha=0.4)

    fig.text(0.5, 0.03, FOOTNOTE_TEXT, ha="center", fontsize=8.2, color="#475569", style="italic")

    out_path = output_dir / "supplier_criticality_ranking.png"
    plt.savefig(out_path, bbox_inches="tight")
    plt.close(fig)
    return out_path


def plot_supplier_vulnerability_heatmap(vuln_df: pd.DataFrame, output_dir: Path, top_n: int = 20) -> Path:
    """Heatmap showing component contributions and total vulnerability across Top N vulnerable firms."""
    top_df = vuln_df.head(top_n).copy().reset_index(drop=True)
    cols = [
        "contrib_unbuffered_exposure",
        "contrib_supplier_concentration",
        "contrib_upstream_exposure",
        "contrib_criticality_spillover",
        "structural_vulnerability_score",
    ]
    col_labels = [
        "Unbuffered\nExposure\n(max 35)",
        "Supplier\nConcentration\n(max 25)",
        "Upstream\nExposure\n(max 20)",
        "Criticality\nSpillover\n(max 20)",
        "Total\nVulnerability\n(0–100)",
    ]
    row_labels = [
        f"#{int(r['vulnerability_rank'])} {r['company_name']} ({r['company_id']}) [{r['vulnerability_category']}]"
        for _, r in top_df.iterrows()
    ]

    matrix = top_df[cols].to_numpy(dtype=float)
    # Normalize each column visually to [0, 1] by its theoretical max so component intensities compare fairly
    max_caps = [35.0, 25.0, 20.0, 20.0, 100.0]
    norm_matrix = matrix / max_caps

    fig, ax = plt.subplots(figsize=(11.5, 8.2), dpi=300)
    fig.subplots_adjust(left=0.34, bottom=0.14, top=0.90)

    im = ax.imshow(norm_matrix, aspect="auto", cmap="YlOrRd", vmin=0.0, vmax=1.0)

    ax.set_xticks(range(len(col_labels)))
    ax.set_xticklabels(col_labels, fontsize=9, fontweight="bold")
    ax.set_yticks(range(len(row_labels)))
    ax.set_yticklabels(row_labels, fontsize=8.5, fontweight="bold")

    for i in range(matrix.shape[0]):
        for j in range(matrix.shape[1]):
            val = matrix[i, j]
            intensity = norm_matrix[i, j]
            txt_color = "#ffffff" if intensity > 0.62 else "#0f172a"
            ax.text(j, i, f"{val:.1f}", ha="center", va="center", fontsize=8, fontweight="bold", color=txt_color)

    cbar = fig.colorbar(im, ax=ax, fraction=0.03, pad=0.03)
    cbar.set_label("Fraction of Component Maximum", fontsize=9, fontweight="bold")

    ax.set_title(f"Top {len(top_df)} Structurally Vulnerable Companies — Metric Contribution Heatmap", fontsize=12, fontweight="bold", pad=12)
    fig.text(0.5, 0.03, FOOTNOTE_TEXT, ha="center", fontsize=8.2, color="#475569", style="italic")

    out_path = output_dir / "supplier_vulnerability_heatmap.png"
    plt.savefig(out_path, bbox_inches="tight")
    plt.close(fig)
    return out_path


def plot_scenario_risk_comparison(comp_df: pd.DataFrame, output_dir: Path) -> Path:
    """Dual-panel chart comparing recommended multi-disruption scenarios vs. individual sums & resilience."""
    multi_df = comp_df[comp_df["scenario_type"] == "multi"].copy().reset_index(drop=True)
    if multi_df.empty:
        multi_df = comp_df.copy().reset_index(drop=True)

    fig, (ax_exp, ax_res) = plt.subplots(1, 2, figsize=(16.5, 6.8), dpi=300)
    fig.subplots_adjust(wspace=0.26, bottom=0.24)

    def _wrap_id(sid: str, n: int) -> str:
        parts = sid.split("_")
        if len(parts) <= 2:
            return " + ".join(parts) + f"\n({n} targets)"
        mid = (len(parts) + 1) // 2
        return " + ".join(parts[:mid]) + " +\n" + " + ".join(parts[mid:]) + f"\n({n} targets)"

    labels = [_wrap_id(r["scenario_id"], int(r["num_targets"])) for _, r in multi_df.iterrows()]
    x = list(range(len(multi_df)))
    w = 0.36

    sum_ind = multi_df["sum_of_individual_exposures"].tolist()
    uniq_exp = multi_df["unique_exposed_companies"].tolist()
    ovlp = multi_df["overlapping_exposed_companies"].tolist()

    ax_exp.bar([i - w / 2 for i in x], sum_ind, w, label="Sum of Individual Scenarios", color="#94a3b8", edgecolor="#334155")
    ax_exp.bar([i + w / 2 for i in x], uniq_exp, w, label="Combined Unique Exposed (Union)", color="#2563eb", edgecolor="#1e3a8a")

    max_y = max(sum_ind + uniq_exp + [1])
    for i in x:
        ax_exp.text(i - w / 2, sum_ind[i] + max_y * 0.015, f"{sum_ind[i]}", ha="center", va="bottom", fontsize=7.8, fontweight="bold", color="#334155")
        ax_exp.text(i + w / 2 + 0.03, uniq_exp[i] + max_y * 0.015, f"{uniq_exp[i]}\n({ovlp[i]} ovlp)", ha="center", va="bottom", fontsize=7.4, fontweight="bold", color="#1e3a8a")

    ax_exp.set_xticks(x)
    ax_exp.set_xticklabels(labels, fontsize=7.8, fontweight="bold")
    ax_exp.set_ylabel("Number of Exposed Companies", fontsize=10, fontweight="bold")
    ax_exp.set_ylim(0, max_y * 1.26)
    ax_exp.set_title("Recommended Scenarios: Individual Sum vs. Union Exposure", fontsize=11.5, fontweight="bold", pad=10)
    ax_exp.legend(loc="upper left", fontsize=8.2, frameon=True)
    ax_exp.grid(axis="y", linestyle="--", alpha=0.45)

    no_unaff = multi_df["companies_without_unaffected_suppliers"].tolist()
    with_unaff = multi_df["companies_with_unaffected_suppliers"].tolist()
    res_pct = multi_df["structural_resilience_pct"].tolist()
    net_pct = multi_df["network_exposure_pct"].tolist()

    ax_res.bar(x, no_unaff, width=0.50, label="No Unaffected Recorded Supplier", color="#ef4444", edgecolor="#7f1d1d")
    ax_res.bar(x, with_unaff, width=0.50, bottom=no_unaff, label="Has Unaffected Recorded Supplier", color="#0ea5e9", edgecolor="#0369a1")

    max_u = max(uniq_exp + [1])
    for i in x:
        ax_res.text(
            i, uniq_exp[i] + max_u * 0.02,
            f"{net_pct[i]:.1f}% net\n({res_pct[i]:.1f}% unaff)",
            ha="center", va="bottom", fontsize=7.6, fontweight="bold", color="#0f172a",
        )

    ax_res.set_xticks(x)
    ax_res.set_xticklabels(labels, fontsize=7.8, fontweight="bold")
    ax_res.set_ylabel("Unique Exposed Companies", fontsize=10, fontweight="bold")
    ax_res.set_ylim(0, max_u * 1.32)
    ax_res.set_title("Network Exposure (%) & Structural Resilience (%)", fontsize=11.5, fontweight="bold", pad=10)
    ax_res.legend(loc="upper left", fontsize=8.2, frameon=True)
    ax_res.grid(axis="y", linestyle="--", alpha=0.45)

    fig.text(0.5, 0.03, FOOTNOTE_TEXT, ha="center", fontsize=8.2, color="#475569", style="italic")

    out_path = output_dir / "scenario_risk_comparison.png"
    plt.savefig(out_path, bbox_inches="tight")
    plt.close(fig)
    return out_path


def run_risk_intelligence(
    master_graph: Optional[nx.DiGraph] = None,
    output_dir: Optional[Path] = None,
    expected_nodes: Optional[int] = 250,
    expected_edges: Optional[int] = 445,
) -> Dict[str, Any]:
    """
    Execute all 5 Phase 5 Risk Intelligence modules and write the 10 deliverables
    into `results/risk_intelligence/`.
    """
    G = master_graph if master_graph is not None else build_network()
    out_dir = output_dir if output_dir is not None else get_risk_intelligence_dir()
    out_dir.mkdir(parents=True, exist_ok=True)

    baseline_nodes = G.number_of_nodes()
    baseline_edges = G.number_of_edges()
    if expected_nodes is not None:
        assert baseline_nodes == expected_nodes, f"Expected {expected_nodes} nodes, got {baseline_nodes}"
    if expected_edges is not None:
        assert baseline_edges == expected_edges, f"Expected {expected_edges} edges, got {baseline_edges}"

    simulator = DisruptionSimulator(master_graph=G)

    crit_df, supplier_stats, upstream_exp, unbuf_exp = compute_supplier_criticality(G, simulator=simulator)
    vuln_df = compute_supplier_vulnerability(G, crit_df, upstream_exp, unbuf_exp)
    rec_df, multi_results = recommend_disruption_scenarios(G, crit_df, supplier_stats, simulator=simulator)
    comp_df = compare_scenario_risks(G, multi_results, crit_df, vuln_df, simulator=simulator)
    warn_df = generate_early_warnings(G, crit_df, vuln_df, multi_results)

    # Verify original master graph remains completely unmodified
    assert G.number_of_nodes() == baseline_nodes, "Master graph node count altered!"
    assert G.number_of_edges() == baseline_edges, "Master graph edge count altered!"

    # Write CSV outputs
    crit_csv = out_dir / "supplier_criticality_ranking.csv"
    vuln_csv = out_dir / "supplier_vulnerability_ranking.csv"
    rec_csv = out_dir / "recommended_disruption_scenarios.csv"
    comp_csv = out_dir / "scenario_risk_comparison.csv"
    warn_csv = out_dir / "structural_early_warnings.csv"

    crit_df.to_csv(crit_csv, index=False)
    vuln_df.to_csv(vuln_csv, index=False)
    rec_df.to_csv(rec_csv, index=False)
    comp_df.to_csv(comp_csv, index=False)
    warn_df.to_csv(warn_csv, index=False)

    # Write JSON deliverables
    crit_json_path = out_dir / "criticality_metrics.json"
    crit_json_payload = {
        "metadata": {
            "phase": "Phase 5 - Module 1 & 2: Criticality & Vulnerability Methodology",
            "master_graph_nodes": G.number_of_nodes(),
            "master_graph_edges": G.number_of_edges(),
            "graph_direction": "supplier_id -> customer_id",
            "criticality_weights": CRITICALITY_WEIGHTS,
            "vulnerability_weights": VULNERABILITY_WEIGHTS,
            "risk_category_thresholds": {label: f">= {thr}" for thr, label in RISK_CATEGORY_THRESHOLDS},
            "limitations": RISK_INTELLIGENCE_LIMITATIONS,
        },
        "top_20_critical_suppliers": crit_df.head(20).to_dict(orient="records"),
        "top_20_vulnerable_companies": vuln_df.head(20).to_dict(orient="records"),
    }
    with open(crit_json_path, "w", encoding="utf-8") as f:
        json.dump(crit_json_payload, f, indent=4)

    summary_json_path = out_dir / "risk_intelligence_summary.json"
    summary_json_payload = {
        "metadata": {
            "phase": "Phase 5 - Intelligent Supply Chain Risk & Scenario Analysis",
            "master_graph_nodes": G.number_of_nodes(),
            "master_graph_edges": G.number_of_edges(),
            "active_suppliers_count": int((crit_df["out_degree"] > 0).sum()),
            "pure_sinks_count": int((crit_df["out_degree"] == 0).sum()),
            "recommended_scenarios_count": len(rec_df),
            "early_warnings_count": len(warn_df),
            "limitations": RISK_INTELLIGENCE_LIMITATIONS,
        },
        "top_10_critical_suppliers": crit_df.head(10).to_dict(orient="records"),
        "top_10_vulnerable_companies": vuln_df.head(10).to_dict(orient="records"),
        "recommended_scenarios": rec_df.to_dict(orient="records"),
        "scenario_risk_comparison": comp_df.to_dict(orient="records"),
        "structural_early_warnings": warn_df.to_dict(orient="records"),
    }
    with open(summary_json_path, "w", encoding="utf-8") as f:
        json.dump(summary_json_payload, f, indent=4)

    # Generate PNG charts
    crit_png = plot_supplier_criticality_ranking(crit_df, out_dir)
    vuln_png = plot_supplier_vulnerability_heatmap(vuln_df, out_dir)
    comp_png = plot_scenario_risk_comparison(comp_df, out_dir)

    return {
        "output_dir": str(out_dir),
        "criticality_df": crit_df,
        "vulnerability_df": vuln_df,
        "recommended_df": rec_df,
        "comparison_df": comp_df,
        "warnings_df": warn_df,
        "generated_files": [
            str(crit_csv),
            str(vuln_csv),
            str(crit_json_path),
            str(rec_csv),
            str(comp_csv),
            str(warn_csv),
            str(summary_json_path),
            str(crit_png),
            str(vuln_png),
            str(comp_png),
        ],
    }


def print_risk_intelligence_summary(res: Dict[str, Any]) -> None:
    """Print concise executive summary of Phase 5 Risk Intelligence outputs."""
    divider = "=" * 96
    print("\n" + divider)
    print("  PHASE 5: INTELLIGENT SUPPLY CHAIN RISK & SCENARIO ANALYSIS")
    print(divider)
    print("\n[TOP 10 CRITICAL SUPPLIERS]")
    print(
        res["criticality_df"][
            [
                "criticality_rank",
                "company_id",
                "company_name",
                "out_degree",
                "downstream_reachable_count",
                "non_resilient_downstream_count",
                "supplier_criticality_score",
                "criticality_category",
            ]
        ].head(10).to_string(index=False)
    )
    print("\n[TOP 10 STRUCTURALLY VULNERABLE COMPANIES]")
    print(
        res["vulnerability_df"][
            [
                "vulnerability_rank",
                "company_id",
                "company_name",
                "in_degree",
                "unbuffered_exposure_count",
                "supplier_criticality_score",
                "structural_vulnerability_score",
                "vulnerability_category",
            ]
        ].head(10).to_string(index=False)
    )
    print("\n[RECOMMENDED MULTI-DISRUPTION SCENARIOS]")
    print(
        res["recommended_df"][
            [
                "recommendation_rank",
                "scenario_id",
                "selection_strategy",
                "total_unique_exposed",
                "overlapping_exposed_count",
                "structural_resilience_pct",
            ]
        ].to_string(index=False)
    )
    print(f"\nGenerated {len(res['warnings_df'])} structural early warnings.")
    print(f"All Phase 5 deliverables saved to: {res['output_dir']}\n" + divider + "\n")


if __name__ == "__main__":
    result = run_risk_intelligence()
    print_risk_intelligence_summary(result)
