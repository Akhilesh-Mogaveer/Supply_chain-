"""Integration tests for Phase 5 Risk Intelligence on the 250-node / 445-edge network."""

import json
import tempfile
import unittest
from pathlib import Path

import pandas as pd

from sccs.network.build_network import build_network
from sccs.risk_intelligence.risk_intelligence import (
    compare_scenario_risks,
    compute_supplier_criticality,
    compute_supplier_vulnerability,
    generate_early_warnings,
    recommend_disruption_scenarios,
    run_risk_intelligence,
)
from sccs.simulation.disruption_simulator import DisruptionSimulator


class TestRiskIntelligenceRealNetwork(unittest.TestCase):
    """Integration tests on the 250-node / 445-edge SCCS network."""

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

    def test_modules_1_to_5_invariants_and_immutability(self):
        crit_df, stats, up_exp, unbuf_exp = compute_supplier_criticality(self.master_graph, simulator=self.simulator)
        self._assert_master_invariant()
        self.assertEqual(len(crit_df), 250)
        self.assertEqual(list(crit_df["criticality_rank"]), list(range(1, 251)))

        vuln_df = compute_supplier_vulnerability(self.master_graph, crit_df, up_exp, unbuf_exp)
        self._assert_master_invariant()
        self.assertEqual(len(vuln_df), 250)
        self.assertEqual(list(vuln_df["vulnerability_rank"]), list(range(1, 251)))

        rec_df, multi_results = recommend_disruption_scenarios(
            self.master_graph, crit_df, stats, simulator=self.simulator
        )
        self._assert_master_invariant()
        self.assertGreaterEqual(len(rec_df), 4)
        self.assertLessEqual(len(rec_df), 7)

        canonical_sets = []
        for _, row in rec_df.iterrows():
            t_ids = [t.strip() for t in row["target_supplier_ids"].split(";")]
            self.assertGreaterEqual(len(t_ids), 2)
            for tid in t_ids:
                self.assertIn(tid, self.master_graph)
            self.assertTrue(bool(str(row["recommendation_reason"]).strip()))
            canonical_sets.append(tuple(sorted(t_ids)))
        self.assertEqual(len(canonical_sets), len(set(canonical_sets)))
        self.assertEqual(rec_df["scenario_id"].nunique(), len(rec_df))

        comp_df = compare_scenario_risks(
            self.master_graph, multi_results, crit_df, vuln_df, simulator=self.simulator
        )
        self._assert_master_invariant()
        for _, row in comp_df.iterrows():
            uniq = int(row["unique_exposed_companies"])
            self.assertEqual(uniq, int(row["direct_exposed_companies"]) + int(row["indirect_exposed_companies"]))
            self.assertEqual(
                uniq,
                int(row["companies_with_unaffected_suppliers"]) + int(row["companies_without_unaffected_suppliers"]),
            )
            self.assertEqual(
                int(row["double_counting_avoided"]),
                int(row["sum_of_individual_exposures"]) - uniq,
            )
            expected_net_pct = round((uniq / 250.0) * 100.0, 2)
            self.assertEqual(float(row["network_exposure_pct"]), expected_net_pct)

        warn_df = generate_early_warnings(self.master_graph, crit_df, vuln_df, multi_results)
        self._assert_master_invariant()
        self.assertGreater(len(warn_df), 0)
        for col in ("warning_id", "warning_type", "severity", "why_it_matters", "required_real_world_data_to_confirm", "warning_message"):
            self.assertTrue(warn_df[col].notna().all())

    def test_end_to_end_phase5_report_generation(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            out_dir = Path(tmpdir)
            run_risk_intelligence(master_graph=self.master_graph, output_dir=out_dir)
            self._assert_master_invariant()

            expected_files = [
                "supplier_criticality_ranking.csv",
                "supplier_vulnerability_ranking.csv",
                "criticality_metrics.json",
                "recommended_disruption_scenarios.csv",
                "scenario_risk_comparison.csv",
                "structural_early_warnings.csv",
                "risk_intelligence_summary.json",
                "supplier_criticality_ranking.png",
                "supplier_vulnerability_heatmap.png",
                "scenario_risk_comparison.png",
            ]
            for fname in expected_files:
                fpath = out_dir / fname
                self.assertTrue(fpath.exists(), f"Missing Phase 5 output: {fname}")
                self.assertGreater(fpath.stat().st_size, 0, f"Empty Phase 5 output: {fname}")

            summary_json = json.loads((out_dir / "risk_intelligence_summary.json").read_text(encoding="utf-8"))
            self.assertEqual(summary_json["metadata"]["master_graph_nodes"], 250)
            self.assertEqual(summary_json["metadata"]["master_graph_edges"], 445)
            self.assertGreater(len(summary_json["recommended_scenarios"]), 0)
            self.assertGreater(len(summary_json["structural_early_warnings"]), 0)

            crit_csv = pd.read_csv(out_dir / "supplier_criticality_ranking.csv")
            self.assertEqual(len(crit_csv), 250)


if __name__ == "__main__":
    unittest.main(verbosity=2)
