"""Pydantic schemas for network summary and graph serialization."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class NetworkSummaryData(BaseModel):
    """Global topological statistics for the SCCS directed network."""

    total_nodes: int
    total_edges: int
    is_directed: bool = True
    relationship_direction: str = "supplier_id -> customer_id"
    network_density: float
    average_in_degree: float
    average_out_degree: float
    is_dag: bool
    number_of_weakly_connected_components: int
    number_of_strongly_connected_components: int
    size_of_largest_weakly_connected_component: int
    number_of_isolated_companies: int
    number_of_source_nodes: int
    number_of_sink_nodes: int
    weakly_connected_component_size_distribution: Dict[str, int] = Field(default_factory=dict)
    top_10_betweenness_centrality: List[Dict[str, Any]] = Field(default_factory=list)
    top_10_out_degree: List[Dict[str, Any]] = Field(default_factory=list)
    top_10_in_degree: List[Dict[str, Any]] = Field(default_factory=list)


class GraphNodeItem(BaseModel):
    """Serialized graph node containing recorded dataset attributes and optional risk scores."""

    company_id: str
    company_name: str
    country: Optional[str] = None
    sector: Optional[str] = None
    segment: Optional[str] = None
    in_degree: int
    out_degree: int
    total_degree: int
    betweenness_centrality: Optional[float] = None
    criticality_score: Optional[float] = None
    criticality_category: Optional[str] = None
    vulnerability_score: Optional[float] = None
    vulnerability_category: Optional[str] = None


class GraphEdgeItem(BaseModel):
    """Serialized directed supply dependency edge."""

    source_company_id: str
    target_company_id: str
    relationship_direction: str = "supplier_to_customer"


class NetworkGraphData(BaseModel):
    """Subgraph/full graph payload formatted for interactive frontend visualization."""

    nodes: List[GraphNodeItem]
    edges: List[GraphEdgeItem]
    total_graph_nodes: int
    total_graph_edges: int
    returned_nodes: int
    returned_edges: int
