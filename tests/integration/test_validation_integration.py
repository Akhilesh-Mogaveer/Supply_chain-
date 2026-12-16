"""Integration tests for Phase 6 Risk Intelligence Validation on the 250-node / 445-edge graph."""

import json
import tempfile
import unittest
from pathlib import Path

from sccs.network.build_network import build_network
from sccs.risk_intelligence.risk_intelligence import (
    compute_supplier_criticality,
    compute_supplier_vulnerability,
    recommend_disruption_scenarios,
)
from sccs.simulation.disruption_simulator import DisruptionSimulator
from sccs.validation.validation_analysis import (
    evaluate_concentration_metrics,
    run_criticality_sensitivity,
    run_phase6_validation,
    validate_scenario_recommendations,
    validate_vulnerability_mechanics,
)


class TestPhase6RealNetworkValidation(unittest.TestCase):
    """Integration validation on the 250-node / 445-edge SCCS graph."""

    @classmethod
    def setUpClass(cls):
        cls.master_graph = build_network()
        cls.orig_nodes = set(cls.master_graph.nodes())
        cls.orig_edges = set(cls.master_graph.edges())
        cls.simulator = DisruptionSimulator(cls.master_graph)

    def _assert_master_invariant(self):
        self.assertEqual(self.master_graph.number_of_nodes(), 250)
        self.assertEqual(self.master_graph.number_of_edges(), 445)
        self.assertEqual(set(self.master_graph.nodes()), self.orig_nodes)
        self.assertEqual(set(self.master_graph.edges()), self.orig_edges)

    def test_sensitivity_concentration_vulnerability_and_scenarios(self):
        crit_df, stats, up_exp, unbuf_exp = compute_supplier_criticality(self.master_graph, simulator=self.simulator)
        vuln_df = compute_supplier_vulnerability(self.master_graph, crit_df, up_exp, unbuf_exp)
        rec_df, multi_results = recommend_disruption_scenarios(self.master_graph, crit_df, stats, simulator=self.simulator)
        self._assert_master_invariant()

        sens_df, stab_df, cat_df, _ = run_criticality_sensitivity(crit_df)
        self.assertEqual(len(sens_df), 6)
        self.assertEqual(len(cat_df), 6)
        base_row = sens_df.set_index("weighting_scheme").loc["baseline"]
        self.assertAlmostEqual(float(base_row["spearman_rho_all_nodes"]), 1.0, places=6)
        self.assertEqual(float(base_row["top_10_overlap_pct"]), 100.0)
        self.assertGreater(len(stab_df), 0)

        conc_df, conc_summary = evaluate_concentration_metrics(self.master_graph, vuln_df, crit_df, up_exp, unbuf_exp)
        self.assertEqual(len(conc_df), 250)
        self.assertTrue((conc_df["inverse_supplier_count"] == conc_df["hhi_equal_share_proxy_0_1"]).all())
        k1 = conc_df[conc_df["in_degree_supplier_count"] == 1]
        k2plus = conc_df[conc_df["in_degree_supplier_count"] >= 2]
        self.assertTrue((k1["normalized_hhi_equal_share_proxy"] == 1.0).all())
        self.assertTrue((k2plus["normalized_hhi_equal_share_proxy"] == 0.0).all())
        self.assertAlmostEqual(
            float(conc_summary["variant_comparisons_vs_baseline"]["hhi_equal_share_proxy_0_1"]["spearman_rho_vs_baseline_vuln"]),
            1.0,
            places=6,
        )

        vuln_val_df, vuln_audit = validate_vulnerability_mechanics(self.master_graph, vuln_df, crit_df, up_exp, unbuf_exp)
        expected_active = sum(1 for n in self.master_graph.nodes() if self.master_graph.out_degree(n) > 0)
        self.assertEqual(vuln_audit["active_suppliers_count"], expected_active)
        self.assertTrue(vuln_audit["all_isolated_score_zero"])
        self.assertTrue(vuln_audit["all_zero_in_degree_concentration_zero"])
        self.assertTrue(vuln_audit["all_scores_decomposition_consistent"])
        self.assertTrue(vuln_audit["tie_group_77_93_audit"]["identical_graph_neighborhoods"])
        self.assertTrue(vuln_audit["tie_group_77_93_audit"]["is_mathematically_justified"])
        self.assertEqual(len(vuln_val_df), 250)

        scen_val_df, scen_summary = validate_scenario_recommendations(self.master_graph, rec_df, multi_results, self.simulator)
        self.assertEqual(scen_summary["duplicate_target_sets_count"], 0)
        self.assertTrue(scen_summary["all_reachability_verified_by_nx"])
        self.assertTrue(scen_summary["all_overlap_verified"])
        self.assertTrue(scen_summary["cdns_snps_overlap_audit"]["identical_direct_customers"])
        self.assertTrue(scen_summary["cdns_snps_overlap_audit"]["identical_downstream_sets"])
        self.assertGreater(len(scen_val_df), 0)
        self._assert_master_invariant()

    def test_end_to_end_phase6_report_generation(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            out_dir = Path(tmpdir)
            res = run_phase6_validation(master_graph=self.master_graph, output_dir=out_dir)
            self._assert_master_invariant()

            expected_files = [
                "criticality_weight_sensitivity.csv",
                "criticality_rank_stability.csv",
                "supplier_concentration_comparison.csv",
                "vulnerability_score_validation.csv",
                "scenario_recommendation_validation.csv",
                "synthetic_robustness_results.csv",
                "risk_category_sensitivity.csv",
                "phase6_validation_summary.json",
                "criticality_sensitivity.png",
                "ranking_stability.png",
                "concentration_metric_comparison.png",
                "scenario_validation.png",
            ]
            for fname in expected_files:
                fpath = out_dir / fname
                self.assertTrue(fpath.exists(), f"Missing Phase 6 output: {fname}")
                self.assertGreater(fpath.stat().st_size, 0, f"Empty Phase 6 output: {fname}")

            payload = json.loads((out_dir / "phase6_validation_summary.json").read_text(encoding="utf-8"))
            self.assertEqual(payload["metadata"]["master_graph_nodes_verified"], 250)
            self.assertEqual(payload["metadata"]["master_graph_edges_verified"], 445)
            self.assertTrue(payload["synthetic_robustness_summary"]["all_passed"])
            self.assertEqual(len(res["generated_files"]), 12)


if __name__ == "__main__":
    unittest.main(verbosity=2)
