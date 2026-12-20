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
 * Ctrl+K / Cmd+K Command Palette searching all SCCS modules and hubs client-side.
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
      const domainLabel = route.section ? SECTION_META[route.section].label : "Intelligence Hubs";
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
      className="fixed inset-0 z-50 flex items-start justify-center bg-[rgba(17,17,17,0.5)] px-4 pt-16 sm:pt-24"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="nb-panel flex w-full max-w-2xl flex-col overflow-hidden !shadow-[var(--shadow-lg)]">
        {/* Search Input Header */}
        <div className="flex items-center gap-2.5 border-b-2 border-[var(--ink)] bg-[var(--surface-alt)] px-4 py-3">
          <Search size={16} strokeWidth={2} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
          <label htmlFor="command-palette-search-input" className="sr-only">
            Jump to any Supply Chain Atlas module or route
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
            className="nb-input h-9 w-full px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick search"
            className="nb-button h-7 !bg-[var(--surface)] px-2 font-mono text-[10px] hover:!bg-[var(--accent)]"
          >
            ESC
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="nb-button grid h-7 w-7 shrink-0 place-items-center !bg-[var(--surface)] hover:!bg-[var(--accent)]"
          >
            <X size={14} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-[380px] overflow-y-auto bg-[var(--surface)] p-2">
          {results.length === 0 ? (
            <p className="m-0 px-3 py-8 text-center text-xs text-[var(--ink-muted)]">
              No SupplySight modules match &ldquo;{query}&rdquo;.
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
                      className={`flex w-full items-center justify-between gap-3 rounded-[6px] border-2 px-3 py-2 text-left transition-colors ${
                        isSelected
                          ? "border-[var(--ink)] bg-[var(--accent)] text-[var(--ink)] shadow-[var(--shadow-sm)]"
                          : "border-transparent text-[var(--ink)] hover:border-[var(--ink)] hover:bg-[var(--accent)]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          size={15}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className="shrink-0 text-[var(--ink)]"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-xs font-bold text-[var(--ink)]">
                              {route.label}
                            </span>
                            <span className="rounded-[4px] border-2 border-[var(--ink)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--ink)]">
                              {domainLabel}
                            </span>
                          </div>
                          <div className="truncate text-[11px] text-[var(--ink-soft)]">
                            {route.subtitle}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 font-mono text-[10px] font-bold text-[var(--ink)]">
                        <span className="hidden sm:inline">{route.path}</span>
                        <ArrowRight size={12} strokeWidth={2} aria-hidden="true" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between border-t-2 border-[var(--ink)] bg-[var(--surface-alt)] px-4 py-2 font-mono text-[10px] font-medium text-[var(--ink-soft)]">
          <span>{results.length} destinations available</span>
          <span>Up/Down to select · Enter to navigate</span>
        </div>
      </div>
    </div>
  );
}
