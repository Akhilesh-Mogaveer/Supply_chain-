"""Unit tests for Phase 6 Validation helpers, synthetic topologies, and edge cases."""

import unittest

import networkx as nx
import pandas as pd

from sccs.risk_intelligence.risk_intelligence import (
    compute_supplier_criticality,
    compute_supplier_vulnerability,
    min_max_normalize,
)
from sccs.validation.validation_analysis import (
    SENSITIVITY_CONFIGS,
    compute_spearman_rho,
    compute_topk_overlap,
    run_synthetic_robustness_suite,
    score_criticality_with_weights,
)


class TestValidationUnitMetrics(unittest.TestCase):
    """Unit tests for Phase 6 mathematical helpers, edge cases, and reproducibility."""

    def test_weight_validation_and_normalization(self):
        self.assertEqual(min_max_normalize([10.0, 20.0, 30.0]), [0.0, 0.5, 1.0])
        self.assertEqual(min_max_normalize([7.0, 7.0]), [0.0, 0.0])

        dummy = pd.DataFrame([{
            "company_id": "s1",
            "company_name": "S1",
            "out_degree": 1,
            "downstream_reachable_count": 1,
            "downstream_reach_norm": 1.0,
            "non_resilient_downstream_norm": 1.0,
            "reverse_pagerank_norm": 1.0,
            "betweenness_norm": 0.0,
            "max_cascade_depth_norm": 1.0,
        }])
        with self.assertRaises(ValueError):
            score_criticality_with_weights(dummy, {"downstream_reach_norm": 1.0}, label="missing_keys")
        bad_sum = {**SENSITIVITY_CONFIGS["baseline"], "downstream_reach_norm": 0.90}
        with self.assertRaises(ValueError):
            score_criticality_with_weights(dummy, bad_sum, label="bad_sum")
        bad_neg = {**SENSITIVITY_CONFIGS["baseline"], "downstream_reach_norm": -0.10, "max_cascade_depth_norm": 0.50}
        with self.assertRaises(ValueError):
            score_criticality_with_weights(dummy, bad_neg, label="bad_neg")

    def test_spearman_rho_and_topk_overlap(self):
        self.assertAlmostEqual(compute_spearman_rho([1, 2, 3, 4], [10, 20, 30, 40]), 1.0, places=6)
        self.assertAlmostEqual(compute_spearman_rho([1, 2, 3, 4], [40, 30, 20, 10]), -1.0, places=6)
        rho_ties = compute_spearman_rho([1, 2, 2, 4], [10, 20, 20, 40])
        self.assertAlmostEqual(rho_ties, 1.0, places=6)
        with self.assertRaises(ValueError):
            compute_spearman_rho([1, 2], [1])

        self.assertEqual(compute_topk_overlap(["a", "b", "c"], ["b", "c", "d"], 2), (1, 50.0))
        self.assertEqual(compute_topk_overlap(["a", "b"], ["a", "b"], 2), (2, 100.0))
        self.assertEqual(compute_topk_overlap(["a", "b"], ["c", "d"], 2), (0, 0.0))
        with self.assertRaises(ValueError):
            compute_topk_overlap(["a"], ["a"], 0)

    def test_synthetic_robustness_10_scenarios_and_empty_graph(self):
        synth_df = run_synthetic_robustness_suite()
        self.assertEqual(len(synth_df), 10)
        self.assertTrue(bool(synth_df["validation_passed"].all()), synth_df.to_string())
        self.assertTrue(bool(synth_df["graph_immutability_ok"].all()))

        empty_g = nx.DiGraph()
        with self.assertRaises(ValueError):
            compute_supplier_criticality(empty_g)

    def test_score_reproducibility_and_isolated_handling(self):
        G = nx.DiGraph()
        for cid, nm in [("s", "S"), ("a", "A"), ("b", "B"), ("iso", "Isolate")]:
            G.add_node(cid, name=nm, sector="test", country="USA", segment="test")
        G.add_edges_from([("s", "a"), ("a", "b")])

        c1, _, u1, ub1 = compute_supplier_criticality(G)
        v1 = compute_supplier_vulnerability(G, c1, u1, ub1)
        c2, _, u2, ub2 = compute_supplier_criticality(G)
        v2 = compute_supplier_vulnerability(G, c2, u2, ub2)

        pd.testing.assert_frame_equal(c1, c2)
        pd.testing.assert_frame_equal(v1, v2)

        v_idx = v1.set_index("company_id")
        self.assertEqual(float(v_idx.loc["iso", "structural_vulnerability_score"]), 0.0)
        self.assertEqual(float(c1.set_index("company_id").loc["iso", "supplier_criticality_score"]), 0.0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
