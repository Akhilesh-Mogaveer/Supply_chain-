"""
Supply Chain Cascade Simulator - Phase 3: Structural Resilience Analysis
========================================================================
Evaluates structural supplier redundancy for downstream companies exposed to a
simulated single-supplier disruption.

Key Distinctions & Scientific Principles:
- Topological Exposure vs. Structural Resilience:
  * Topological exposure measures downstream reachability (direct Tier 1 and
    indirect Tier 2+ customers, total reachable companies, maximum cascade depth).
  * Structural resilience measures whether each exposed company has at least one
    recorded supplier strictly outside the full affected set (disrupted supplier S
    union all downstream reachable companies).
- Structural vs. Operational Resilience:
  * "Has Unaffected Recorded Supplier" reflects recorded graph topology only; it
    does NOT guarantee sufficient production capacity, qualified substitution,
    or uninterrupted supply availability.
  * "No Unaffected Recorded Supplier" means zero recorded suppliers outside the
    affected set; it does NOT claim operational failure.
- Master Graph Immutability:
  * Reuses the read-only master graph built by `build_network()` and verifies
    250 nodes and 445 edges remain unchanged after every scenario.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import networkx as nx
import pandas as pd

from sccs.network.build_network import build_network
from sccs.simulation.disruption_simulator import DisruptionSimulator, SIMULATION_ASSUMPTIONS
from sccs.utils.paths import get_results_dir as _get_project_results_dir


DEFAULT_SCENARIO_COMPANIES: List[str] = ["Amazon", "Microsoft", "Nvidia", "Intel"]

RESILIENCE_CSV_COLUMNS: List[str] = [
    "company_id",
    "company_name",
    "sector",
    "country",
    "cascade_depth",
    "exposure_type",
    "is_direct_customer",
    "total_recorded_suppliers",
    "suppliers_in_affected_set_count",
    "unaffected_suppliers_count",
    "has_unaffected_recorded_supplier",
    "resilience_classification",
    "immediate_supplier_in_cascade",
    "propagation_path",
    "suppliers_in_affected_set_list",
    "unaffected_suppliers_list",
]

FOOTNOTE_TEXT = (
    "Scientific Note: Structural resilience reflects recorded supplier relationships outside the "
    "affected cascade set only. It does not guarantee capacity, availability, or operational outcomes."
)


def get_resilience_results_dir(base_dir: Optional[Path] = None) -> Path:
    """Return and create the `results/resilience` output directory."""
    return _get_project_results_dir("resilience", base_dir=base_dir)


def format_resilience_dataframe(exposed_df: pd.DataFrame) -> pd.DataFrame:
    """Return a clean Phase 3 resilience table with standardized columns."""
    if exposed_df.empty:
        return pd.DataFrame(columns=RESILIENCE_CSV_COLUMNS)
    return exposed_df[RESILIENCE_CSV_COLUMNS].copy()


def build_scenario_summary_record(sim_result: Dict[str, Any], nodes_after: int, edges_after: int) -> Dict[str, Any]:
    """Build a comparative summary row separating topological exposure from structural resilience."""
    return {
        "target_id": sim_result["target_company_id"],
        "target_name": sim_result["target_company_name"],
        "sector": sim_result["target_sector"],
        "country": sim_result["target_country"],
        # Topological exposure metrics
        "total_direct_customers": sim_result["total_direct_customers"],
        "total_indirect_companies": sim_result["total_indirect_companies"],
        "total_downstream_reachable": sim_result["total_downstream_reachable"],
        "maximum_cascade_depth": sim_result["maximum_cascade_depth"],
        "pct_network_exposed": sim_result["percentage_of_network_exposed"],
        # Structural resilience metrics
        "companies_with_unaffected_suppliers": sim_result["companies_with_unaffected_suppliers"],
        "companies_without_unaffected_suppliers": sim_result["companies_without_unaffected_suppliers"],
        "structural_resilience_percentage": sim_result["structural_resilience_percentage"],
        # Invariant verification
        "master_graph_nodes_after": nodes_after,
        "master_graph_edges_after": edges_after,
    }


def plot_company_resilience(sim_result: Dict[str, Any], output_dir: Path) -> Path:
    """
    Generate a dual-panel PNG for a single disruption scenario:
    - Left Panel: Resilient vs. Non-Resilient exposed companies (with Direct/Indirect split).
    - Right Panel: Structural resilience breakdown across cascade tiers.
    """
    target_id = sim_result["target_company_id"]
    target_name = sim_result["target_company_name"]
    exposed_df: pd.DataFrame = sim_result["exposed_df"]

    fig, (ax_overall, ax_tier) = plt.subplots(1, 2, figsize=(13.5, 5.8), dpi=300)
    fig.subplots_adjust(wspace=0.28, bottom=0.16)

    with_unaff = sim_result["companies_with_unaffected_suppliers"]
    without_unaff = sim_result["companies_without_unaffected_suppliers"]
    total_exposed = sim_result["total_downstream_reachable"]
    resilience_pct = sim_result["structural_resilience_percentage"]

    # Panel 1: Overall Resilient vs Non-Resilient Exposed Companies (split by Direct vs Indirect)
    if not exposed_df.empty:
        direct_with = int(((exposed_df["is_direct_customer"]) & (exposed_df["has_unaffected_recorded_supplier"])).sum())
        indirect_with = with_unaff - direct_with
        direct_without = int(((exposed_df["is_direct_customer"]) & (~exposed_df["has_unaffected_recorded_supplier"])).sum())
        indirect_without = without_unaff - direct_without
    else:
        direct_with = indirect_with = direct_without = indirect_without = 0

    categories = ["Has Unaffected\nRecorded Supplier", "No Unaffected\nRecorded Supplier"]
    direct_vals = [direct_with, direct_without]
    indirect_vals = [indirect_with, indirect_without]
    x_pos = [0, 1]

    ax_overall.bar(
        x_pos, direct_vals, width=0.5,
        label="Direct Exposure (Tier 1)",
        color=["#0284c7", "#dc2626"],
        edgecolor="#0f172a", linewidth=0.8, alpha=0.92,
    )
    ax_overall.bar(
        x_pos, indirect_vals, width=0.5, bottom=direct_vals,
        label="Indirect Exposure (Tier 2+)",
        color=["#7dd3fc", "#fca5a5"],
        edgecolor="#0f172a", linewidth=0.8, alpha=0.92,
    )

    totals = [with_unaff, without_unaff]
    for idx, tot in enumerate(totals):
        pct = round((tot / total_exposed) * 100, 1) if total_exposed > 0 else 0.0
        ax_overall.text(
            idx, tot + max(total_exposed * 0.03, 0.25),
            f"{tot} ({pct}%)\n[{direct_vals[idx]} dir / {indirect_vals[idx]} ind]",
            ha="center", va="bottom", fontsize=8.5, fontweight="bold", color="#0f172a",
        )

    ax_overall.set_xticks(x_pos)
    ax_overall.set_xticklabels(categories, fontsize=9.5, fontweight="bold")
    ax_overall.set_ylabel("Number of Exposed Companies", fontsize=10, fontweight="bold")
    ax_overall.set_ylim(0, max(totals or [1]) * 1.32 + 0.5)
    ax_overall.set_title(
        f"Structural Resilience: {target_name} ({target_id})\n"
        f"Exposed: {total_exposed} | Structural Resilience: {resilience_pct:.2f}%",
        fontsize=11, fontweight="bold", pad=10,
    )
    ax_overall.legend(loc="upper right", fontsize=8, frameon=True)
    ax_overall.grid(axis="y", linestyle="--", alpha=0.45)

    # Panel 2: Resilience Across Cascade Tiers
    tier_dist = sim_result["tier_distribution"]
    tier_with = sim_result["tier_with_unaffected_distribution"]
    tier_without = sim_result["tier_without_unaffected_distribution"]

    if tier_dist:
        tiers = sorted(tier_dist.keys())
        with_vals = [tier_with.get(t, 0) for t in tiers]
        without_vals = [tier_without.get(t, 0) for t in tiers]
        tier_labels = [f"Tier {t}" + ("\n(Direct)" if t == 1 else "\n(Indirect)") for t in tiers]
        x_idx = list(range(len(tiers)))

        ax_tier.bar(
            x_idx, without_vals, width=0.52,
            label="No Unaffected Recorded Supplier",
            color="#ef4444", edgecolor="#7f1d1d", alpha=0.9,
        )
        ax_tier.bar(
            x_idx, with_vals, width=0.52, bottom=without_vals,
            label="Has Unaffected Recorded Supplier",
            color="#0ea5e9", edgecolor="#0369a1", alpha=0.9,
        )

        max_tier_total = max((w + wo for w, wo in zip(with_vals, without_vals)), default=1)
        for i in x_idx:
            t_sum = without_vals[i] + with_vals[i]
            ax_tier.text(
                i, t_sum + max(max_tier_total * 0.03, 0.2),
                f"{t_sum}\n({with_vals[i]} unaff / {without_vals[i]} none)",
                ha="center", va="bottom", fontsize=8, fontweight="bold", color="#0f172a",
            )

        ax_tier.set_xticks(x_idx)
        ax_tier.set_xticklabels(tier_labels, fontsize=9)
        ax_tier.set_ylabel("Number of Exposed Companies", fontsize=10, fontweight="bold")
        ax_tier.set_ylim(0, max_tier_total * 1.32 + 0.5)
        ax_tier.legend(loc="upper right", fontsize=8, frameon=True)
        ax_tier.grid(axis="y", linestyle="--", alpha=0.45)
    else:
        ax_tier.text(0.5, 0.5, "No Downstream Exposed Companies", ha="center", va="center", fontsize=11, color="#64748b")
        ax_tier.set_axis_off()

    ax_tier.set_title(
        f"Resilience Across Cascade Tiers\n(Max Depth: Tier {sim_result['maximum_cascade_depth']})",
        fontsize=11, fontweight="bold", pad=10,
    )

    fig.text(0.5, 0.03, FOOTNOTE_TEXT, ha="center", fontsize=8, color="#475569", style="italic")

    out_path = output_dir / f"resilience_cascade_{target_id}.png"
    plt.savefig(out_path, bbox_inches="tight")
    plt.close(fig)
    return out_path


def plot_comparative_resilience(comp_df: pd.DataFrame, output_dir: Path) -> Path:
    """
    Generate a dual-panel comparative visualization across disrupted companies:
    - Left Panel: Exposed companies split by structural resilience classification.
    - Right Panel: Structural resilience percentage comparison.
    """
    fig, (ax_counts, ax_pct) = plt.subplots(1, 2, figsize=(14, 6), dpi=300)
    fig.subplots_adjust(wspace=0.28, bottom=0.16)

    names = [f"{r['target_name']}\n({r['target_id']})" for _, r in comp_df.iterrows()]
    with_vals = comp_df["companies_with_unaffected_suppliers"].tolist()
    without_vals = comp_df["companies_without_unaffected_suppliers"].tolist()
    totals = comp_df["total_downstream_reachable"].tolist()
    pcts = comp_df["structural_resilience_percentage"].tolist()
    depths = comp_df["maximum_cascade_depth"].tolist()
    x_idx = list(range(len(names)))

    # Left Panel: Exposed counts by resilience class
    ax_counts.bar(
        x_idx, without_vals, width=0.52,
        label="No Unaffected Recorded Supplier",
        color="#ef4444", edgecolor="#7f1d1d", alpha=0.9,
    )
    ax_counts.bar(
        x_idx, with_vals, width=0.52, bottom=without_vals,
        label="Has Unaffected Recorded Supplier",
        color="#0ea5e9", edgecolor="#0369a1", alpha=0.9,
    )

    max_tot = max(totals or [1])
    for i in x_idx:
        ax_counts.text(
            i, totals[i] + max(max_tot * 0.03, 0.5),
            f"Total: {totals[i]} (Depth {depths[i]})\n{with_vals[i]} unaff / {without_vals[i]} none",
            ha="center", va="bottom", fontsize=8, fontweight="bold", color="#0f172a",
        )

    ax_counts.set_xticks(x_idx)
    ax_counts.set_xticklabels(names, fontsize=9.5, fontweight="bold")
    ax_counts.set_ylabel("Downstream Exposed Companies", fontsize=10, fontweight="bold")
    ax_counts.set_ylim(0, max_tot * 1.32 + 1)
    ax_counts.set_title("Downstream Exposure & Structural Redundancy", fontsize=11.5, fontweight="bold", pad=10)
    ax_counts.legend(loc="upper left", fontsize=8.5, frameon=True)
    ax_counts.grid(axis="y", linestyle="--", alpha=0.45)

    # Right Panel: Structural Resilience Percentage
    bars = ax_pct.bar(
        x_idx, pcts, width=0.52,
        color="#0d9488", edgecolor="#115e59", alpha=0.9,
    )
    for i, bar in enumerate(bars):
        ax_pct.text(
            bar.get_x() + bar.get_width() / 2, pcts[i] + 2.0,
            f"{pcts[i]:.2f}%\n({with_vals[i]}/{totals[i]})",
            ha="center", va="bottom", fontsize=8.5, fontweight="bold", color="#0f172a",
        )

    ax_pct.set_xticks(x_idx)
    ax_pct.set_xticklabels(names, fontsize=9.5, fontweight="bold")
    ax_pct.set_ylabel("Structural Resilience (%)", fontsize=10, fontweight="bold")
    ax_pct.set_ylim(0, 118)
    ax_pct.set_title(
        "Comparative Structural Resilience\n(% Exposed Firms with >= 1 Unaffected Recorded Supplier)",
        fontsize=11.5, fontweight="bold", pad=10,
    )
    ax_pct.grid(axis="y", linestyle="--", alpha=0.45)

    fig.text(0.5, 0.03, FOOTNOTE_TEXT, ha="center", fontsize=8, color="#475569", style="italic")

    out_path = output_dir / "resilience_comparative_summary.png"
    plt.savefig(out_path, bbox_inches="tight")
    plt.close(fig)
    return out_path


def run_resilience_analysis(
    companies: Optional[List[str]] = None,
    master_graph: Optional[nx.DiGraph] = None,
    output_dir: Optional[Path] = None,
    expected_nodes: Optional[int] = 250,
    expected_edges: Optional[int] = 445,
) -> Dict[str, Any]:
    """
    Execute Phase 3 Structural Resilience Analysis across target companies and
    save all CSV, JSON, and PNG deliverables to `results/resilience/`.
    """
    target_companies = companies if companies is not None else list(DEFAULT_SCENARIO_COMPANIES)
    G = master_graph if master_graph is not None else build_network()
    out_dir = output_dir if output_dir is not None else get_resilience_results_dir()
    out_dir.mkdir(parents=True, exist_ok=True)

    baseline_nodes = G.number_of_nodes()
    baseline_edges = G.number_of_edges()
    if expected_nodes is not None:
        assert baseline_nodes == expected_nodes, f"Expected {expected_nodes} nodes, got {baseline_nodes}"
    if expected_edges is not None:
        assert baseline_edges == expected_edges, f"Expected {expected_edges} edges, got {baseline_edges}"

    simulator = DisruptionSimulator(master_graph=G)

    summary_rows: List[Dict[str, Any]] = []
    scenarios_payload: Dict[str, Any] = {}
    generated_files: List[Path] = []

    for query in target_companies:
        sim_result = simulator.run_simulation(query)

        # Verify original graph remained strictly unmodified after this scenario
        nodes_after = G.number_of_nodes()
        edges_after = G.number_of_edges()
        assert nodes_after == baseline_nodes, f"Master graph node count mutated after {query}: {nodes_after}"
        assert edges_after == baseline_edges, f"Master graph edge count mutated after {query}: {edges_after}"

        target_id = sim_result["target_company_id"]
        resilience_df = format_resilience_dataframe(sim_result["exposed_df"])

        csv_path = out_dir / f"resilience_analysis_{target_id}.csv"
        resilience_df.to_csv(csv_path, index=False)
        generated_files.append(csv_path)

        chart_path = plot_company_resilience(sim_result, out_dir)
        generated_files.append(chart_path)

        summary_row = build_scenario_summary_record(sim_result, nodes_after, edges_after)
        summary_rows.append(summary_row)

        scenarios_payload[target_id] = {
            "target_company_id": target_id,
            "target_company_name": sim_result["target_company_name"],
            "target_sector": sim_result["target_sector"],
            "target_country": sim_result["target_country"],
            "scenario_graph_removed_target": sim_result["scenario_graph_removed_target"],
            "topological_exposure": {
                "total_direct_customers": sim_result["total_direct_customers"],
                "total_indirect_companies": sim_result["total_indirect_companies"],
                "total_downstream_reachable": sim_result["total_downstream_reachable"],
                "maximum_cascade_depth": sim_result["maximum_cascade_depth"],
                "percentage_of_network_exposed": sim_result["percentage_of_network_exposed"],
                "tier_distribution": sim_result["tier_distribution"],
                "direct_customers_list": sim_result["direct_customers_list"],
            },
            "structural_resilience": {
                "companies_with_unaffected_suppliers": sim_result["companies_with_unaffected_suppliers"],
                "companies_without_unaffected_suppliers": sim_result["companies_without_unaffected_suppliers"],
                "structural_resilience_percentage": sim_result["structural_resilience_percentage"],
                "tier_with_unaffected_distribution": sim_result["tier_with_unaffected_distribution"],
                "tier_without_unaffected_distribution": sim_result["tier_without_unaffected_distribution"],
            },
            "graph_invariance_verified": {
                "master_graph_nodes_after": nodes_after,
                "master_graph_edges_after": edges_after,
            },
            "exposed_companies": resilience_df.to_dict(orient="records"),
        }

    comp_df = pd.DataFrame(summary_rows)
    comp_csv_path = out_dir / "resilience_comparative_summary.csv"
    comp_df.to_csv(comp_csv_path, index=False)
    generated_files.append(comp_csv_path)

    comp_chart_path = plot_comparative_resilience(comp_df, out_dir)
    generated_files.append(comp_chart_path)

    full_json = {
        "metadata": {
            "phase": "Phase 3 - Structural Resilience Analysis",
            "master_graph_nodes": G.number_of_nodes(),
            "master_graph_edges": G.number_of_edges(),
            "scenarios_evaluated": [r["target_id"] for r in summary_rows],
            "assumptions_and_limitations": SIMULATION_ASSUMPTIONS,
        },
        "comparative_summary": summary_rows,
        "scenarios": scenarios_payload,
    }
    json_path = out_dir / "resilience_scenarios.json"
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(full_json, f, indent=4)
    generated_files.append(json_path)

    return {
        "output_dir": str(out_dir),
        "comparative_df": comp_df,
        "scenarios_json": full_json,
        "generated_files": [str(p) for p in generated_files],
    }


def print_resilience_report(comp_df: pd.DataFrame, output_dir: str) -> None:
    """Print a concise terminal summary of Phase 3 Structural Resilience Analysis."""
    divider = "=" * 88
    print("\n" + divider)
    print("  PHASE 3: STRUCTURAL RESILIENCE ANALYSIS - COMPARATIVE SUMMARY")
    print(divider)
    print(comp_df.to_string(index=False))
    print(divider)
    print("Methodological Note: Structural resilience measures recorded supplier redundancy")
    print("outside the affected set only; it does not imply operational supply availability.")
    print(f"All Phase 3 deliverables saved to: {output_dir}\n")


if __name__ == "__main__":
    result = run_resilience_analysis()
    print_resilience_report(result["comparative_df"], result["output_dir"])
