import { Play, Search, ShieldAlert } from "lucide-react";
import { SUPPLYSIGHT_ASSETS } from "../../constants/assets";

interface ConsolePageHeaderProps {
  title: string;
  subtitle: string;
  onOpenQuickSearch: () => void;
  variant?: "steampunk" | "executive";
  serifTitle?: boolean;
  showPlayBadge?: boolean;
  titleIcon?: "play" | "shield";
  lastUpdated?: Date | null;
  onRefresh?: () => void;
  refreshing?: boolean;
  showTelemetryMeta?: boolean;
}

/**
 * Unified global command header shared across every SCCS console route.
 * Renders the wide SupplySight command-center panorama framed along its top
 * Earth-horizon band with readable typography and Quick Search access.
 */
export function ConsolePageHeader({
  title,
  subtitle,
  onOpenQuickSearch,
  variant = "executive",
  serifTitle = true,
  showPlayBadge = false,
  titleIcon,
}: ConsolePageHeaderProps) {
  const effectiveBadge = titleIcon ?? (showPlayBadge ? "play" : undefined);
  if (variant === "executive") {
    return (
      <header className="sticky top-0 z-20 relative min-h-[88px] overflow-hidden border-b border-[#E5B84B]/45 bg-[#050C18] px-4 py-3.5 shadow-[inset_0_-1px_0_rgba(245,215,127,0.28),0_0_24px_rgba(229,184,75,0.08),0_10px_28px_rgba(2,6,16,0.58)] backdrop-blur-md sm:px-7 sm:py-4">
        <div
          aria-hidden="true"
          data-testid="global-header-bg"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: `url(${SUPPLYSIGHT_ASSETS.analytics.commandCenter})`,
            backgroundSize: "cover",
            backgroundPosition: "center 12%",
            backgroundRepeat: "no-repeat",
            opacity: 0.96,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(5,12,24,0.92) 0%, rgba(5,12,24,0.54) 26%, rgba(5,12,24,0.12) 52%, rgba(5,12,24,0.46) 80%, rgba(5,12,24,0.88) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[#050C18]/75 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#050C18]/55 md:hidden"
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              {effectiveBadge === "play" ? (
                <span
                  aria-hidden="true"
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-[#E5B84B]/55 bg-[#0B1931]/90 text-[#E5B84B]"
                >
                  <Play size={13} strokeWidth={2} />
                </span>
              ) : effectiveBadge === "shield" ? (
                <span
                  aria-hidden="true"
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-[#E5B84B]/55 bg-[#0B1931]/90 text-[#E5B84B]"
                >
                  <ShieldAlert size={14} strokeWidth={1.9} />
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className="hidden h-4 w-1 rounded-xs bg-[#E5B84B] sm:inline-block"
                />
              )}
              <h1
                className={`m-0 text-base font-bold text-[#F8F4EA] sm:text-xl ${
                  serifTitle
                    ? "font-industrial tracking-[0.025em]"
                    : "tracking-tight"
                }`}
              >
                {title}
              </h1>
            </div>
            <p className="mt-0.5 mb-0 max-w-3xl text-xs leading-relaxed text-[#B8C7DD]">
              {subtitle}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenQuickSearch}
              aria-label="Open global command search (Ctrl+K)"
              className="executive-control-gold inline-flex h-8 items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-[#F8F4EA] hover:text-white"
            >
              <Search size={13} className="text-[#E5B84B]" aria-hidden="true" />
              <span className="hidden sm:inline">Quick Search</span>
              <span className="rounded border border-[#1A335C] bg-[#050C18] px-1 py-0.5 font-mono text-[10px] text-[#B8C7DD]">
                Ctrl+K
              </span>
            </button>
          </div>
        </div>
      </header>
    );
  }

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
