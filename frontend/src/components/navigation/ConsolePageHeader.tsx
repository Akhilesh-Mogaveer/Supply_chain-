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
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 overflow-hidden border-b border-cyan-300/16 bg-[#040D1E]/62 px-4 py-3 backdrop-blur-xl shadow-[inset_0_-1px_0_rgba(56,189,248,0.08)] sm:px-7 sm:py-3.5">
      <img
        src="/assets/sccs/overlays/header-earth-overlay.jpg"
        alt=""
        aria-hidden="true"
        className="cosmic-horizon-mask pointer-events-none absolute -top-6 right-0 -z-10 h-36 w-[780px] max-w-full object-cover object-center opacity-35 mix-blend-screen"
      />

      <div className="min-w-0">
        <h1 className="m-0 font-display text-base font-semibold tracking-tight text-slate-50 sm:text-lg">
          {title}
        </h1>
        <p className="m-0 max-w-3xl text-xs leading-relaxed text-slate-300/80">{subtitle}</p>
      </div>

      <div className="flex shrink-0 items-center">
        <button
          type="button"
          onClick={onOpenQuickSearch}
          aria-label="Open global command search (Ctrl+K)"
          className="inline-flex h-8 items-center gap-2 rounded-lg border border-cyan-300/24 bg-[#071730]/70 px-2.5 text-xs text-slate-200 backdrop-blur-md transition-colors hover:border-cyan-300/55 hover:text-white"
        >
          <Search size={13} className="text-cyan-300" aria-hidden="true" />
          <span className="hidden sm:inline">Quick Search</span>
          <span className="rounded border border-sky-300/20 bg-[#040E22] px-1 py-0.5 font-mono text-[9px] text-cyan-200/85">
            Ctrl+K
          </span>
        </button>
      </div>
    </header>
  );
}
