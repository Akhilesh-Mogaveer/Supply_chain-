"""
Supply Chain Cascade Simulator - Phase 4: Multiple Simultaneous Supplier Disruption
=================================================================================
Evaluates simultaneous multi-supplier disruptions on the SCCS directed network,
avoiding double-counting via union reachability, quantifying source overlap, and
evaluating structural supplier redundancy against the full affected set.

Scientific Principles & Guardrails:
- Master Graph Immutability: Reuses `build_network()` read-only (250 nodes, 445 edges).
- Union-Based Combined Exposure: Never sums individual scenario totals to represent
  combined exposure; separates unique-source vs. overlapping multi-source exposure.
- Structural vs. Operational Resilience: Recorded unaffected suppliers indicate
  structural redundancy only and do not guarantee capacity or operational continuity.
"""

from __future__ import annotations

import json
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


DEFAULT_SINGLE_BENCHMARKS: List[str] = ["Amazon", "Microsoft", "Nvidia", "Intel"]

DEFAULT_MULTI_SCENARIOS: List[Tuple[str, List[str]]] = [
    ("amzn_msft", ["Amazon", "Microsoft"]),
    ("nvda_intc", ["Nvidia", "Intel"]),
    ("amzn_nvda", ["Amazon", "Nvidia"]),
    ("msft_intc", ["Microsoft", "Intel"]),
    ("amzn_msft_nvda", ["Amazon", "Microsoft", "Nvidia"]),
    ("amzn_msft_nvda_intc", ["Amazon", "Microsoft", "Nvidia", "Intel"]),
]

COMPANY_EXPOSURE_COLUMNS: List[str] = [
    "scenario_id",
    "company_id",
    "company_name",
    "sector",
    "country",
    "min_cascade_depth",
    "exposure_type",
    "is_direct_customer",
    "disrupting_sources_count",
    "is_overlapping_exposure",
    "disrupting_sources_ids",
    "disrupting_sources_list",
    "closest_disrupted_supplier",
    "per_source_depths",
    "shortest_propagation_path",
    "total_recorded_suppliers",
    "suppliers_in_affected_set_count",
    "unaffected_suppliers_count",
    "has_unaffected_recorded_supplier",
    "resilience_classification",
    "suppliers_in_affected_set_list",
    "unaffected_suppliers_list",
]

FOOTNOTE_TEXT = (
    "Scientific Note: Combined exposure uses union reachability excluding disrupted targets. "
    "Structural resilience reflects recorded external suppliers only; capacity and continuity are unrecorded."
)


def get_multi_disruption_results_dir(base_dir: Optional[Path] = None) -> Path:
    """Return and create the `results/multi_disruption` output directory."""
    return _get_project_results_dir("multi_disruption", base_dir=base_dir)


def _single_to_summary_row(sim_res: Dict[str, Any], nodes_after: int, edges_after: int) -> Dict[str, Any]:
    """Convert a single-supplier result into the unified comparison summary schema."""
    tid = sim_res["target_company_id"]
    tname = sim_res["target_company_name"]
    total = sim_res["total_downstream_reachable"]
    return {
        "scenario_id": tid,
        "scenario_type": "single",
        "disrupted_suppliers_ids": tid,
        "disrupted_suppliers_names": tname,
        "num_disrupted_suppliers": 1,
        "total_unique_exposed": total,
        "total_direct_customers": sim_res["total_direct_customers"],
        "total_indirect_companies": sim_res["total_indirect_companies"],
        "maximum_cascade_depth": sim_res["maximum_cascade_depth"],
        "pct_network_exposed": sim_res["percentage_of_network_exposed"],
        "sum_of_individual_exposures": total,
        "double_counting_avoided": 0,
        "overlapping_exposed_companies_count": 0,
        "unique_source_exposed_companies_count": total,
        "overlap_percentage_of_exposed": 0.0,
        "disrupted_targets_also_downstream_count": 0,
        "companies_with_unaffected_suppliers": sim_res["companies_with_unaffected_suppliers"],
        "companies_without_unaffected_suppliers": sim_res["companies_without_unaffected_suppliers"],
        "structural_resilience_percentage": sim_res["structural_resilience_percentage"],
        "master_graph_nodes_after": nodes_after,
        "master_graph_edges_after": edges_after,
    }


