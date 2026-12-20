import { useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import {
  SIDEBAR_DESTINATIONS,
  getExpandedSectionForTab,
  getSidebarDestinationForTab,
  getSidebarModulesForSection,
  type SidebarGroup,
} from "../../navigation/routes";
import type { ActiveTab, IntelligenceSection } from "../../types/sccs";
import { BRAND_NAME, BrandLogo } from "../common/BrandLogo";

interface CommandSidebarProps {
  activeTab: ActiveTab;
  compact: boolean;
  onToggleCompact: () => void;
  onSelectTab: (tab: ActiveTab) => void;
  onGoHome: () => void;
}

const GROUPS: Array<{ id: SidebarGroup; label: string }> = [
  { id: "home", label: "HOME" },
  { id: "intelligence", label: "INTELLIGENCE" },
];

interface TooltipState {
  label: string;
  badge?: string;
  top: number;
}

/**
 * Command-Style Intelligence Navigation sidebar supporting full (~250px) and
 * compact icon-only (~68px) modes, two-level grouping (HOME / INTELLIGENCE),
 * auto-expanding active intelligence categories, tooltips in compact mode,
 * and a fixed bottom Home button returning to the landing page.
 */
export function CommandSidebar({
  activeTab,
  compact,
  onToggleCompact,
  onSelectTab,
  onGoHome,
}: CommandSidebarProps) {
  const asideRef = useRef<HTMLElement | null>(null);
  const activeSidebarId = getSidebarDestinationForTab(activeTab);
  const activeSection = getExpandedSectionForTab(activeTab);

  const [prevActiveSection, setPrevActiveSection] = useState<IntelligenceSection | null>(
    activeSection
  );
  const [expandedSections, setExpandedSections] = useState<
    Record<IntelligenceSection, boolean>
  >(() => ({
    structural: activeSection === "structural",
    operational: activeSection === "operational",
    combined: activeSection === "combined",
  }));

  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  if (activeSection !== prevActiveSection) {
    setPrevActiveSection(activeSection);
    if (activeSection && !expandedSections[activeSection]) {
      setExpandedSections((prev) => ({ ...prev, [activeSection]: true }));
    }
  }

  const showCompactTooltip = (
    el: HTMLElement | null,
    label: string,
    badge?: string
  ) => {
    if (!compact || !el) return;
    const asideRect = asideRef.current?.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const top = asideRect ? Math.max(12, elRect.top - asideRect.top + elRect.height / 2) : 16;
    setTooltip({ label, badge, top });
  };

  const toggleSection = (section: IntelligenceSection) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  return (
    <aside
      ref={asideRef}
      aria-label="Primary Console Navigation"
      data-compact={compact ? "true" : "false"}
      className={`sticky top-0 z-30 hidden h-screen flex-col justify-between overflow-visible border-r-2 border-[var(--ink)] bg-[var(--surface)] py-3.5 transition-[padding] duration-200 md:flex ${
        compact ? "px-2" : "px-3"
      }`}
    >
      {/* Floating Tooltip for Compact Icon-Only Mode */}
      {compact && tooltip ? (
        <div
          role="tooltip"
          style={{ top: tooltip.top }}
          className="pointer-events-none fixed left-[76px] z-50 -translate-y-1/2 whitespace-nowrap rounded-[4px] bg-[var(--ink)] px-2.5 py-1.5 text-xs font-medium text-[var(--paper)] shadow-[3px_3px_0_var(--accent)]"
        >
          <span>{tooltip.label}</span>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {/* Brand Header + Full/Compact Toggle */}
        <div
          className={`flex items-center border-b-2 border-[var(--ink)] pb-3 ${
            compact ? "flex-col gap-2 px-0.5" : "justify-between gap-2 px-1"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--accent)] p-0.5 shadow-[var(--shadow-sm)]">
              <BrandLogo variant="icon" size="sm" />
            </div>
            {!compact ? (
              <div className="min-w-0">
                <p className="m-0 truncate font-[family-name:var(--font-display)] text-sm font-bold tracking-tight text-[var(--ink)]">
                  {BRAND_NAME}
                </p>
                <p className="m-0 truncate text-[10px] text-[var(--ink-muted)]">
                  Supply Chain Cascade Simulator
                </p>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => {
              setTooltip(null);
              onToggleCompact();
            }}
            onMouseEnter={(e) =>
              showCompactTooltip(e.currentTarget, compact ? "Expand sidebar" : "Collapse sidebar")
            }
            onMouseLeave={() => setTooltip(null)}
            onFocus={(e) =>
              showCompactTooltip(e.currentTarget, compact ? "Expand sidebar" : "Collapse sidebar")
            }
            onBlur={() => setTooltip(null)}
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            title={compact ? "Expand sidebar" : "Collapse sidebar"}
            className="nb-button grid h-7 w-7 shrink-0 place-items-center !bg-[var(--surface)] hover:!bg-[var(--accent)]"
          >
            {compact ? (
              <PanelLeftOpen size={14} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={14} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Scrollable Two-Level Hierarchy Navigation */}
        <nav
          aria-label="Primary Destinations"
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pl-0.5 pr-1.5 pb-1.5"
        >
          {GROUPS.map((group) => {
            const items = SIDEBAR_DESTINATIONS.filter((d) => d.group === group.id);
            return (
              <div
                key={group.id}
                role="group"
                aria-label={group.label}
                className="flex flex-col gap-1"
              >
                {compact ? (
                  <div
                    aria-hidden="true"
                    className="mx-2 my-0.5 border-t-2 border-[var(--ink)]"
                  />
                ) : (
                  <div className="px-2 pb-0.5">
                    <span className="font-mono text-[10px] font-bold tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                      {group.label}
                    </span>
                  </div>
                )}

                {items.map((dest) => {
                  const Icon = dest.icon;
                  const isActiveGroup = activeSidebarId === dest.navId;
                  const isExact = activeTab === dest.targetTab;
                  const section = dest.section;
                  const isExpanded = Boolean(section && !compact && expandedSections[section]);
                  const children = section ? getSidebarModulesForSection(section) : [];

                  return (
                    <div key={dest.navId} className="flex flex-col gap-0.5">
                      <div
                        className={`flex items-center rounded-[6px] border-2 transition-colors duration-150 ${
                          isActiveGroup
                            ? "border-[var(--ink)] bg-[var(--accent)] font-bold text-[var(--ink)] shadow-[var(--shadow-sm)]"
                            : "border-transparent bg-transparent font-medium text-[var(--ink-soft)] hover:border-[var(--ink)] hover:bg-[var(--surface-alt)] hover:text-[var(--ink)]"
                        }`}
                      >
                        <button
                          type="button"
                          title={dest.label}
                          aria-label={dest.label}
                          aria-current={isExact ? "page" : isActiveGroup ? "true" : undefined}
                          onClick={() => {
                            if (section) {
                              setExpandedSections((prev) => ({ ...prev, [section]: true }));
                            }
                            onSelectTab(dest.targetTab);
                          }}
                          onMouseEnter={(e) =>
                            showCompactTooltip(e.currentTarget, dest.label, dest.badge)
                          }
                          onMouseLeave={() => setTooltip(null)}
                          onFocus={(e) =>
                            showCompactTooltip(e.currentTarget, dest.label, dest.badge)
                          }
                          onBlur={() => setTooltip(null)}
                          className={`flex h-9 min-w-0 flex-1 items-center gap-2 text-left text-xs focus-visible:rounded-[4px] ${
                            compact ? "justify-center px-0" : "px-2.5"
                          }`}
                        >
                          <Icon
                            size={15}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className={
                              isActiveGroup
                                ? "shrink-0 text-[var(--ink)]"
                                : "shrink-0 text-[var(--ink-soft)]"
                            }
                          />
                          {!compact ? <span className="truncate">{dest.label}</span> : null}
                        </button>

                        {!compact && section ? (
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            aria-label={`Toggle ${dest.label} modules`}
                            onClick={() => toggleSection(section)}
                            className="mr-1 grid h-5 w-5 shrink-0 place-items-center rounded-[4px] text-[var(--ink-soft)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                          >
                            {isExpanded ? (
                              <ChevronDown size={13} aria-hidden="true" />
                            ) : (
                              <ChevronRight size={13} aria-hidden="true" />
                            )}
                          </button>
                        ) : null}
                      </div>

                      {/* Auto-Expanded Sub-Navigation Modules */}
                      {isExpanded && children.length > 0 ? (
                        <div
                          role="region"
                          aria-label={`${dest.label} modules`}
                          className="ml-3.5 flex flex-col gap-0.5 border-l-2 border-[var(--ink)] py-0.5 pl-2.5"
                        >
                          {children.map((mod) => {
                            const ModIcon = mod.icon;
                            const isModActive = activeTab === mod.id;
                            return (
                              <button
                                key={mod.id}
                                type="button"
                                title={mod.label}
                                aria-current={isModActive ? "page" : undefined}
                                onClick={() => onSelectTab(mod.id)}
                                className={`flex h-7 w-full items-center gap-2 rounded-[4px] border-2 px-2 text-left text-xs transition-colors ${
                                  isModActive
                                    ? "border-[var(--ink)] bg-[var(--surface-alt)] font-bold text-[var(--ink)]"
                                    : "border-transparent font-medium text-[var(--ink-soft)] hover:bg-[var(--surface-alt)] hover:text-[var(--ink)]"
                                }`}
                              >
                                <ModIcon
                                  size={13}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                  className={
                                    isModActive
                                      ? "shrink-0 text-[var(--ink)]"
                                      : "shrink-0 text-[var(--ink-soft)]"
                                  }
                                />
                                <span className="truncate">{mod.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Fixed Bottom Home Navigation */}
      <footer
        aria-label="Sidebar Footer"
        className="border-t-2 border-[var(--ink)] pt-2.5"
      >
        <button
          type="button"
          onClick={onGoHome}
          aria-label="Home"
          title="Home"
          onMouseEnter={(e) => showCompactTooltip(e.currentTarget, "Home")}
          onMouseLeave={() => setTooltip(null)}
          onFocus={(e) => showCompactTooltip(e.currentTarget, "Home")}
          onBlur={() => setTooltip(null)}
          className={`nb-button flex h-9 w-full items-center gap-2 !bg-[var(--surface)] text-xs hover:!bg-[var(--accent)] ${
            compact ? "justify-center px-0" : "px-3"
          }`}
        >
          <Home
            size={15}
            strokeWidth={1.75}
            aria-hidden="true"
            className="shrink-0 text-[var(--ink)]"
          />
          {!compact ? <span>Home</span> : null}
        </button>
      </footer>
    </aside>
  );
}
