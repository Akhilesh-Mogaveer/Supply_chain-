"""Unit tests for Phase 3 Structural Resilience synthetic redundancy topologies."""

import unittest

import networkx as nx

from sccs.simulation.disruption_simulator import DisruptionSimulator


def _make_node(G: nx.DiGraph, node_id: str, name: str, sector: str = "tech", country: str = "USA") -> None:
    G.add_node(node_id, name=name, sector=sector, country=country, segment="test")


class TestSyntheticResilienceScenarios(unittest.TestCase):
    """Verify exact BFS depth, scenario removal, and affected-set supplier classification."""

    def _assert_graph_unchanged(self, G: nx.DiGraph, expected_nodes: set, expected_edges: set) -> None:
        self.assertEqual(G.number_of_nodes(), len(expected_nodes))
        self.assertEqual(G.number_of_edges(), len(expected_edges))
        self.assertEqual(set(G.nodes()), expected_nodes)
        self.assertEqual(set(G.edges()), expected_edges)

    def test_direct_customer_with_two_suppliers(self):
        G = nx.DiGraph()
        _make_node(G, "s", "Supplier S")
        _make_node(G, "u", "Unaffected U")
        _make_node(G, "c", "Customer C")
        G.add_edge("s", "c")
        G.add_edge("u", "c")

        orig_nodes, orig_edges = set(G.nodes()), set(G.edges())
        res = DisruptionSimulator(G).run_simulation("s")
        self._assert_graph_unchanged(G, orig_nodes, orig_edges)
        self.assertTrue(res["scenario_graph_removed_target"])

        row = res["exposed_df"].set_index("company_id").loc["c"]
        self.assertEqual(int(row["cascade_depth"]), 1)
        self.assertTrue(bool(row["is_direct_customer"]))
        self.assertEqual(int(row["total_recorded_suppliers"]), 2)
        self.assertEqual(int(row["suppliers_in_affected_set_count"]), 1)
        self.assertEqual(int(row["unaffected_suppliers_count"]), 1)
        self.assertTrue(bool(row["has_unaffected_recorded_supplier"]))
        self.assertEqual(row["resilience_classification"], "Has Unaffected Recorded Supplier")
        self.assertEqual(row["unaffected_suppliers_list"], "Unaffected U")

    def test_indirect_customer_only_supplier_in_affected_set(self):
        G = nx.DiGraph()
        _make_node(G, "s", "Supplier S")
        _make_node(G, "a", "Tier1 A")
        _make_node(G, "b", "Tier2 B")
        G.add_edge("s", "a")
        G.add_edge("a", "b")

        orig_nodes, orig_edges = set(G.nodes()), set(G.edges())
        res = DisruptionSimulator(G).run_simulation("s")
        self._assert_graph_unchanged(G, orig_nodes, orig_edges)
        self.assertTrue(res["scenario_graph_removed_target"])

        df = res["exposed_df"].set_index("company_id")
        row_b = df.loc["b"]
        self.assertEqual(int(row_b["cascade_depth"]), 2)
        self.assertFalse(bool(row_b["is_direct_customer"]))
        self.assertEqual(int(row_b["total_recorded_suppliers"]), 1)
        self.assertEqual(int(row_b["suppliers_in_affected_set_count"]), 1)
        self.assertEqual(int(row_b["unaffected_suppliers_count"]), 0)
        self.assertFalse(bool(row_b["has_unaffected_recorded_supplier"]))
        self.assertFalse(bool(row_b["has_alternative_suppliers"]))
        self.assertEqual(row_b["resilience_classification"], "No Unaffected Recorded Supplier")

        self.assertEqual(res["total_direct_customers"], 1)
        self.assertEqual(res["total_indirect_companies"], 1)
        self.assertEqual(res["total_downstream_reachable"], 2)
        self.assertEqual(res["companies_with_unaffected_suppliers"], 0)
        self.assertEqual(res["companies_without_unaffected_suppliers"], 2)
        self.assertEqual(res["structural_resilience_percentage"], 0.0)

    def test_indirect_customer_with_unaffected_supplier(self):
        G = nx.DiGraph()
        _make_node(G, "s", "Supplier S")
        _make_node(G, "a", "Tier1 A")
        _make_node(G, "b", "Tier2 B")
        _make_node(G, "u", "Unaffected U")
        G.add_edge("s", "a")
        G.add_edge("a", "b")
        G.add_edge("u", "b")

        orig_nodes, orig_edges = set(G.nodes()), set(G.edges())
        res = DisruptionSimulator(G).run_simulation("s")
        self._assert_graph_unchanged(G, orig_nodes, orig_edges)

        df = res["exposed_df"].set_index("company_id")
        row_b = df.loc["b"]
        self.assertEqual(int(row_b["cascade_depth"]), 2)
        self.assertFalse(bool(row_b["is_direct_customer"]))
        self.assertEqual(int(row_b["total_recorded_suppliers"]), 2)
        self.assertEqual(int(row_b["suppliers_in_affected_set_count"]), 1)
        self.assertEqual(int(row_b["unaffected_suppliers_count"]), 1)
        self.assertTrue(bool(row_b["has_unaffected_recorded_supplier"]))
        self.assertEqual(row_b["resilience_classification"], "Has Unaffected Recorded Supplier")
        self.assertEqual(row_b["unaffected_suppliers_list"], "Unaffected U")

        self.assertEqual(res["companies_with_unaffected_suppliers"], 1)
        self.assertEqual(res["companies_without_unaffected_suppliers"], 1)
        self.assertEqual(res["structural_resilience_percentage"], 50.0)

    def test_customer_with_multiple_suppliers_all_inside_affected_set(self):
        G = nx.DiGraph()
        _make_node(G, "s", "Supplier S")
        _make_node(G, "a", "Tier1 A")
        _make_node(G, "b", "Tier1 B")
        _make_node(G, "c", "Tier2 C")
        G.add_edge("s", "a")
        G.add_edge("s", "b")
        G.add_edge("a", "c")
        G.add_edge("b", "c")

        orig_nodes, orig_edges = set(G.nodes()), set(G.edges())
        res = DisruptionSimulator(G).run_simulation("s")
        self._assert_graph_unchanged(G, orig_nodes, orig_edges)

        df = res["exposed_df"].set_index("company_id")
        row_c = df.loc["c"]
        self.assertEqual(int(row_c["cascade_depth"]), 2)
        self.assertEqual(int(row_c["total_recorded_suppliers"]), 2)
        self.assertEqual(int(row_c["suppliers_in_affected_set_count"]), 2)
        self.assertEqual(int(row_c["unaffected_suppliers_count"]), 0)
        self.assertFalse(bool(row_c["has_unaffected_recorded_supplier"]))
        self.assertEqual(row_c["resilience_classification"], "No Unaffected Recorded Supplier")
        self.assertEqual(row_c["unaffected_suppliers_list"], "None")


if __name__ == "__main__":
    unittest.main(verbosity=2)