def _multi_to_summary_row(multi_res: Dict[str, Any], nodes_after: int, edges_after: int) -> Dict[str, Any]:
    """Convert a multi-supplier result into the unified comparison summary schema."""
    return {
        "scenario_id": multi_res["scenario_id"],
        "scenario_type": "multi",
        "disrupted_suppliers_ids": "; ".join(multi_res["target_company_ids"]),
        "disrupted_suppliers_names": "; ".join(multi_res["target_company_names"]),
        "num_disrupted_suppliers": multi_res["num_disrupted_suppliers"],
        "total_unique_exposed": multi_res["total_unique_exposed"],
        "total_direct_customers": multi_res["total_direct_customers"],
        "total_indirect_companies": multi_res["total_indirect_companies"],
        "maximum_cascade_depth": multi_res["maximum_cascade_depth"],
        "pct_network_exposed": multi_res["percentage_of_network_exposed"],
        "sum_of_individual_exposures": multi_res["sum_of_individual_exposures"],
        "double_counting_avoided": multi_res["double_counting_avoided"],
        "overlapping_exposed_companies_count": multi_res["overlapping_exposed_companies_count"],
        "unique_source_exposed_companies_count": multi_res["unique_source_exposed_companies_count"],
        "overlap_percentage_of_exposed": multi_res["overlap_percentage_of_exposed"],
        "disrupted_targets_also_downstream_count": multi_res["disrupted_targets_also_downstream_count"],
        "companies_with_unaffected_suppliers": multi_res["companies_with_unaffected_suppliers"],
        "companies_without_unaffected_suppliers": multi_res["companies_without_unaffected_suppliers"],
        "structural_resilience_percentage": multi_res["structural_resilience_percentage"],
        "master_graph_nodes_after": nodes_after,
        "master_graph_edges_after": edges_after,
    }


def _multi_to_overlap_row(multi_res: Dict[str, Any]) -> Dict[str, Any]:
    """Extract unique vs. overlapping exposure statistics for one multi-supplier scenario."""
    df: pd.DataFrame = multi_res["exposed_df"]
    mult_dist = multi_res["overlap_multiplicity_distribution"]
    if not df.empty:
        overlap_df = df[df["is_overlapping_exposure"]]
        overlap_names = "; ".join(
            f"{r['company_name']} ({r['disrupting_sources_count']})"
            for _, r in overlap_df.sort_values(
                by=["disrupting_sources_count", "min_cascade_depth", "company_name"],
                ascending=[False, True, True],
            ).iterrows()
        )
    else:
        overlap_names = ""

    return {
        "scenario_id": multi_res["scenario_id"],
        "disrupted_suppliers_names": "; ".join(multi_res["target_company_names"]),
        "total_unique_exposed": multi_res["total_unique_exposed"],
        "unique_source_exposed_count": multi_res["unique_source_exposed_companies_count"],
        "overlapping_exposed_count": multi_res["overlapping_exposed_companies_count"],
        "overlap_percentage_of_exposed": multi_res["overlap_percentage_of_exposed"],
        "sum_of_individual_exposures": multi_res["sum_of_individual_exposures"],
        "double_counting_avoided": multi_res["double_counting_avoided"],
        "disrupted_targets_also_downstream": "; ".join(multi_res["disrupted_targets_also_downstream"]) or "None",
        "exposed_by_1_source": mult_dist.get(1, 0),
        "exposed_by_2_sources": mult_dist.get(2, 0),
        "exposed_by_3_sources": mult_dist.get(3, 0),
        "exposed_by_4_sources": mult_dist.get(4, 0),
        "overlapping_companies_detail": overlap_names if overlap_names else "None",
    }


def _format_scenario_xticks(ids_str: str, count: int) -> str:
    """Wrap multi-target scenario IDs cleanly across two lines for legible x-ticks."""
    parts = [p.strip() for p in ids_str.split(";")]
    if len(parts) <= 2:
        top = " + ".join(parts)
    else:
        mid = (len(parts) + 1) // 2
        top = " + ".join(parts[:mid]) + " +\n" + " + ".join(parts[mid:])
    return f"{top}\n({count} targets)"


