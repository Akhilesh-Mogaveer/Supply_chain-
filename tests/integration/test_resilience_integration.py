"""Integration tests for Phase 3 Structural Resilience Analysis on the 250-node / 445-edge graph."""

import tempfile
import unittest
from pathlib import Path

from sccs.network.build_network import build_network
from sccs.resilience.resilience_analysis import run_resilience_analysis
from sccs.simulation.disruption_simulator import DisruptionSimulator


class TestRealNetworkResilience(unittest.TestCase):
    """Verify Amazon, Microsoft, Nvidia, and Intel scenarios on the 250-node / 445-edge graph."""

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

    def test_master_graph_baseline_dimensions(self):
        self._assert_master_invariant()

    def test_four_target_companies_and_invariants(self):
        expected_targets = {
            "Amazon": "amzn",
            "Microsoft": "msft",
            "Nvidia": "nvda",
            "Intel": "intc",
        }
        for query, expected_id in expected_targets.items():
            with self.subTest(company=query):
                res = self.simulator.run_simulation(query)
                self._assert_master_invariant()

                self.assertEqual(res["target_company_id"], expected_id)
                self.assertTrue(res["scenario_graph_removed_target"])

                tot = res["total_downstream_reachable"]
                direct = res["total_direct_customers"]
                indirect = res["total_indirect_companies"]
                with_u = res["companies_with_unaffected_suppliers"]
                without_u = res["companies_without_unaffected_suppliers"]

                self.assertEqual(tot, direct + indirect)
                self.assertEqual(tot, with_u + without_u)
                expected_pct = round((with_u / tot) * 100, 2) if tot > 0 else 0.0
                self.assertEqual(res["structural_resilience_percentage"], expected_pct)

                df = res["exposed_df"]
                self.assertEqual(len(df), tot)
                self.assertTrue(
                    set(df["resilience_classification"]).issubset(
                        {"Has Unaffected Recorded Supplier", "No Unaffected Recorded Supplier"}
                    )
                )

    def test_corrected_indirect_classifications_amazon_and_nvidia(self):
        amzn_res = self.simulator.run_simulation("Amazon")
        self._assert_master_invariant()
        amzn_df = amzn_res["exposed_df"].set_index("company_id")

        for cid in ("ncno", "zion"):
            self.assertEqual(int(amzn_df.loc[cid, "total_recorded_suppliers"]), 1)
            self.assertEqual(int(amzn_df.loc[cid, "suppliers_in_affected_set_count"]), 1)
            self.assertEqual(int(amzn_df.loc[cid, "unaffected_suppliers_count"]), 0)
            self.assertFalse(bool(amzn_df.loc[cid, "has_unaffected_recorded_supplier"]))
            self.assertEqual(amzn_df.loc[cid, "resilience_classification"], "No Unaffected Recorded Supplier")

        nvda_res = self.simulator.run_simulation("Nvidia")
        self._assert_master_invariant()
        nvda_df = nvda_res["exposed_df"].set_index("company_id")

        self.assertEqual(nvda_df.loc["crm", "resilience_classification"], "No Unaffected Recorded Supplier")
        self.assertEqual(int(nvda_df.loc["crwv", "total_recorded_suppliers"]), 3)
        self.assertEqual(int(nvda_df.loc["crwv", "suppliers_in_affected_set_count"]), 3)
        self.assertEqual(int(nvda_df.loc["crwv", "unaffected_suppliers_count"]), 0)
        self.assertEqual(nvda_df.loc["crwv", "resilience_classification"], "No Unaffected Recorded Supplier")

    def test_intel_scenario_details(self):
        intc_res = self.simulator.run_simulation("Intel")
        self._assert_master_invariant()
        self.assertEqual(intc_res["total_direct_customers"], 3)
        self.assertEqual(set(intc_res["direct_customers_list"]), {"Amazon", "Dell Technologies", "Microsoft"})
        self.assertGreater(intc_res["total_downstream_reachable"], 3)

    def test_end_to_end_report_generation(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            out_dir = Path(tmpdir)
            output = run_resilience_analysis(
                companies=["Amazon", "Microsoft", "Nvidia", "Intel"],
                master_graph=self.master_graph,
                output_dir=out_dir,
            )
            self._assert_master_invariant()

            expected_files = [
                "resilience_analysis_amzn.csv",
                "resilience_analysis_msft.csv",
                "resilience_analysis_nvda.csv",
                "resilience_analysis_intc.csv",
                "resilience_comparative_summary.csv",
                "resilience_scenarios.json",
                "resilience_cascade_amzn.png",
                "resilience_cascade_msft.png",
                "resilience_cascade_nvda.png",
                "resilience_cascade_intc.png",
                "resilience_comparative_summary.png",
            ]
            for fname in expected_files:
                fpath = out_dir / fname
                self.assertTrue(fpath.exists(), f"Missing deliverable: {fname}")
                self.assertGreater(fpath.stat().st_size, 0, f"Empty deliverable: {fname}")

            self.assertEqual(len(output["comparative_df"]), 4)


if __name__ == "__main__":
    unittest.main(verbosity=2)
