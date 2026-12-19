import { Search } from "lucide-react";

interface ConsolePageHeaderProps {
  title: string;
  subtitle: string;
  onOpenQuickSearch: () => void;
}

/**
 * Unified minimal page header shared across every SCCS console route.
 * Renders only the page title, subtitle, and Ctrl+K Quick Search trigger over the cosmic horizon backdrop.
 */
export function ConsolePageHeader({
  title,
  subtitle,
  onOpenQuickSearch,
}: ConsolePageHeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-seam bg-abyss/95 px-4 py-3 backdrop-blur-sm sm:px-7 sm:py-3.5">
      <div className="min-w-0">
        <h1 className="m-0 text-base font-semibold tracking-tight text-slate-100 sm:text-lg">
          {title}
        </h1>
        <p className="mt-0.5 mb-0 max-w-3xl text-xs leading-relaxed text-slate-400">{subtitle}</p>
      </div>

      <div className="flex shrink-0 items-center">
        <button
          type="button"
          onClick={onOpenQuickSearch}
          aria-label="Open global command search (Ctrl+K)"
          className="inline-flex h-8 items-center gap-2 rounded-md border border-seam-strong bg-basalt px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/50 hover:text-white"
        >
          <Search size={13} className="text-sky-400" aria-hidden="true" />
          <span className="hidden sm:inline">Quick Search</span>
          <span className="rounded border border-seam bg-abyss px-1 py-0.5 font-mono text-[10px] text-slate-400">
            Ctrl+K
          </span>
        </button>
      </div>
    </header>
  );
}