def plot_multi_disruption_comparison(multi_summary_df: pd.DataFrame, output_dir: Path) -> Path:
    """
    Generate dual-panel comparison chart for simultaneous multi-supplier disruptions:
    - Left Panel: Sum of Individual Exposures vs. Combined Unique Exposed (Union).
    - Right Panel: Structural Resilience of Combined Exposed Companies.
    """
    fig, (ax_exp, ax_res) = plt.subplots(1, 2, figsize=(16.5, 6.8), dpi=300)
    fig.subplots_adjust(wspace=0.25, bottom=0.22)

    labels = [
        _format_scenario_xticks(r["disrupted_suppliers_ids"], int(r["num_disrupted_suppliers"]))
        for _, r in multi_summary_df.iterrows()
    ]
    x = list(range(len(labels)))
    width = 0.36

    sum_indiv = multi_summary_df["sum_of_individual_exposures"].tolist()
    combined = multi_summary_df["total_unique_exposed"].tolist()
    avoided = multi_summary_df["double_counting_avoided"].tolist()
    overlaps = multi_summary_df["overlapping_exposed_companies_count"].tolist()

    ax_exp.bar(
        [i - width / 2 for i in x], sum_indiv, width,
        label="Sum of Individual Exposures (Uncorrected)",
        color="#94a3b8", edgecolor="#334155", alpha=0.9,
    )
    ax_exp.bar(
        [i + width / 2 for i in x], combined, width,
        label="Combined Unique Exposed (Union)",
        color="#2563eb", edgecolor="#1e3a8a", alpha=0.92,
    )

    max_y = max(sum_indiv + combined + [1])
    for i in x:
        ax_exp.text(
            i - width / 2, sum_indiv[i] + max_y * 0.018,
            f"{sum_indiv[i]}", ha="center", va="bottom", fontsize=8, fontweight="bold", color="#334155",
        )
        ax_exp.text(
            i + width / 2 + 0.04, combined[i] + max_y * 0.018,
            f"{combined[i]}\n(-{avoided[i]} dup\n{overlaps[i]} ovlp)",
            ha="center", va="bottom", fontsize=7.2, fontweight="bold", color="#1e3a8a",
        )

    ax_exp.set_xticks(x)
    ax_exp.set_xticklabels(labels, fontsize=8, fontweight="bold")
    ax_exp.set_ylabel("Number of Exposed Companies", fontsize=10, fontweight="bold")
    ax_exp.set_ylim(0, max_y * 1.28)
    ax_exp.set_title("Individual Sum vs. Combined Union Exposure", fontsize=11.5, fontweight="bold", pad=10)
    ax_exp.legend(loc="upper left", fontsize=8.2, frameon=True)
    ax_exp.grid(axis="y", linestyle="--", alpha=0.45)

    # Right Panel: Structural Resilience of Combined Exposed Sets
    with_unaff = multi_summary_df["companies_with_unaffected_suppliers"].tolist()
    without_unaff = multi_summary_df["companies_without_unaffected_suppliers"].tolist()
    res_pcts = multi_summary_df["structural_resilience_percentage"].tolist()

    ax_res.bar(
        x, without_unaff, width=0.50,
        label="No Unaffected Recorded Supplier",
        color="#ef4444", edgecolor="#7f1d1d", alpha=0.9,
    )
    ax_res.bar(
        x, with_unaff, width=0.50, bottom=without_unaff,
        label="Has Unaffected Recorded Supplier",
        color="#0ea5e9", edgecolor="#0369a1", alpha=0.9,
    )

    max_comb = max(combined + [1])
    for i in x:
        ax_res.text(
            i, combined[i] + max_comb * 0.025,
            f"{combined[i]}\n({res_pcts[i]:.1f}%)",
            ha="center", va="bottom", fontsize=8, fontweight="bold", color="#0f172a",
        )

    ax_res.set_xticks(x)
    ax_res.set_xticklabels(labels, fontsize=8, fontweight="bold")
    ax_res.set_ylabel("Combined Unique Exposed Companies", fontsize=10, fontweight="bold")
    ax_res.set_ylim(0, max_comb * 1.32)
    ax_res.set_title("Combined Structural Resilience Breakdown", fontsize=11.5, fontweight="bold", pad=10)
    ax_res.legend(loc="upper left", fontsize=8.2, frameon=True)
    ax_res.grid(axis="y", linestyle="--", alpha=0.45)

    fig.text(0.5, 0.03, FOOTNOTE_TEXT, ha="center", fontsize=8.5, color="#475569", style="italic")

    out_path = output_dir / "multi_disruption_comparison.png"
    plt.savefig(out_path, bbox_inches="tight")
    plt.close(fig)
    return out_path


