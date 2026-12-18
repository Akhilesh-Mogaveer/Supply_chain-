import { useMemo, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { NAV_ROUTES, SECTION_META } from "../../navigation/routes";
import type { ActiveTab, IntelligenceSection } from "../../types/sccs";
import { StatusBadge } from "../common/StatusBadge";
import { CommandPanel } from "../executive/CommandPanel";

interface GlobalSearchViewProps {
  onNavigateTab: (tab: ActiveTab) => void;
}

const SECTION_FILTER_OPTIONS: Array<{ value: IntelligenceSection | "all"; label: string }> = [
  { value: "all", label: `All modules (${NAV_ROUTES.length})` },
  {
    value: "structural",
    label: `Structural (${NAV_ROUTES.filter((r) => r.section === "structural").length})`,
  },
  {
    value: "operational",
    label: `Operational (${NAV_ROUTES.filter((r) => r.section === "operational").length})`,
  },
  {
    value: "combined",
    label: `Combined (${NAV_ROUTES.filter((r) => r.section === "combined").length})`,
  },
];

/**
 * Client-side Global Module Directory covering all 23 existing SCCS routes.
 * Does not call unsupported backend search endpoints.
 */
export function GlobalSearchView({ onNavigateTab }: GlobalSearchViewProps) {
  const [query, setQuery] = useState("");
  const [sectionFilter, setSectionFilter] = useState<IntelligenceSection | "all">("all");

  const filteredModules = useMemo(() => {
    const q = query.trim().toLowerCase();
    return NAV_ROUTES.filter((route) => {
      const domainMatch = sectionFilter === "all" || route.section === sectionFilter;
      if (!domainMatch) return false;
      if (!q) return true;
      return (
        route.label.toLowerCase().includes(q) ||
        route.subtitle.toLowerCase().includes(q) ||
        route.path.toLowerCase().includes(q) ||
        SECTION_META[route.section].label.toLowerCase().includes(q)
      );
    });
  }, [query, sectionFilter]);

  return (
    <div className="flex flex-col gap-5 text-slate-100">
      <CommandPanel
        title="Global Module Search Directory"
        subtitle="Client-side search across all 23 preserved SCCS analytical modules by name, capability description, or route path"
        accent="cyan"
        icon={<Search size={14} className="text-cyan-300" aria-hidden="true" />}
        headerAction={
          <span className="font-mono text-[11px] tabular-nums text-cyan-200">
            {filteredModules.length} of {NAV_ROUTES.length} modules
          </span>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1">
              <Search
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-cyan-300/75"
              />
              <label htmlFor="global-module-search-input" className="sr-only">
                Search all 23 SCCS modules by name or description
              </label>
              <input
                id="global-module-search-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search modules by name or description (e.g. cascade, resilience, SEC, scarcity, traceability)..."
                className="h-9.5 w-full rounded-lg border border-cyan-300/28 bg-[#06152C]/75 pl-9 pr-9 text-xs text-slate-100 placeholder:text-slate-400 backdrop-blur-md focus:border-cyan-300 focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Clear search query"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-white"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div role="group" aria-label="Filter modules by intelligence domain" className="flex flex-wrap gap-1.5">
              {SECTION_FILTER_OPTIONS.map((opt) => {
                const active = sectionFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSectionFilter(opt.value)}
                    className={`h-8 rounded-lg border px-2.5 font-mono text-[11px] transition-colors ${
                      active
                        ? "border-cyan-300/50 bg-cyan-400/16 text-cyan-100"
                        : "border-sky-300/18 bg-[#071630]/60 text-slate-300 hover:border-sky-300/35 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredModules.length === 0 ? (
            <div className="cosmic-glass-tile flex flex-col items-center justify-center gap-2 rounded-xl border border-sky-300/16 px-4 py-10 text-center">
              <p className="m-0 text-sm font-medium text-slate-200">
                No SCCS modules match &ldquo;{query}&rdquo;
              </p>
              <p className="m-0 text-xs text-slate-400">
                Try searching for a module name, methodology term, or clear the domain filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSectionFilter("all");
                }}
                className="mt-1 rounded-lg border border-cyan-300/35 bg-cyan-400/12 px-3 py-1.5 text-xs font-medium text-cyan-100 hover:border-cyan-300/65"
              >
                Reset search
              </button>
            </div>
          ) : (
            <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              {filteredModules.map((mod) => {
                const Icon = mod.icon;
                const domainMeta = SECTION_META[mod.section];
                const domainColor =
                  mod.section === "structural"
                    ? "text-cyan-200 border-cyan-400/30 bg-cyan-400/10"
                    : mod.section === "operational"
                      ? "text-emerald-200 border-emerald-400/30 bg-emerald-400/10"
                      : "text-violet-200 border-violet-400/30 bg-violet-400/10";
                return (
                  <article
                    key={mod.id}
                    className="cosmic-glass-tile flex flex-col justify-between gap-3 rounded-xl border border-sky-300/16 p-4 transition-colors hover:border-cyan-300/45"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] ${domainColor}`}
                        >
                          {domainMeta.label}
                        </span>
                        {mod.badge ? (
                          <StatusBadge
                            label={mod.badge}
                            variant={mod.badge === "Live" ? "emerald" : "teal"}
                            showIcon={false}
                          />
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2">
                        <Icon size={15} className="shrink-0 text-cyan-300" aria-hidden="true" />
                        <h3 className="m-0 font-display text-sm font-semibold text-slate-50">
                          {mod.label}
                        </h3>
                      </div>

                      <p className="m-0 text-xs leading-relaxed text-slate-300/90">
                        {mod.subtitle}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-sky-300/12 pt-2.5">
                      <span className="font-mono text-[10px] text-slate-400">{mod.path}</span>
                      <button
                        type="button"
                        onClick={() => onNavigateTab(mod.id)}
                        aria-label={`Open ${mod.label}`}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-cyan-300/30 bg-cyan-400/12 px-2.5 text-xs font-medium text-cyan-100 transition-colors hover:border-cyan-300/65 hover:bg-cyan-400/22"
                      >
                        <span>Open</span>
                        <ArrowRight size={12} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </CommandPanel>
    </div>
  );
}
