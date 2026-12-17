import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { sccsApi } from "../../api/client";
import type { CompanySummaryItem, GraphEdgeItem, GraphNodeItem } from "../../types/sccs";
import { CompanyInspectorDrawer } from "../common/CompanyInspectorDrawer";
import { StatusBadge } from "../common/StatusBadge";
import { NetworkGraphCanvas } from "../network/NetworkGraphCanvas";

interface NetworkExplorerViewProps {
  selectedCompanyId: string | null;
  onSelectCompany: (companyId: string | null) => void;
  onSimulateCompany: (companyId: string) => void;
}

export function NetworkExplorerView({
  selectedCompanyId,
  onSelectCompany,
  onSimulateCompany,
}: NetworkExplorerViewProps) {
  const [nodes, setNodes] = useState<GraphNodeItem[]>([]);
  const [edges, setEdges] = useState<GraphEdgeItem[]>([]);
  const [companies, setCompanies] = useState<CompanySummaryItem[]>([]);
  const [search, setSearch] = useState("");
  const [sector, setSector] = useState("");
  const [sortBy, setSortBy] = useState("supplier_criticality_score");
  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    Promise.all([
      sccsApi.getNetworkGraph({ include_scores: true }, controller.signal),
      sccsApi.getCompanies(
        {
          search: search.trim() || undefined,
          sector: sector || undefined,
          sort_by: sortBy,
          sort_order: sortBy === "company_name" ? "asc" : "desc",
          page,
          page_size: 20,
        },
        controller.signal
      ),
    ])
      .then(([graphRes, compRes]) => {
        if (!active) return;
        setNodes(graphRes.data?.nodes ?? []);
        setEdges(graphRes.data?.edges ?? []);
        setCompanies(compRes.data ?? []);
        const pag = compRes.meta.pagination;
        setTotalItems(pag?.total_items ?? 0);
        setTotalPages(pag?.total_pages ?? 1);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active || (err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load network graph.");
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [search, sector, sortBy, page]);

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

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Network Filter Bar" className="rounded-xl border border-seam bg-carbon p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="net-search" className="sr-only">
              Search companies by name or ID
            </label>
            <div className="relative">
              <Search
                size={14}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8B9BB4]"
              />
              <input
                id="net-search"
                className="min-h-9 min-w-60 rounded-md border border-seam-strong bg-basalt pl-8 pr-3 text-xs text-slate-100 placeholder:text-[#8B9BB4]"
                placeholder="Filter by ID or company name..."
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
              className="min-h-9 rounded-md border border-seam-strong bg-basalt px-3 text-xs text-slate-100"
            >
              <option value="">All Sectors ({sectors.length})</option>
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
              className="min-h-9 rounded-md border border-seam-strong bg-basalt px-3 text-xs text-slate-100"
            >
              <option value="supplier_criticality_score">Sort: Criticality Score</option>
              <option value="structural_vulnerability_score">Sort: Vulnerability Score</option>
              <option value="betweenness_centrality">Sort: Betweenness</option>
              <option value="out_degree">Sort: Customers (Out-Degree)</option>
              <option value="in_degree">Sort: Suppliers (In-Degree)</option>
              <option value="company_name">Sort: Name (A–Z)</option>
            </select>
          </div>

          <span className="rounded-full border border-teal-400/35 bg-teal-400/12 px-3 py-1 font-mono text-xs text-teal-200">
            {nodes.length} nodes • {edges.length} directed edges
          </span>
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

      <div className={selectedCompanyId ? "grid gap-4 lg:grid-cols-[1fr_360px]" : ""}>
        <section
          aria-label="Interactive Directed Graph Canvas"
          className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-4"
        >
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Directed Supply-Chain Topology (supplier_id &rarr; customer_id)
            </h3>
            <p className="mt-0.5 text-xs text-[#8B9BB4]">
              Drag to pan, scroll or use zoom buttons, click any node to inspect suppliers &amp; customers.
            </p>
          </div>

          {loading && nodes.length === 0 ? (
            <div className="h-[540px] animate-pulse rounded-lg border border-seam bg-basalt" />
          ) : (
            <NetworkGraphCanvas
              nodes={nodes}
              edges={edges}
              selectedCompanyId={selectedCompanyId}
              onSelectCompany={(id) => onSelectCompany(id)}
              highlightIds={highlightIds}
            />
          )}

          <div className="flex flex-wrap gap-4 border-t border-seam pt-2 text-xs text-[#8B9BB4]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              Critical Supplier
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              High / Outgoing Edge
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-teal-400" />
              Moderate / Incoming Edge
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Low Criticality
            </span>
          </div>
        </section>

        {selectedCompanyId ? (
          <CompanyInspectorDrawer
            companyId={selectedCompanyId}
            onClose={() => onSelectCompany(null)}
            onSelectCompany={(id) => onSelectCompany(id)}
            onSimulateCompany={onSimulateCompany}
          />
        ) : null}
      </div>

      <section
        aria-label="Company Directory & Adjacency Index"
        className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Company Directory &amp; Adjacency Index
            </h3>
            <p className="mt-0.5 text-xs text-[#8B9BB4]">
              Keyboard-accessible directory listing {totalItems} matching firms.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-md border border-seam-strong bg-basalt px-3 py-1 text-xs font-medium text-slate-200 disabled:opacity-45"
            >
              Previous
            </button>
            <span className="font-mono text-xs text-[#8B9BB4]">
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-md border border-seam-strong bg-basalt px-3 py-1 text-xs font-medium text-slate-200 disabled:opacity-45"
            >
              Next
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-seam">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-seam bg-basalt text-[11px] uppercase tracking-wider text-[#8B9BB4]">
                <th className="px-3 py-2">Company</th>
                <th className="px-3 py-2">ID</th>
                <th className="px-3 py-2">Sector / Country</th>
                <th className="px-3 py-2">Structural Role</th>
                <th className="px-3 py-2">Suppliers</th>
                <th className="px-3 py-2">Customers</th>
                <th className="px-3 py-2">Criticality</th>
                <th className="px-3 py-2">Vulnerability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-seam/60">
              {companies.map((c) => (
                <tr
                  key={c.company_id}
                  className={
                    selectedCompanyId === c.company_id
                      ? "bg-teal-400/12"
                      : "hover:bg-teal-400/[0.04]"
                  }
                >
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => onSelectCompany(c.company_id)}
                      className="rounded border border-seam-strong bg-basalt px-2 py-0.5 font-semibold text-slate-100 hover:border-teal-400/50"
                    >
                      {c.company_name}
                    </button>
                  </td>
                  <td className="px-3 py-2 font-mono text-teal-300">{c.company_id}</td>
                  <td className="px-3 py-2 text-slate-300">
                    {c.sector ?? "—"} • {c.country ?? "—"}
                  </td>
                  <td className="px-3 py-2 text-slate-300">{c.structural_role ?? "—"}</td>
                  <td className="px-3 py-2 font-mono tabular-nums text-slate-200">
                    {c.in_degree}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums text-slate-200">
                    {c.out_degree}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums text-slate-100">
                    <span className="mr-2">{c.supplier_criticality_score?.toFixed(2) ?? "0.00"}</span>
                    {c.criticality_category ? (
                      <StatusBadge label={c.criticality_category} showIcon={false} />
                    ) : null}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums text-slate-200">
                    {c.structural_vulnerability_score?.toFixed(2) ?? "0.00"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