def plot_multi_disruption_cascade(multi_results: List[Dict[str, Any]], output_dir: Path) -> Path:
    """
    Generate dual-panel cascade depth & overlap multiplicity chart across scenarios:
    - Left Panel: Exposure by Minimum Cascade Depth Tier (Tier 1..4).
    - Right Panel: Exposure by Number of Disrupting Sources (1..4 sources).
    """
    fig, (ax_tier, ax_mult) = plt.subplots(1, 2, figsize=(16.5, 6.8), dpi=300)
    fig.subplots_adjust(wspace=0.25, bottom=0.22)

    labels = [
        _format_scenario_xticks("; ".join(r["target_company_ids"]), len(r["target_company_ids"]))
        for r in multi_results
    ]
    x = list(range(len(multi_results)))

    all_tiers = sorted({t for r in multi_results for t in r["tier_distribution"].keys()}) or [1]
    tier_colors = {1: "#dc2626", 2: "#f97316", 3: "#eab308", 4: "#84cc16"}
    bottoms = [0] * len(multi_results)

    for tier in all_tiers:
        vals = [r["tier_distribution"].get(tier, 0) for r in multi_results]
        ax_tier.bar(
            x, vals, width=0.50, bottom=bottoms,
            label=f"Tier {tier}" + (" (Direct)" if tier == 1 else " (Indirect)"),
            color=tier_colors.get(tier, "#64748b"),
            edgecolor="#1e293b", linewidth=0.7, alpha=0.9,
        )
        bottoms = [b + v for b, v in zip(bottoms, vals)]

    max_b = max(bottoms + [1])
    for i, r in enumerate(multi_results):
        ax_tier.text(
            i, bottoms[i] + max_b * 0.02,
            f"Dir: {r['total_direct_customers']}\nInd: {r['total_indirect_companies']}",
            ha="center", va="bottom", fontsize=7.8, fontweight="bold", color="#0f172a",
        )

    ax_tier.set_xticks(x)
    ax_tier.set_xticklabels(labels, fontsize=8, fontweight="bold")
    ax_tier.set_ylabel("Number of Unique Exposed Companies", fontsize=10, fontweight="bold")
    ax_tier.set_ylim(0, max_b * 1.40)
    ax_tier.set_title("Minimum Cascade Depth Distribution", fontsize=11.5, fontweight="bold", pad=10)
    ax_tier.legend(loc="upper left", ncol=2, fontsize=8, frameon=True)
    ax_tier.grid(axis="y", linestyle="--", alpha=0.45)

    # Right Panel: Overlap Multiplicity (1 vs 2 vs 3 vs 4 disrupting sources)
    all_mults = sorted({m for r in multi_results for m in r["overlap_multiplicity_distribution"].keys()}) or [1]
    mult_colors = {1: "#38bdf8", 2: "#6366f1", 3: "#9333ea", 4: "#be123c"}
    bottoms_m = [0] * len(multi_results)

    for mult in all_mults:
        vals = [r["overlap_multiplicity_distribution"].get(mult, 0) for r in multi_results]
        ax_mult.bar(
            x, vals, width=0.50, bottom=bottoms_m,
            label=f"{mult} Source" + ("" if mult == 1 else "s"),
            color=mult_colors.get(mult, "#475569"),
            edgecolor="#0f172a", linewidth=0.7, alpha=0.9,
        )
        bottoms_m = [b + v for b, v in zip(bottoms_m, vals)]

    for i, r in enumerate(multi_results):
        ax_mult.text(
            i, bottoms_m[i] + max_b * 0.02,
            f"Ovlp: {r['overlapping_exposed_companies_count']}\n({r['overlap_percentage_of_exposed']:.1f}%)",
            ha="center", va="bottom", fontsize=7.8, fontweight="bold", color="#0f172a",
        )

    ax_mult.set_xticks(x)
    ax_mult.set_xticklabels(labels, fontsize=8, fontweight="bold")
    ax_mult.set_ylabel("Number of Unique Exposed Companies", fontsize=10, fontweight="bold")
    ax_mult.set_ylim(0, max_b * 1.40)
    ax_mult.set_title("Multi-Source Overlap Attribution", fontsize=11.5, fontweight="bold", pad=10)
    ax_mult.legend(loc="upper left", ncol=2, fontsize=8, frameon=True)
    ax_mult.grid(axis="y", linestyle="--", alpha=0.45)

    fig.text(0.5, 0.03, FOOTNOTE_TEXT, ha="center", fontsize=8.5, color="#475569", style="italic")

    out_path = output_dir / "multi_disruption_cascade.png"
    plt.savefig(out_path, bbox_inches="tight")
    plt.close(fig)
    return out_path


