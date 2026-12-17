"""Unit tests for Phase 5 Risk Intelligence scoring math, normalization, and edge cases."""

import unittest

import networkx as nx

from sccs.risk_intelligence.risk_intelligence import (
    CRITICALITY_WEIGHTS,
    VULNERABILITY_WEIGHTS,
    classify_risk_category,
    compute_supplier_criticality,
    compute_supplier_vulnerability,
    min_max_normalize,
    validate_weights,
)


def _node(G: nx.DiGraph, cid: str, name: str | None = None) -> None:
    attrs = {"sector": "tech", "country": "USA", "segment": "test"}
    if name is not None:
        attrs["name"] = name
    G.add_node(cid, **attrs)


class TestRiskIntelligenceUnits(unittest.TestCase):
    """Unit tests for scoring math, normalization, edge cases, and warnings."""

    def test_metric_normalization_and_weight_validation(self):
        self.assertEqual(min_max_normalize([]), [])
        self.assertEqual(min_max_normalize([5.0, 5.0, 5.0]), [0.0, 0.0, 0.0])
        self.assertEqual(min_max_normalize([2.0, 6.0, 10.0]), [0.0, 0.5, 1.0])

        validate_weights(CRITICALITY_WEIGHTS, "CRITICALITY_WEIGHTS")
        validate_weights(VULNERABILITY_WEIGHTS, "VULNERABILITY_WEIGHTS")

        with self.assertRaises(ValueError):
            validate_weights({}, "empty")
        with self.assertRaises(ValueError):
            validate_weights({"a": 0.6, "b": 0.5}, "bad_sum")
        with self.assertRaises(ValueError):
            validate_weights({"a": -0.1, "b": 1.1}, "negative")

    def test_risk_category_thresholds(self):
        self.assertEqual(classify_risk_category(0.0), "Minimal")
        self.assertEqual(classify_risk_category(12.5), "Low")
        self.assertEqual(classify_risk_category(20.0), "Moderate")
        self.assertEqual(classify_risk_category(40.0), "High")
        self.assertEqual(classify_risk_category(60.0), "Critical")

    def test_criticality_direction_and_synthetic_ranking(self):
        G = nx.DiGraph()
        for cid, nm in [("s1", "Hub S1"), ("s2", "Leaf S2"), ("m", "Mid M"), ("c1", "Sink C1"), ("c2", "Sink C2"), ("iso", "Isolate")]:
            _node(G, cid, nm)
        G.add_edges_from([("s1", "m"), ("m", "c1"), ("m", "c2"), ("s2", "c2")])

        orig_nodes, orig_edges = set(G.nodes()), set(G.edges())
        crit_df, _, up_exp, unbuf_exp = compute_supplier_criticality(G)
        self.assertEqual(set(G.nodes()), orig_nodes)
        self.assertEqual(set(G.edges()), orig_edges)

        indexed = crit_df.set_index("company_id")
        for sink_id in ("c1", "c2", "iso"):
            self.assertEqual(float(indexed.loc[sink_id, "supplier_criticality_score"]), 0.0)
            self.assertEqual(indexed.loc[sink_id, "criticality_category"], "Minimal")

        self.assertGreater(
            float(indexed.loc["s1", "supplier_criticality_score"]),
            float(indexed.loc["s2", "supplier_criticality_score"]),
        )
        scores = crit_df["supplier_criticality_score"].tolist()
        self.assertEqual(scores, sorted(scores, reverse=True))
        for _, row in crit_df.iterrows():
            comp_sum = (
                row["contrib_downstream_reach"]
                + row["contrib_non_resilient_downstream"]
                + row["contrib_reverse_pagerank"]
                + row["contrib_betweenness"]
                + row["contrib_cascade_depth"]
            )
            self.assertAlmostEqual(float(row["supplier_criticality_score"]), comp_sum, delta=0.06)

        vuln_df = compute_supplier_vulnerability(G, crit_df, up_exp, unbuf_exp)
        v_scores = vuln_df["structural_vulnerability_score"].tolist()
        self.assertEqual(v_scores, sorted(v_scores, reverse=True))
        v_idx = vuln_df.set_index("company_id")
        self.assertEqual(float(v_idx.loc["iso", "structural_vulnerability_score"]), 0.0)
        self.assertEqual(int(v_idx.loc["c1", "unbuffered_exposure_count"]), 2)
        self.assertEqual(float(v_idx.loc["c1", "supplier_concentration_index"]), 1.0)

    def test_empty_graph_and_missing_attributes_handling(self):
        empty_G = nx.DiGraph()
        with self.assertRaises(ValueError):
            compute_supplier_criticality(empty_G)

        G = nx.DiGraph()
        G.add_node("n1")
        _node(G, "n2", "Node 2")
        G.add_edge("n1", "n2")
        crit_df, _, up_exp, unbuf_exp = compute_supplier_criticality(G)
        vuln_df = compute_supplier_vulnerability(G, crit_df, up_exp, unbuf_exp)
        self.assertEqual(len(crit_df), 2)
        self.assertEqual(len(vuln_df), 2)
        self.assertEqual(crit_df.set_index("company_id").loc["n1", "company_name"], "n1")


if __name__ == "__main__":
    unittest.main(verbosity=2)
