import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { ALL_ROUTES, SECTION_META } from "../../navigation/routes";
import type { ActiveTab } from "../../types/sccs";

interface CommandSearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectTab: (tab: ActiveTab) => void;
}

/**
 * Ctrl+K / Cmd+K Command Palette searching all 23 SCCS modules and 5 hubs client-side.
 * Never calls unsupported backend search endpoints.
 */
export function CommandSearchModal({
  open,
  onClose,
  onSelectTab,
}: CommandSearchModalProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_ROUTES;
    return ALL_ROUTES.filter((route) => {
      const domainLabel = route.section ? SECTION_META[route.section].label : "Tools & Hubs";
      return (
        route.label.toLowerCase().includes(q) ||
        route.subtitle.toLowerCase().includes(q) ||
        route.path.toLowerCase().includes(q) ||
        domainLabel.toLowerCase().includes(q)
      );
    });
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(id);
  }, [open]);

  if (!open) return null;

  const safeIndex = results.length === 0 ? 0 : Math.min(selectedIndex, results.length - 1);

  const handleChoose = (tab: ActiveTab) => {
    onSelectTab(tab);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command Module Search"
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#020612]/72 px-4 pt-16 backdrop-blur-sm sm:pt-24"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cosmic-glass-panel flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-cyan-300/32 shadow-[0_24px_64px_rgba(2,6,18,0.85),0_0_28px_rgba(34,211,238,0.12)]">
        {/* Search Input Header */}
        <div className="flex items-center gap-2.5 border-b border-cyan-300/18 bg-[#051228]/70 px-4 py-3">
          <Search size={16} className="shrink-0 text-cyan-300" aria-hidden="true" />
          <label htmlFor="command-palette-search-input" className="sr-only">
            Jump to any SCCS module or route
          </label>
          <input
            ref={inputRef}
            id="command-palette-search-input"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              } else if (e.key === "ArrowDown" && results.length > 0) {
                e.preventDefault();
                setSelectedIndex((i) => (i + 1) % results.length);
              } else if (e.key === "ArrowUp" && results.length > 0) {
                e.preventDefault();
                setSelectedIndex((i) => (i - 1 + results.length) % results.length);
              } else if (e.key === "Enter" && results[safeIndex]) {
                e.preventDefault();
                handleChoose(results[safeIndex].id);
              }
            }}
            placeholder="Jump to module or hub by name, capability, or route..."
            className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick search"
            className="rounded-md border border-sky-300/20 bg-[#081934]/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 hover:border-cyan-300/45 hover:text-white"
          >
            ESC
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded p-1 text-slate-400 hover:text-white"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-[380px] overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="m-0 px-3 py-8 text-center text-xs text-slate-400">
              No SCCS modules match &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <ul role="listbox" aria-label="Matching modules" className="m-0 flex list-none flex-col gap-1 p-0">
              {results.map((route, idx) => {
                const Icon = route.icon;
                const isSelected = idx === safeIndex;
                const domainLabel = route.section
                  ? SECTION_META[route.section].shortLabel
                  : route.isHub
                    ? "Console"
                    : "Module";
                return (
                  <li key={route.id} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => handleChoose(route.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition-colors ${
                        isSelected
                          ? "border-cyan-300/35 bg-cyan-400/14 text-white"
                          : "border-transparent text-slate-300 hover:bg-sky-400/8 hover:text-white"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          size={15}
                          aria-hidden="true"
                          className={isSelected ? "shrink-0 text-cyan-300" : "shrink-0 text-slate-400"}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-xs font-medium text-slate-100">
                              {route.label}
                            </span>
                            <span className="rounded border border-sky-300/18 bg-[#071630]/75 px-1.5 py-0.5 font-mono text-[9px] text-slate-400">
                              {domainLabel}
                            </span>
                            {route.badge === "Live" ? (
                              <span className="rounded border border-emerald-400/25 bg-emerald-400/10 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                                Live
                              </span>
                            ) : null}
                          </div>
                          <div className="truncate text-[11px] text-slate-400">
                            {route.subtitle}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 font-mono text-[10px] text-cyan-200/75">
                        <span className="hidden sm:inline">{route.path}</span>
                        <ArrowRight size={12} aria-hidden="true" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between border-t border-cyan-300/14 bg-[#040E21]/75 px-4 py-2 font-mono text-[10px] text-slate-400">
          <span>{results.length} destinations available</span>
          <span>Up/Down to select · Enter to navigate</span>
        </div>
      </div>
    </div>
  );
}