def run_multi_disruption_analysis(
    single_benchmarks: Optional[Sequence[str]] = None,
    multi_scenarios: Optional[Sequence[Tuple[str, Sequence[str]]]] = None,
    master_graph: Optional[nx.DiGraph] = None,
    output_dir: Optional[Path] = None,
    expected_nodes: Optional[int] = 250,
    expected_edges: Optional[int] = 445,
) -> Dict[str, Any]:
    """
    Execute Phase 4 multiple simultaneous supplier disruption experiments and
    write all CSV, JSON, and PNG deliverables to `results/multi_disruption/`.
    """
    singles = list(single_benchmarks) if single_benchmarks is not None else list(DEFAULT_SINGLE_BENCHMARKS)
    multis = list(multi_scenarios) if multi_scenarios is not None else list(DEFAULT_MULTI_SCENARIOS)

    G = master_graph if master_graph is not None else build_network()
    out_dir = output_dir if output_dir is not None else get_multi_disruption_results_dir()
    out_dir.mkdir(parents=True, exist_ok=True)

    baseline_nodes = G.number_of_nodes()
    baseline_edges = G.number_of_edges()
    if expected_nodes is not None:
        assert baseline_nodes == expected_nodes, f"Expected {expected_nodes} nodes, got {baseline_nodes}"
    if expected_edges is not None:
        assert baseline_edges == expected_edges, f"Expected {expected_edges} edges, got {baseline_edges}"

    simulator = DisruptionSimulator(master_graph=G)

    summary_rows: List[Dict[str, Any]] = []
    single_payload: Dict[str, Any] = {}

    for query in singles:
        sim_res = simulator.run_simulation(query)
        nodes_after = G.number_of_nodes()
        edges_after = G.number_of_edges()
        assert nodes_after == baseline_nodes, f"Master graph nodes altered after single {query}"
        assert edges_after == baseline_edges, f"Master graph edges altered after single {query}"

        summary_rows.append(_single_to_summary_row(sim_res, nodes_after, edges_after))
        tid = sim_res["target_company_id"]
        single_payload[tid] = {k: v for k, v in sim_res.items() if k != "exposed_df"}

    multi_results: List[Dict[str, Any]] = []
    multi_summary_rows: List[Dict[str, Any]] = []
    overlap_rows: List[Dict[str, Any]] = []
    exposure_frames: List[pd.DataFrame] = []
    multi_payload: Dict[str, Any] = {}

    for scen_id, target_list in multis:
        multi_res = simulator.run_multi_simulation(target_list, scenario_id=scen_id)
        nodes_after = G.number_of_nodes()
        edges_after = G.number_of_edges()
        assert nodes_after == baseline_nodes, f"Master graph nodes altered after multi {scen_id}"
        assert edges_after == baseline_edges, f"Master graph edges altered after multi {scen_id}"

        multi_results.append(multi_res)
        row = _multi_to_summary_row(multi_res, nodes_after, edges_after)
        summary_rows.append(row)
        multi_summary_rows.append(row)
        overlap_rows.append(_multi_to_overlap_row(multi_res))

        df = multi_res["exposed_df"]
        if not df.empty:
            exposure_frames.append(df[COMPANY_EXPOSURE_COLUMNS].copy())

        clean_multi = {k: v for k, v in multi_res.items() if k != "exposed_df"}
        clean_multi["graph_invariance_verified"] = {
            "master_graph_nodes_after": nodes_after,
            "master_graph_edges_after": edges_after,
        }
        clean_multi["exposed_companies"] = (
            df[COMPANY_EXPOSURE_COLUMNS].to_dict(orient="records") if not df.empty else []
        )
        multi_payload[multi_res["scenario_id"]] = clean_multi

    summary_df = pd.DataFrame(summary_rows)
    multi_only_df = pd.DataFrame(multi_summary_rows)
    overlap_df = pd.DataFrame(overlap_rows)
    exposure_df = (
        pd.concat(exposure_frames, ignore_index=True)
        if exposure_frames else pd.DataFrame(columns=COMPANY_EXPOSURE_COLUMNS)
    )

    summary_csv_path = out_dir / "multi_disruption_summary.csv"
    exposure_csv_path = out_dir / "multi_disruption_company_exposure.csv"
    overlap_csv_path = out_dir / "multi_disruption_overlap_analysis.csv"
    json_path = out_dir / "multi_disruption_scenarios.json"

    summary_df.to_csv(summary_csv_path, index=False)
    exposure_df.to_csv(exposure_csv_path, index=False)
    overlap_df.to_csv(overlap_csv_path, index=False)

    comparison_png = plot_multi_disruption_comparison(multi_only_df, out_dir)
    cascade_png = plot_multi_disruption_cascade(multi_results, out_dir)

    scenarios_json = {
        "metadata": {
            "phase": "Phase 4 - Multiple Simultaneous Supplier Disruption Simulation",
            "master_graph_nodes": G.number_of_nodes(),
            "master_graph_edges": G.number_of_edges(),
            "single_benchmarks": list(single_payload.keys()),
            "multi_scenarios": [r["scenario_id"] for r in multi_results],
            "assumptions_and_limitations": SIMULATION_ASSUMPTIONS,
        },
        "summary_table": summary_rows,
        "overlap_summary": overlap_rows,
        "individual_scenarios": single_payload,
        "multi_scenarios": multi_payload,
    }
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(scenarios_json, f, indent=4)

    return {
        "output_dir": str(out_dir),
        "summary_df": summary_df,
        "overlap_df": overlap_df,
        "exposure_df": exposure_df,
        "scenarios_json": scenarios_json,
        "generated_files": [
            str(summary_csv_path),
            str(exposure_csv_path),
            str(overlap_csv_path),
            str(json_path),
            str(comparison_png),
            str(cascade_png),
        ],
    }


