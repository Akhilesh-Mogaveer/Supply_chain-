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
      className={`sticky top-0 z-30 hidden h-screen flex-col justify-between overflow-visible border-r border-seam bg-basalt py-3.5 shadow-[inset_-1px_0_0_rgba(217,155,56,0.12)] transition-[padding] duration-200 md:flex ${
        compact ? "px-2" : "px-3"
      }`}
    >
      {/* Floating Tooltip for Compact Icon-Only Mode */}
      {compact && tooltip ? (
        <div
          role="tooltip"
          style={{ top: tooltip.top }}
          className="pointer-events-none absolute left-[calc(100%+10px)] z-50 -translate-y-1/2 whitespace-nowrap rounded-md border border-seam-strong bg-carbon px-2.5 py-1.5 text-xs font-medium text-[#F6ECD4] shadow-lg"
        >
          <span>{tooltip.label}</span>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {/* Brand Header + Full/Compact Toggle */}
        <div
          className={`flex items-center border-b border-seam pb-3 ${
            compact ? "flex-col gap-2 px-0.5" : "justify-between gap-2 px-1"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-[#D99B38]/55 bg-carbon p-0.5 shadow-[inset_0_1px_0_rgba(245,184,65,0.2)]"
            >
              <BrandLogo variant="icon" size="sm" />
            </div>
            {!compact ? (
              <div className="min-w-0">
                <p className="font-industrial m-0 truncate text-sm font-bold tracking-[0.04em] text-[#F7E8C8]">
                  {BRAND_NAME}
                </p>
                <p className="m-0 truncate text-[11px] text-[#A08D70]">
                  Analytics Console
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
            className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-seam bg-carbon text-slate-300 transition-colors hover:border-[#D99B38] hover:text-[#F6ECD4]"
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
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-0.5"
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
                    className="mx-2 my-0.5 border-t border-seam"
                  />
                ) : (
                  <div className="px-2 pb-0.5">
                    <span className="font-industrial text-[10px] font-semibold tracking-[0.12em] text-[#A08D70] uppercase">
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
                        className={`relative flex items-center rounded-md border transition-colors duration-150 ${
                          isActiveGroup
                            ? "border-[#D99B38]/60 bg-gradient-to-r from-[#D99B38]/22 via-[#B86B2B]/12 to-transparent text-[#F7E8C8] shadow-[inset_0_1px_0_rgba(245,184,65,0.18)]"
                            : "border-transparent text-slate-400 hover:bg-[#D99B38]/[0.06] hover:text-slate-100"
                        }`}
                      >
                        {isActiveGroup ? (
                          <span
                            aria-hidden="true"
                            className="absolute left-0.5 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded bg-[#F5B841]"
                          />
                        ) : null}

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
                          className={`flex h-9 min-w-0 flex-1 items-center gap-2 text-left text-xs font-medium focus-visible:rounded-md ${
                            compact ? "justify-center px-0" : "px-2.5"
                          }`}
                        >
                          <Icon
                            size={15}
                            strokeWidth={1.6}
                            aria-hidden="true"
                            className={
                              isActiveGroup
                                ? "shrink-0 text-[#F5B841]"
                                : "shrink-0 text-[#A08D70]"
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
                            className="mr-1 grid h-5 w-5 shrink-0 place-items-center rounded text-[#A08D70] transition-colors hover:bg-[#D99B38]/15 hover:text-[#F6ECD4]"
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
                          className="ml-3.5 flex flex-col gap-0.5 border-l border-[#4E3A21] pl-2.5 py-0.5"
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
                                className={`relative flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-xs transition-colors ${
                                  isModActive
                                    ? "bg-[#D99B38]/16 font-medium text-[#F5D692]"
                                    : "text-slate-400 hover:bg-[#D99B38]/[0.06] hover:text-slate-100"
                                }`}
                              >
                                <ModIcon
                                  size={13}
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                  className={
                                    isModActive ? "shrink-0 text-[#F5B841]" : "shrink-0 text-[#76654D]"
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

        {/* Restrained Decorative Mechanical Gear & Conduit Detail (full sidebar only) */}
        {!compact ? (
          <div
            aria-hidden="true"
            className="pointer-events-none flex items-center justify-between px-2 py-1 opacity-45"
          >
            <svg width="78" height="36" viewBox="0 0 78 36" fill="none" className="text-[#D99B38]">
              <circle cx="18" cy="18" r="11" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 2.5" />
              <circle cx="18" cy="18" r="5" stroke="currentColor" strokeWidth="1.2" />
              <circle cx="42" cy="22" r="7.5" stroke="#B86B2B" strokeWidth="1.2" strokeDasharray="2.5 2" />
              <circle cx="42" cy="22" r="3" stroke="#B86B2B" strokeWidth="1.1" />
              <path d="M53 18H74" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.65" />
              <circle cx="74" cy="18" r="2" fill="#F5B841" />
            </svg>
            <span className="font-mono text-[9px] tracking-[0.18em] text-[#7A5A32] uppercase">
              MK-VII
            </span>
          </div>
        ) : null}
      </div>

      {/* Fixed Bottom Home Navigation */}
      <footer
        aria-label="Sidebar Footer"
        className="border-t border-seam pt-2.5"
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
          className={`flex h-9 w-full items-center gap-2 rounded-md border border-seam-strong/80 bg-carbon text-xs font-medium text-[#F5E9D2] shadow-[inset_0_1px_0_rgba(245,184,65,0.12)] transition-colors hover:border-[#D99B38] hover:text-white ${
            compact ? "justify-center px-0" : "px-3"
          }`}
        >
          <Home
            size={15}
            strokeWidth={1.6}
            aria-hidden="true"
            className="shrink-0 text-[#F5B841]"
          />
          {!compact ? <span>Home</span> : null}
        </button>
      </footer>
    </aside>
  );
}
