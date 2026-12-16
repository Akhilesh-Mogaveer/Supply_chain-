"""Integration tests for Phase 4 Multiple Simultaneous Supplier Disruption on real data."""

import json
import tempfile
import unittest
from pathlib import Path

import pandas as pd

from sccs.network.build_network import build_network
from sccs.simulation.disruption_simulator import DisruptionSimulator
from sccs.simulation.multi_disruption_analysis import run_multi_disruption_analysis


class TestMultiDisruptionRealNetwork(unittest.TestCase):
    """Verify multi-supplier experiments and 250-node / 445-edge invariants on real data."""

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

    def test_real_network_pairs_and_four_way_combination(self):
        scenarios = [
            ["Amazon", "Microsoft"],
            ["Nvidia", "Intel"],
            ["Amazon", "Nvidia"],
            ["Microsoft", "Intel"],
            ["Amazon", "Microsoft", "Nvidia", "Intel"],
        ]
        for targets in scenarios:
            with self.subTest(targets=targets):
                res = self.simulator.run_multi_simulation(targets)
                self._assert_master_invariant()

                self.assertTrue(res["scenario_graph_removed_all_targets"])
                tot = res["total_unique_exposed"]
                self.assertEqual(tot, res["total_direct_customers"] + res["total_indirect_companies"])
                self.assertEqual(tot, res["companies_with_unaffected_suppliers"] + res["companies_without_unaffected_suppliers"])
                self.assertEqual(tot, res["unique_source_exposed_companies_count"] + res["overlapping_exposed_companies_count"])
                self.assertLessEqual(tot, res["sum_of_individual_exposures"])
                self.assertGreaterEqual(res["double_counting_avoided"], 0)
                self.assertEqual(len(res["exposed_df"]), tot)

    def test_four_way_target_exclusion_and_overlap(self):
        res = self.simulator.run_multi_simulation(["Amazon", "Microsoft", "Nvidia", "Intel"])
        self._assert_master_invariant()

        exposed_ids = set(res["exposed_df"]["company_id"])
        for target_id in ("amzn", "msft", "nvda", "intc"):
            self.assertNotIn(target_id, exposed_ids)

        self.assertEqual(set(res["disrupted_targets_also_downstream"]), {"amzn", "msft"})
        self.assertGreater(res["overlapping_exposed_companies_count"], 0)

    def test_end_to_end_multi_disruption_reports(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            out_dir = Path(tmpdir)
            run_multi_disruption_analysis(
                master_graph=self.master_graph,
                output_dir=out_dir,
            )
            self._assert_master_invariant()

            expected_files = [
                "multi_disruption_summary.csv",
                "multi_disruption_company_exposure.csv",
                "multi_disruption_overlap_analysis.csv",
                "multi_disruption_scenarios.json",
                "multi_disruption_comparison.png",
                "multi_disruption_cascade.png",
            ]
            for fname in expected_files:
                fpath = out_dir / fname
                self.assertTrue(fpath.exists(), f"Missing Phase 4 output: {fname}")
                self.assertGreater(fpath.stat().st_size, 0, f"Empty Phase 4 output: {fname}")

            summary_df = pd.read_csv(out_dir / "multi_disruption_summary.csv")
            self.assertEqual(len(summary_df), 10)
            payload = json.loads((out_dir / "multi_disruption_scenarios.json").read_text(encoding="utf-8"))
            self.assertEqual(payload["metadata"]["master_graph_nodes"], 250)
            self.assertEqual(payload["metadata"]["master_graph_edges"], 445)


if __name__ == "__main__":
    unittest.main(verbosity=2)
