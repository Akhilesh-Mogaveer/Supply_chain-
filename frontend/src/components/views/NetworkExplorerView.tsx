import { useEffect, useMemo, useState } from "react";
import { Globe2, Maximize2, Minimize2, Search } from "lucide-react";
import { sccsApi } from "../../api/client";
import { SUPPLYSIGHT_ASSETS } from "../../constants/assets";
import type {
  CompanySummaryItem,
  GraphEdgeItem,
  GraphNodeItem,
  NetworkSummaryData,
} from "../../types/sccs";
import { CompanyInspectorDrawer } from "../common/CompanyInspectorDrawer";
import { StatusBadge } from "../common/StatusBadge";
import { NetworkGraphCanvas } from "../network/NetworkGraphCanvas";
import { NetworkInsightsPanel } from "../network/NetworkInsightsPanel";
import { NetworkOverviewPanel } from "../network/NetworkOverviewPanel";

interface NetworkExplorerViewProps {
  selectedCompanyId: string | null;
  onSelectCompany: (companyId: string | null) => void;
  onSimulateCompany: (companyId: string) => void;
  summary?: NetworkSummaryData | null;
  refreshTick?: number;
  onDataRefreshed?: (ts: Date) => void;
}

const DIRECTORY_PAGE_SIZE = 10;

