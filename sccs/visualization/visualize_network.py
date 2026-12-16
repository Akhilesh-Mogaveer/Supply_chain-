import pandas as pd
import networkx as nx
import matplotlib.pyplot as plt

from sccs.utils.paths import resolve_processed_data_paths


def main() -> None:
    """Build and display the baseline supply chain network visualization."""
    comp_csv, rel_csv = resolve_processed_data_paths()
    companies = pd.read_csv(comp_csv)
    relations = pd.read_csv(rel_csv)

    G = nx.DiGraph()
    for _, company in companies.iterrows():
        G.add_node(company["id"], name=company["name"])

    for _, relation in relations.iterrows():
        G.add_edge(relation["supplier_id"], relation["customer_id"])

    in_degree = dict(G.in_degree())
    out_degree = dict(G.out_degree())
    out_centrality = nx.out_degree_centrality(G)
    company_names = nx.get_node_attributes(G, "name")

    degree_data = [
        {
            "Company ID": company_id,
            "Company Name": company_names.get(company_id, "Unknown"),
            "In-Degree": in_degree[company_id],
            "Out-Degree": out_degree[company_id],
            "Out-Degree Centrality": out_centrality[company_id],
        }
        for company_id in G.nodes()
    ]
    degree_df = pd.DataFrame(degree_data).sort_values(by="Out-Degree", ascending=False)

    print("\n========== TOP 10 COMPANIES BY OUT-DEGREE ==========")
    print(degree_df.head(10).to_string(index=False))

    print("\n========== NETWORK INFORMATION ==========")
    print("Total Companies (Nodes):", G.number_of_nodes())
    print("Total Relationships (Edges):", G.number_of_edges())

    positions = nx.spring_layout(G, seed=42)
    nx.draw_networkx_nodes(G, positions, node_size=35, node_color="skyblue")
    nx.draw_networkx_edges(G, positions, edge_color="gray", arrows=True, arrowsize=5, width=0.5)
    plt.title("Supply Chain Network")
    plt.axis("off")
    plt.show()


if __name__ == "__main__":
    main()
