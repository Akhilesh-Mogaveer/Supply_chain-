"""Unit tests for Phase 4 Multiple Simultaneous Supplier Disruption Simulation."""

import unittest

import networkx as nx

from sccs.simulation.disruption_simulator import DisruptionSimulator


def _add_firm(G: nx.DiGraph, cid: str, name: str, sector: str = "tech", country: str = "USA") -> None:
    G.add_node(cid, name=name, sector=sector, country=country, segment="test")


class TestMultiDisruptionSynthetic(unittest.TestCase):
    """Verify multi-supplier algorithms on controlled synthetic networks."""

    def _assert_graph_unchanged(self, G: nx.DiGraph, orig_nodes: set, orig_edges: set) -> None:
        self.assertEqual(G.number_of_nodes(), len(orig_nodes))
        self.assertEqual(G.number_of_edges(), len(orig_edges))
        self.assertEqual(set(G.nodes()), orig_nodes)
        self.assertEqual(set(G.edges()), orig_edges)

    def test_1_separate_downstream_networks(self):
        G = nx.DiGraph()
        for cid, nm in [("s1", "S1"), ("s2", "S2"), ("a", "A"), ("b", "B"), ("c", "C"), ("d", "D")]:
            _add_firm(G, cid, nm)
        G.add_edges_from([("s1", "a"), ("a", "b"), ("s2", "c"), ("c", "d")])

        orig_nodes, orig_edges = set(G.nodes()), set(G.edges())
        res = DisruptionSimulator(G).run_multi_simulation(["s1", "s2"])
        self._assert_graph_unchanged(G, orig_nodes, orig_edges)

        self.assertTrue(res["scenario_graph_removed_all_targets"])
        self.assertEqual(res["total_unique_exposed"], 4)
        self.assertEqual(res["sum_of_individual_exposures"], 4)
        self.assertEqual(res["double_counting_avoided"], 0)
        self.assertEqual(res["overlapping_exposed_companies_count"], 0)
        self.assertEqual(res["unique_source_exposed_companies_count"], 4)
        self.assertEqual(res["total_direct_customers"], 2)
        self.assertEqual(res["total_indirect_companies"], 2)
        self.assertEqual(res["maximum_cascade_depth"], 2)
        self.assertEqual(res["companies_with_unaffected_suppliers"], 0)
        self.assertEqual(res["companies_without_unaffected_suppliers"], 4)

    def test_2_and_9_overlapping_networks_no_double_counting(self):
        G = nx.DiGraph()
        for cid, nm in [("s1", "S1"), ("s2", "S2"), ("u", "U"), ("a", "A"), ("b", "B"), ("c", "C")]:
            _add_firm(G, cid, nm)
        G.add_edges_from([("s1", "a"), ("s2", "a"), ("a", "b"), ("s2", "c"), ("u", "b")])

        orig_nodes, orig_edges = set(G.nodes()), set(G.edges())
        res = DisruptionSimulator(G).run_multi_simulation(["s1", "s2"])
        self._assert_graph_unchanged(G, orig_nodes, orig_edges)

        self.assertEqual(res["sum_of_individual_exposures"], 5)
        self.assertEqual(res["total_unique_exposed"], 3)
        self.assertEqual(res["double_counting_avoided"], 2)
        self.assertEqual(res["overlapping_exposed_companies_count"], 2)
        self.assertEqual(res["unique_source_exposed_companies_count"], 1)

        df = res["exposed_df"].set_index("company_id")
        self.assertEqual(int(df.loc["a", "disrupting_sources_count"]), 2)
        self.assertTrue(bool(df.loc["a", "is_overlapping_exposure"]))
        self.assertEqual(df.loc["a", "resilience_classification"], "No Unaffected Recorded Supplier")

        self.assertEqual(int(df.loc["b", "disrupting_sources_count"]), 2)
        self.assertEqual(int(df.loc["b", "unaffected_suppliers_count"]), 1)
        self.assertEqual(df.loc["b", "resilience_classification"], "Has Unaffected Recorded Supplier")

        self.assertEqual(int(df.loc["c", "disrupting_sources_count"]), 1)
        self.assertFalse(bool(df.loc["c", "is_overlapping_exposure"]))

    def test_3_three_simultaneous_disruptions_and_target_downstream(self):
        G = nx.DiGraph()
        for cid, nm in [("s1", "S1"), ("s2", "S2"), ("s3", "S3"), ("x", "X"), ("y", "Y"), ("z", "Z")]:
            _add_firm(G, cid, nm)
        G.add_edges_from([("s1", "s2"), ("s1", "x"), ("s2", "x"), ("s3", "x"), ("s2", "y"), ("s3", "z"), ("z", "y")])

        orig_nodes, orig_edges = set(G.nodes()), set(G.edges())
        res = DisruptionSimulator(G).run_multi_simulation(["s1", "s2", "s3"])
        self._assert_graph_unchanged(G, orig_nodes, orig_edges)

        self.assertEqual(res["num_disrupted_suppliers"], 3)
        self.assertEqual(res["total_unique_exposed"], 3)
        self.assertEqual(res["disrupted_targets_also_downstream"], ["s2"])

        df = res["exposed_df"].set_index("company_id")
        self.assertEqual(int(df.loc["x", "disrupting_sources_count"]), 3)
        self.assertEqual(int(df.loc["y", "disrupting_sources_count"]), 3)
        self.assertEqual(int(df.loc["y", "min_cascade_depth"]), 1)
        self.assertTrue(bool(df.loc["y", "is_direct_customer"]))
        self.assertEqual(int(df.loc["z", "disrupting_sources_count"]), 1)

    def test_4_invalid_supplier_ids(self):
        G = nx.DiGraph()
        _add_firm(G, "s1", "Supplier 1")
        sim = DisruptionSimulator(G)

        with self.assertRaises(KeyError):
            sim.run_multi_simulation(["does_not_exist"])
        with self.assertRaises(KeyError):
            sim.run_multi_simulation(["s1", "does_not_exist"])
        with self.assertRaises(ValueError):
            sim.run_multi_simulation(["s1", "   "])
        with self.assertRaises(ValueError):
            sim.run_multi_simulation(["s1", 123])  # type: ignore[list-item]

    def test_5_duplicate_supplier_ids(self):
        G = nx.DiGraph()
        _add_firm(G, "amzn", "Amazon")
        _add_firm(G, "msft", "Microsoft")
        sim = DisruptionSimulator(G)

        with self.assertRaises(ValueError):
            sim.run_multi_simulation(["amzn", "amzn"])
        with self.assertRaises(ValueError):
            sim.run_multi_simulation(["amzn", "Amazon"])

    def test_6_empty_disruption_input(self):
        G = nx.DiGraph()
        _add_firm(G, "s1", "Supplier 1")
        sim = DisruptionSimulator(G)

        with self.assertRaises(ValueError):
            sim.run_multi_simulation([])
        with self.assertRaises(ValueError):
            sim.run_multi_simulation(None)  # type: ignore[arg-type]
        with self.assertRaises(TypeError):
            sim.run_multi_simulation("s1")  # type: ignore[arg-type]

    def test_7_no_disruption_impact_sinks_and_isolates(self):
        G = nx.DiGraph()
        _add_firm(G, "u", "Upstream U")
        _add_firm(G, "sink1", "Sink 1")
        _add_firm(G, "iso", "Isolated")
        G.add_edge("u", "sink1")

        orig_nodes, orig_edges = set(G.nodes()), set(G.edges())
        res = DisruptionSimulator(G).run_multi_simulation(["sink1", "iso"])
        self._assert_graph_unchanged(G, orig_nodes, orig_edges)

        self.assertEqual(res["total_unique_exposed"], 0)
        self.assertEqual(res["total_direct_customers"], 0)
        self.assertEqual(res["total_indirect_companies"], 0)
        self.assertEqual(res["maximum_cascade_depth"], 0)
        self.assertEqual(res["overlapping_exposed_companies_count"], 0)
        self.assertEqual(res["structural_resilience_percentage"], 0.0)
        self.assertTrue(res["exposed_df"].empty)

    def test_8_and_10_cascade_depth_and_immutability(self):
        G = nx.DiGraph()
        for cid, nm in [("s1", "S1"), ("s2", "S2"), ("a", "A"), ("b", "B"), ("c", "C")]:
            _add_firm(G, cid, nm)
        G.add_edges_from([("s1", "a"), ("a", "b"), ("b", "c"), ("s2", "b")])

        orig_nodes, orig_edges = set(G.nodes()), set(G.edges())
        res = DisruptionSimulator(G).run_multi_simulation(["s1", "s2"])
        self._assert_graph_unchanged(G, orig_nodes, orig_edges)

        df = res["exposed_df"].set_index("company_id")
        self.assertEqual(int(df.loc["a", "min_cascade_depth"]), 1)
        self.assertEqual(int(df.loc["b", "min_cascade_depth"]), 1)
        self.assertEqual(int(df.loc["c", "min_cascade_depth"]), 2)
        self.assertEqual(res["maximum_cascade_depth"], 2)
        self.assertEqual(res["total_direct_customers"], 2)
        self.assertEqual(res["total_indirect_companies"], 1)

    def test_single_supplier_backward_compatibility(self):
        G = nx.DiGraph()
        for cid, nm in [("s", "S"), ("u", "U"), ("a", "A"), ("b", "B")]:
            _add_firm(G, cid, nm)
        G.add_edges_from([("s", "a"), ("a", "b"), ("u", "b")])

        single_res = DisruptionSimulator(G).run_simulation("s")
        self.assertEqual(single_res["target_company_id"], "s")
        self.assertEqual(single_res["total_downstream_reachable"], 2)
        self.assertEqual(single_res["total_direct_customers"], 1)
        self.assertEqual(single_res["total_indirect_companies"], 1)
        self.assertEqual(single_res["companies_with_unaffected_suppliers"], 1)
        self.assertEqual(single_res["companies_without_unaffected_suppliers"], 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
