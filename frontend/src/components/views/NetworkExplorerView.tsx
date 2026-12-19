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

const DIRECTORY_PAGE_SIZE = 10;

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

    sccsApi
      .getNetworkGraph({ include_scores: true }, controller.signal)
      .then((graphRes) => {
        if (!active) return;
        setNodes(graphRes.data?.nodes ?? []);
        setEdges(graphRes.data?.edges ?? []);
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
  }, []);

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
      <section aria-label="Network Filter Bar" className="rounded-xl border border-seam bg-carbon px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="net-search" className="sr-only">
              Search companies by name or ID
            </label>
            <div className="relative">
              <Search
                size={15}
                strokeWidth={1.5}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7C8CA4]"
              />
              <input
                id="net-search"
                className="h-9 w-full rounded-lg border border-seam-strong bg-basalt pl-9 pr-3 text-xs text-slate-100 placeholder:text-[#7C8CA4] sm:min-w-60"
                placeholder="Search companies"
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
              className="h-9 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100"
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
              className="h-9 rounded-lg border border-seam-strong bg-basalt px-3 text-xs text-slate-100"
            >
              <option value="supplier_criticality_score">Sort by criticality</option>
              <option value="structural_vulnerability_score">Sort by vulnerability</option>
              <option value="betweenness_centrality">Sort by betweenness</option>
              <option value="out_degree">Sort by customers</option>
              <option value="in_degree">Sort by suppliers</option>
              <option value="company_name">Sort by name</option>
            </select>
          </div>

          <span className="font-mono text-xs tabular-nums text-[#7C8CA4]">
            {nodes.length} nodes · {edges.length} directed edges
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
          className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-5"
        >
          <div>
            <h3 className="font-display text-sm font-medium text-slate-100">
              Directed supply-chain topology (supplier_id &rarr; customer_id)
            </h3>
            <p className="mt-1 text-xs text-[#7C8CA4]">
              Drag to pan, scroll or use zoom controls, click any node to inspect suppliers and customers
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

          <div className="flex flex-wrap gap-4 border-t border-seam pt-3 text-xs text-[#7C8CA4]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Critical supplier
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              High / outgoing edge
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-teal-400" />
              Moderate / incoming edge
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Low criticality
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
        className="flex flex-col gap-3 rounded-xl border border-seam bg-carbon p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-medium text-slate-100">
              Company Directory &amp; Adjacency Index
            </h3>
            <p className="mt-1 text-xs text-[#7C8CA4]">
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
              className="h-8 rounded-lg border border-seam-strong bg-basalt px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 disabled:opacity-45"
            >
              Previous
            </button>
            <span className="font-mono text-xs tabular-nums text-[#7C8CA4]">
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 rounded-lg border border-seam-strong bg-basalt px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 disabled:opacity-45"
            >
              Next
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-seam">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-seam bg-basalt text-xs text-[#7C8CA4]">
                <th className="px-3 py-2.5 font-medium">Company</th>
                <th className="px-3 py-2.5 font-medium">ID</th>
                <th className="px-3 py-2.5 font-medium">Sector / Country</th>
                <th className="px-3 py-2.5 font-medium">Structural role</th>
                <th className="px-3 py-2.5 font-medium">Suppliers</th>
                <th className="px-3 py-2.5 font-medium">Customers</th>
                <th className="px-3 py-2.5 font-medium">Criticality</th>
                <th className="px-3 py-2.5 font-medium">Vulnerability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-seam/60">
              {companies.map((c) => (
                <tr
                  key={c.company_id}
                  className={
                    selectedCompanyId === c.company_id
                      ? "bg-white/[0.06]"
                      : "hover:bg-white/[0.02]"
                  }
                >
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectCompany(c.company_id)}
                      className="text-left font-medium text-slate-100 underline decoration-white/20 underline-offset-4 transition-colors hover:text-teal-300 hover:decoration-teal-400/50"
                    >
                      {c.company_name}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[#7C8CA4]">{c.company_id}</td>
                  <td className="px-3 py-2.5 text-[#A8B5C8]">
                    {c.sector ?? "—"} · {c.country ?? "—"}
                  </td>
                  <td className="px-3 py-2.5 text-[#A8B5C8]">{c.structural_role ?? "—"}</td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-slate-200">
                    {c.in_degree}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-slate-200">
                    {c.out_degree}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-slate-100">
                    <span className="mr-2">{c.supplier_criticality_score?.toFixed(2) ?? "0.00"}</span>
                    {c.criticality_category ? (
                      <StatusBadge label={c.criticality_category} showIcon={false} />
                    ) : null}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-[#A8B5C8]">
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
