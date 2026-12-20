import { Boxes, GitFork, Layers, Link2, Play, Search, ShieldAlert } from "lucide-react";

interface ConsolePageHeaderProps {
  title: string;
  subtitle: string;
  onOpenQuickSearch: () => void;
  showPlayBadge?: boolean;
  titleIcon?: "play" | "shield" | "link" | "layers" | "boxes" | "network";
}

/**
 * Unified Neo-Brutalist global command header shared across every SCCS console route.
 */
export function ConsolePageHeader({
  title,
  subtitle,
  onOpenQuickSearch,
  showPlayBadge = false,
  titleIcon,
}: ConsolePageHeaderProps) {
  const effectiveBadge = titleIcon ?? (showPlayBadge ? "play" : undefined);

  const renderBadgeIcon = () => {
    switch (effectiveBadge) {
      case "play":
        return <Play size={14} strokeWidth={2.2} />;
      case "shield":
        return <ShieldAlert size={14} strokeWidth={2} />;
      case "link":
        return <Link2 size={14} strokeWidth={2} />;
      case "layers":
        return <Layers size={14} strokeWidth={2} />;
      case "boxes":
        return <Boxes size={14} strokeWidth={2} />;
      case "network":
        return <GitFork size={14} strokeWidth={2} />;
      default:
        return null;
    }
  };

  return (
    <header className="sticky top-0 z-20 border-b-2 border-[var(--ink)] bg-[var(--paper)] px-4 py-3.5 sm:px-7 sm:py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            {effectiveBadge ? (
              <span
                aria-hidden="true"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--accent)] text-[var(--ink)] shadow-[var(--shadow-sm)]"
              >
                {renderBadgeIcon()}
              </span>
            ) : (
              <span
                aria-hidden="true"
                className="hidden h-6 w-1.5 bg-[var(--ink)] sm:inline-block"
              />
            )}
            <h1 className="m-0 font-[family-name:var(--font-display)] text-[22px] font-bold leading-tight tracking-[-0.02em] text-[var(--ink)] sm:text-[28px]">
              {title}
            </h1>
          </div>
          <p className="mt-1 mb-0 max-w-3xl text-xs leading-relaxed text-[var(--ink-soft)]">
            {subtitle}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenQuickSearch}
            aria-label="Open global command search (Ctrl+K)"
            className="nb-button inline-flex h-9 items-center gap-2 !bg-[var(--surface)] px-3 text-xs hover:!bg-[var(--accent)]"
          >
            <Search size={13} strokeWidth={2} className="text-[var(--ink)]" aria-hidden="true" />
            <span className="hidden sm:inline">Quick Search</span>
            <kbd className="rounded-[4px] border-2 border-[var(--ink)] bg-[var(--accent)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--ink)]">
              Ctrl+K
            </kbd>
          </button>
        </div>
      </div>
    </header>
  );
}
