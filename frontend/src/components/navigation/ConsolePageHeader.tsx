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
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-seam bg-[#120F0B]/95 px-4 py-3 shadow-[inset_0_-1px_0_rgba(217,155,56,0.18)] backdrop-blur-sm sm:px-7 sm:py-3.5">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="hidden h-3 w-1 rounded-xs bg-[#D99B38] sm:inline-block"
          />
          <h1 className="font-industrial m-0 text-base font-bold tracking-[0.04em] text-[#F7E8C8] sm:text-lg">
            {title}
          </h1>
        </div>
        <p className="mt-0.5 mb-0 max-w-3xl text-xs leading-relaxed text-[#B6A58A]">{subtitle}</p>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {/* Restrained industrial pressure-dial ornament */}
        <svg
          width="32"
          height="32"
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="hidden text-[#D99B38]/65 sm:block"
        >
          <circle cx="16" cy="16" r="13" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="16" cy="16" r="10.2" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.55" />
          <path d="M16 7V9.5M16 22.5V25M7 16H9.5M22.5 16H25" stroke="currentColor" strokeWidth="1.2" />
          <path d="M16 16L21.5 11.5" stroke="#F5B841" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="16" cy="16" r="2" fill="#D99B38" />
        </svg>

        <button
          type="button"
          onClick={onOpenQuickSearch}
          aria-label="Open global command search (Ctrl+K)"
          className="inline-flex h-8 items-center gap-2 rounded-md border border-seam-strong bg-carbon px-2.5 text-xs font-medium text-[#F5E9D2] shadow-[inset_0_1px_0_rgba(245,184,65,0.12)] transition-colors hover:border-[#D99B38] hover:text-white"
        >
          <Search size={13} className="text-[#F5B841]" aria-hidden="true" />
          <span className="hidden sm:inline">Quick Search</span>
          <span className="rounded border border-seam bg-abyss px-1 py-0.5 font-mono text-[10px] text-[#CBB897]">
            Ctrl+K
          </span>
        </button>
      </div>
    </header>
  );
}