export function NetworkExplorerView({
  selectedCompanyId,
  onSelectCompany,
  onSimulateCompany,
  summary: externalSummary,
  refreshTick = 0,
  onDataRefreshed,
}: NetworkExplorerViewProps) {
  const [internalSummary, setInternalSummary] = useState<NetworkSummaryData | null>(null);
  const [nodes, setNodes] = useState<GraphNodeItem[]>([]);
  const [edges, setEdges] = useState<GraphEdgeItem[]>([]);
  const [graphTotals, setGraphTotals] = useState<{ nodes: number; edges: number } | null>(null);
  const [companies, setCompanies] = useState<CompanySummaryItem[]>([]);
  const [search, setSearch] = useState("");
  const [sector, setSector] = useState("");
  const [sortBy, setSortBy] = useState("supplier_criticality_score");
  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [graphExpanded, setGraphExpanded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const summary = externalSummary !== undefined ? externalSummary : internalSummary;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const graphPromise = sccsApi.getNetworkGraph({ include_scores: true }, controller.signal);

    graphPromise
      .then((graphRes) => {
        if (!active) return;
        const data = graphRes.data;
        setNodes(data?.nodes ?? []);
        setEdges(data?.edges ?? []);
        if (data) {
          setGraphTotals({
            nodes: data.total_graph_nodes ?? data.nodes.length,
            edges: data.total_graph_edges ?? data.edges.length,
          });
        }
        setLoading(false);
        onDataRefreshed?.(new Date());
      })
      .catch((err: unknown) => {
        if (!active || (err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load network graph.");
        setLoading(false);
      });

    if (externalSummary === undefined) {
      void sccsApi
        .getNetworkSummary(controller.signal)
        .then((sumRes) => {
          if (!active) return;
          setInternalSummary(sumRes.data);
        })
        .catch(() => {
          // Optional fallback summary stays null if unavailable
        });
    }

    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshTick, externalSummary, onDataRefreshed]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    sccsApi
      .getCompanies(
        {
          search: search.trim() || undefined,
          sector: sector || undefined,
          sort_by: sortBy,
          sort_order: sortBy === "company_name" ? "asc" : "desc",
          page,
          page_size: DIRECTORY_PAGE_SIZE,
        },
        controller.signal
      )
      .then((compRes) => {
        if (!active) return;
        const rows = (compRes.data ?? []).slice(0, DIRECTORY_PAGE_SIZE);
        setCompanies(rows);
        const pag = compRes.meta.pagination;
        const nextTotal = pag?.total_items ?? rows.length;
        const nextTotalPages =
          pag?.total_pages ?? Math.max(1, Math.ceil(nextTotal / DIRECTORY_PAGE_SIZE));
        setTotalItems(nextTotal);
        setTotalPages(nextTotalPages);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active || (err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load company directory.");
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [search, sector, sortBy, page, refreshTick]);

  useEffect(() => {
    if (!graphExpanded || typeof window === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setGraphExpanded(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [graphExpanded]);

  const sectors = useMemo(() => {
    const set = new Set<string>();
    for (const n of nodes) {
      if (n.sector) set.add(n.sector);
    }
    return Array.from(set).sort();
  }, [nodes]);

  const highlightIds = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q && !sector) return null;
    const set = new Set<string>();
    for (const n of nodes) {
      const matchSector = !sector || n.sector === sector;
      const matchSearch =
        !q ||
        n.company_id.toLowerCase().includes(q) ||
        n.company_name.toLowerCase().includes(q);
      if (matchSector && matchSearch) {
        set.add(n.company_id);
      }
    }
    return set;
  }, [nodes, search, sector]);

  const selectedGraphNode = useMemo(() => {
    if (!selectedCompanyId) return null;
    return nodes.find((n) => n.company_id === selectedCompanyId) ?? null;
  }, [nodes, selectedCompanyId]);

  const displayedNodeCount = graphTotals?.nodes ?? nodes.length;
  const displayedEdgeCount = graphTotals?.edges ?? edges.length;

  const renderGraphLegend = () => (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5B84B]/25 pt-3 text-xs text-[#879AB8]">
      <div className="flex flex-wrap gap-4">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
          Critical supplier
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
          High / outgoing edge
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
          Moderate / incoming edge
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          Low criticality
        </span>
      </div>

      {selectedCompanyId ? (
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className="text-[#E5B84B]">
            Focused: {selectedGraphNode?.company_name ?? selectedCompanyId}
          </span>
          <button
            type="button"
            onClick={() => onSelectCompany(null)}
            className="executive-control-gold rounded px-2 py-0.5 text-[11px] text-[#F8F4EA] hover:text-[#F5D77F]"
          >
            Clear selection
          </button>
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="flex flex-col gap-4 text-[#F8F4EA]">
      {/* SECTION C — COMPACT SEARCH & FILTERING TOOLBAR */}
      <section
        aria-label="Network Filter Bar"
        className="executive-panel executive-panel-gold rounded-xl px-4 py-3 sm:px-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <label htmlFor="net-search" className="sr-only">
              Search companies by name or ID
            </label>
            <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
              <Search
                size={15}
                strokeWidth={1.6}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#E5B84B]"
              />
              <input
                id="net-search"
                className="executive-control-gold h-9 w-full rounded-lg pl-9 pr-3 text-xs text-[#F8F4EA] placeholder:text-[#7D92B2] focus:outline-none"
                placeholder="Search companies (e.g. Nvidia, TSMC, Amazon)..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <label htmlFor="net-sector" className="sr-only">
              Filter by sector
            </label>
            <select
              id="net-sector"
              value={sector}
              onChange={(e) => {
                setSector(e.target.value);
                setPage(1);
              }}
              className="executive-control-gold h-9 rounded-lg px-3 text-xs text-[#F8F4EA] focus:outline-none"
            >
              <option value="">All sectors ({sectors.length})</option>
              {sectors.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>

            <label htmlFor="net-sort" className="sr-only">
              Sort company directory
            </label>
            <select
              id="net-sort"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="executive-control-gold h-9 rounded-lg px-3 text-xs text-[#F8F4EA] focus:outline-none"
            >
              <option value="supplier_criticality_score">Sort by: Criticality</option>
              <option value="structural_vulnerability_score">Sort by: Vulnerability</option>
              <option value="betweenness_centrality">Sort by: Betweenness</option>
              <option value="out_degree">Sort by: Customers</option>
              <option value="in_degree">Sort by: Suppliers</option>
              <option value="company_name">Sort by: Name</option>
            </select>

            {highlightIds ? (
              <span className="rounded-md border border-[#E5B84B]/55 bg-[#E5B84B]/14 px-2 py-1 font-mono text-[11px] text-[#F5D77F]">
                {highlightIds.size} highlighted
              </span>
            ) : null}
          </div>

          <div className="shrink-0 font-mono text-xs tabular-nums text-[#F5D77F]">
            {displayedNodeCount} nodes · {displayedEdgeCount} directed edges
          </div>
        </div>
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs text-rose-200"
        >
          {error}
        </div>
      ) : null}

      {/* SECTION 4, 5, 6 — MAIN TOPOLOGY CANVAS + RIGHT OVERVIEW / INSIGHTS RAIL */}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_370px]">
        {/* MAIN DIRECTED SUPPLY-CHAIN TOPOLOGY */}
        <section
          aria-label="Interactive Directed Graph Canvas"
          className="executive-panel executive-panel-gold-bright relative flex flex-col gap-3 overflow-hidden rounded-xl p-4 sm:p-5"
        >
          <div
            aria-hidden="true"
            data-testid="topology-panel-bg"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `url(${SUPPLYSIGHT_ASSETS.network.globalBackground})`,
              backgroundSize: "cover",
              backgroundPosition: "center center",
              backgroundRepeat: "no-repeat",
              opacity: 0.30,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(6,15,31,0.84) 0%, rgba(5,12,24,0.68) 52%, rgba(4,10,21,0.90) 100%)",
            }}
          />

          <header className="relative z-10 flex flex-wrap items-start justify-between gap-3 border-b border-[#E5B84B]/25 pb-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Globe2 size={15} className="shrink-0 text-[#E5B84B]" aria-hidden="true" />
                <h2 className="font-industrial m-0 text-sm font-semibold tracking-[0.02em] text-[#F8F4EA] sm:text-base">
                  Directed Supply-Chain Topology (SUPPLIER_ID &rarr; CUSTOMER_ID)
                </h2>
              </div>
              <p className="mt-1 mb-0 text-xs text-[#879AB8]">
                Drag to pan, scroll to zoom, select a node to inspect upstream and downstream
                relationships
              </p>
            </div>

            <button
              type="button"
              onClick={() => setGraphExpanded(true)}
              aria-label="Expand directed supply-chain topology modal"
              title="Expand network graph"
              className="executive-control-gold grid h-8 w-8 shrink-0 place-items-center rounded-md text-[#E5B84B] hover:text-[#F5D77F]"
            >
              <Maximize2 size={14} aria-hidden="true" />
            </button>
          </header>

          <div className="relative z-10">
            {loading && nodes.length === 0 ? (
              <div className="h-[510px] animate-pulse rounded-lg border border-[#E5B84B]/25 bg-[#050C18]" />
            ) : (
              <NetworkGraphCanvas
                nodes={nodes}
                edges={edges}
                selectedCompanyId={selectedCompanyId}
                onSelectCompany={(id) => onSelectCompany(id)}
                highlightIds={highlightIds}
                height={510}
                variant="executive"
                transparentBackground
              />
            )}
          </div>

          <div className="relative z-10">{renderGraphLegend()}</div>
        </section>

        {/* RIGHT ANALYTICAL RAIL: SELECTED INSPECTOR + NETWORK OVERVIEW + NETWORK INSIGHTS */}
        <div className="flex flex-col gap-4">
          {selectedCompanyId ? (
            <CompanyInspectorDrawer
              companyId={selectedCompanyId}
              onClose={() => onSelectCompany(null)}
              onSelectCompany={(id) => onSelectCompany(id)}
              onSimulateCompany={onSimulateCompany}
            />
          ) : null}

          <NetworkOverviewPanel
            summary={summary}
            fallbackNodes={displayedNodeCount}
            fallbackEdges={displayedEdgeCount}
          />

          <NetworkInsightsPanel summary={summary} />
        </div>
      </div>

      {/* SECTION 7 — FULL-WIDTH COMPANY DIRECTORY & ADJACENCY INDEX */}
      <section
        aria-label="Company Directory & Adjacency Index"
        className="executive-panel executive-panel-gold-bright flex flex-col gap-3 rounded-xl p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5B84B]/25 pb-3">
          <div>
            <h2 className="font-industrial m-0 text-sm font-semibold tracking-[0.02em] text-[#F8F4EA] sm:text-base">
              Company Directory &amp; Adjacency Index
            </h2>
            <p className="mt-0.5 mb-0 text-xs text-[#879AB8]">
              {totalItems > 0
                ? `Showing ${(page - 1) * DIRECTORY_PAGE_SIZE + 1}–${Math.min(
                    page * DIRECTORY_PAGE_SIZE,
                    totalItems
                  )} of ${totalItems} companies`
                : "0 matching companies"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="executive-control-gold h-8 rounded-lg px-3 text-xs font-medium text-[#DDE6F3] hover:text-[#F5D77F] disabled:opacity-40"
            >
              Previous
            </button>
            <span className="rounded-md border border-[#E5B84B]/35 bg-[#061020] px-2.5 py-1 font-mono text-xs tabular-nums text-[#F5D77F]">
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="executive-control-gold h-8 rounded-lg px-3 text-xs font-medium text-[#DDE6F3] hover:text-[#F5D77F] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#E5B84B]/25 bg-[#050C18]/85 shadow-[inset_0_1px_0_rgba(245,215,127,0.10)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5B84B]/25 bg-[#071326] text-[11px] font-semibold tracking-wide text-[#F5D77F]">
                <th className="px-3.5 py-2.5">Company</th>
                <th className="px-3.5 py-2.5">ID</th>
                <th className="px-3.5 py-2.5">Sector / Country</th>
                <th className="px-3.5 py-2.5">Structural Role</th>
                <th className="px-3.5 py-2.5 text-right">Suppliers</th>
                <th className="px-3.5 py-2.5 text-right">Customers</th>
                <th className="px-3.5 py-2.5">Criticality</th>
                <th className="px-3.5 py-2.5 text-right">Vulnerability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A335C]/75">
              {companies.map((c) => {
                const isSelected = selectedCompanyId === c.company_id;
                return (
                  <tr
                    key={c.company_id}
                    className={
                      isSelected
                        ? "bg-[#E5B84B]/14"
                        : "transition-colors hover:bg-[#E5B84B]/[0.06]"
                    }
                  >
                    <td className="px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectCompany(c.company_id)}
                        className="text-left font-medium text-[#F8F4EA] underline decoration-[#284C85] underline-offset-4 transition-colors hover:text-[#E5B84B] hover:decoration-[#E5B84B]"
                      >
                        {c.company_name}
                      </button>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[#879AB8]">{c.company_id}</td>
                    <td className="px-3.5 py-2.5 text-[#C9D3E5]">
                      {c.sector ?? "—"} · {c.country ?? "—"}
                    </td>
                    <td className="px-3.5 py-2.5 text-[#DDE6F3]">{c.structural_role ?? "—"}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#F8F4EA]">
                      {c.in_degree}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#F8F4EA]">
                      {c.out_degree}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono tabular-nums text-[#F8F4EA] whitespace-nowrap">
                      <span className="mr-2">
                        {c.supplier_criticality_score?.toFixed(2) ?? "0.00"}
                      </span>
                      {c.criticality_category ? (
                        <StatusBadge label={c.criticality_category} showIcon={false} />
                      ) : null}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#C9D3E5]">
                      {c.structural_vulnerability_score?.toFixed(2) ?? "0.00"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* EXPANDED FULL-SCREEN TOPOLOGY MODAL */}
      {graphExpanded ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded Directed Supply-Chain Topology"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#020710]/85 p-4 backdrop-blur-md"
        >
          <div className="executive-panel executive-panel-gold flex max-h-[92vh] w-full max-w-6xl flex-col gap-3 rounded-xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 border-b border-[#1A335C] pb-3">
              <div className="flex items-center gap-2">
                <Globe2 size={16} className="text-[#E5B84B]" aria-hidden="true" />
                <h2 className="font-industrial m-0 text-sm font-semibold text-[#F8F4EA] sm:text-base">
                  Directed Supply-Chain Topology — Expanded View
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGraphExpanded(false)}
                aria-label="Close expanded topology modal"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#284C85] bg-[#061020] px-2.5 text-xs font-medium text-[#F8F4EA] hover:border-[#E5B84B]"
              >
                <Minimize2 size={13} aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>

            <NetworkGraphCanvas
              nodes={nodes}
              edges={edges}
              selectedCompanyId={selectedCompanyId}
              onSelectCompany={(id) => onSelectCompany(id)}
              highlightIds={highlightIds}
              height={560}
              variant="executive"
            />

            {renderGraphLegend()}
          </div>
        </div>
      ) : null}
    </div>
  );
}