def print_multi_disruption_report(summary_df: pd.DataFrame, output_dir: str) -> None:
    """Print a concise terminal comparison table for Phase 4 multi-disruption scenarios."""
    divider = "=" * 100
    print("\n" + divider)
    print("  PHASE 4: MULTIPLE SIMULTANEOUS SUPPLIER DISRUPTION - SCENARIO COMPARISON")
    print(divider)
    display_cols = [
        "scenario_id",
        "scenario_type",
        "num_disrupted_suppliers",
        "total_unique_exposed",
        "total_direct_customers",
        "total_indirect_companies",
        "sum_of_individual_exposures",
        "double_counting_avoided",
        "overlapping_exposed_companies_count",
        "maximum_cascade_depth",
        "structural_resilience_percentage",
        "master_graph_nodes_after",
        "master_graph_edges_after",
    ]
    print(summary_df[display_cols].to_string(index=False))
    print(divider)
    print("Scientific Note: Combined exposure reflects union reachability excluding disrupted targets.")
    print("Recorded unaffected suppliers indicate structural redundancy only, not capacity or continuity.")
    print(f"All Phase 4 deliverables saved to: {output_dir}\n")


if __name__ == "__main__":
    output = run_multi_disruption_analysis()
    print_multi_disruption_report(output["summary_df"], output["output_dir"])
