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
import { SUPPLYSIGHT_ASSETS } from "../../constants/assets";
import { BRAND_NAME, BrandLogo } from "../common/BrandLogo";

interface CommandSidebarProps {
  activeTab: ActiveTab;
  compact: boolean;
  onToggleCompact: () => void;
  onSelectTab: (tab: ActiveTab) => void;
  onGoHome: () => void;
  variant?: "steampunk" | "executive";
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
  variant = "executive",
}: CommandSidebarProps) {
  const isExecutive = variant === "executive";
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
      className={`sticky top-0 z-30 hidden h-screen flex-col justify-between overflow-hidden py-3.5 transition-[padding] duration-200 md:flex ${
        isExecutive
          ? "border-r border-[#1A335C] bg-[#060E1F] shadow-[inset_-1px_0_0_rgba(229,184,75,0.14)]"
          : "overflow-visible border-r border-seam bg-basalt shadow-[inset_-1px_0_0_rgba(217,155,56,0.12)]"
      } ${compact ? "px-2" : "px-3"}`}
    >
      {isExecutive ? (
        <>
          <img
            src={SUPPLYSIGHT_ASSETS.backgrounds.sidebar}
            alt=""
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 w-full object-cover object-bottom ${
              compact ? "h-[45%] opacity-55" : "h-[58%] opacity-95"
            }`}
            style={{
              maskImage: "linear-gradient(to top, black 64%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to top, black 64%, transparent 100%)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, #060E1F 0%, rgba(6,14,31,0.92) 44%, rgba(5,12,24,0.28) 72%, rgba(5,12,24,0.08) 100%)",
            }}
          />
        </>
      ) : null}

      {/* Floating Tooltip for Compact Icon-Only Mode */}
      {compact && tooltip ? (
        <div
          role="tooltip"
          style={{ top: tooltip.top }}
          className={`pointer-events-none fixed left-[76px] z-50 -translate-y-1/2 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-medium shadow-lg ${
            isExecutive
              ? "border-[#284C85] bg-[#0B1931] text-[#F8F4EA]"
              : "border-seam-strong bg-carbon text-[#F6ECD4]"
          }`}
        >
          <span>{tooltip.label}</span>
        </div>
      ) : null}

      <div className="relative z-10 flex min-h-0 flex-1 flex-col gap-3">
        {/* Brand Header + Full/Compact Toggle */}
        <div
          className={`flex items-center border-b pb-3 ${
            isExecutive ? "border-[#1A335C]" : "border-seam"
          } ${compact ? "flex-col gap-2 px-0.5" : "justify-between gap-2 px-1"}`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-md border p-0.5 ${
                isExecutive
                  ? "border-[#E5B84B]/50 bg-[#0B1931] shadow-[inset_0_1px_0_rgba(229,184,75,0.24)]"
                  : "border-[#D99B38]/55 bg-carbon shadow-[inset_0_1px_0_rgba(245,184,65,0.2)]"
              }`}
            >
              <BrandLogo variant="icon" size="sm" />
            </div>
            {!compact ? (
              <div className="min-w-0">
                <p
                  className={
                    isExecutive
                      ? "m-0 truncate text-sm font-bold tracking-tight text-[#F8F4EA]"
                      : "font-industrial m-0 truncate text-sm font-bold tracking-[0.04em] text-[#F7E8C8]"
                  }
                >
                  {BRAND_NAME}
                </p>
                <p
                  className={`m-0 truncate text-[10px] ${
                    isExecutive ? "text-[#879AB8]" : "text-[#A08D70]"
                  }`}
                >
                  {isExecutive ? "Supply Chain Cascade Simulator" : "Analytics Console"}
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
            className={`grid h-7 w-7 shrink-0 place-items-center rounded-md border text-slate-300 transition-colors ${
              isExecutive
                ? "border-[#1A335C] bg-[#0B1931] hover:border-[#E5B84B]/70 hover:text-[#F8F4EA]"
                : "border-seam bg-carbon hover:border-[#D99B38] hover:text-[#F6ECD4]"
            }`}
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
                    className={`mx-2 my-0.5 border-t ${
                      isExecutive ? "border-[#1A335C]" : "border-seam"
                    }`}
                  />
                ) : (
                  <div className="px-2 pb-0.5">
                    <span
                      className={`text-[10px] font-semibold tracking-[0.12em] uppercase ${
                        isExecutive
                          ? "text-[#879AB8]"
                          : "font-industrial text-[#A08D70]"
                      }`}
                    >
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
                          isExecutive
                            ? isActiveGroup
                              ? "border-[#E5B84B]/55 bg-gradient-to-r from-[#E5B84B]/20 via-[#E5B84B]/8 to-transparent text-[#F8F4EA] shadow-[inset_0_1px_0_rgba(229,184,75,0.20)]"
                              : "border-transparent text-[#B8C7DD] hover:bg-sky-400/[0.07] hover:text-[#F8F4EA]"
                            : isActiveGroup
                            ? "border-[#D99B38]/60 bg-gradient-to-r from-[#D99B38]/22 via-[#B86B2B]/12 to-transparent text-[#F7E8C8] shadow-[inset_0_1px_0_rgba(245,184,65,0.18)]"
                            : "border-transparent text-slate-400 hover:bg-[#D99B38]/[0.06] hover:text-slate-100"
                        }`}
                      >
                        {isActiveGroup ? (
                          <span
                            aria-hidden="true"
                            className={`absolute left-0.5 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded ${
                              isExecutive ? "bg-[#E5B84B]" : "bg-[#F5B841]"
                            }`}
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
                              isExecutive
                                ? isActiveGroup
                                  ? "shrink-0 text-[#E5B84B]"
                                  : "shrink-0 text-sky-400/80"
                                : isActiveGroup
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
                            className={`mr-1 grid h-5 w-5 shrink-0 place-items-center rounded transition-colors ${
                              isExecutive
                                ? "text-[#879AB8] hover:bg-sky-400/15 hover:text-[#F8F4EA]"
                                : "text-[#A08D70] hover:bg-[#D99B38]/15 hover:text-[#F6ECD4]"
                            }`}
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
                          className={`ml-3.5 flex flex-col gap-0.5 border-l py-0.5 pl-2.5 ${
                            isExecutive ? "border-[#1A335C]" : "border-[#4E3A21]"
                          }`}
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
                                  isExecutive
                                    ? isModActive
                                      ? "bg-[#E5B84B]/15 font-medium text-[#E5B84B]"
                                      : "text-[#879AB8] hover:bg-sky-400/[0.06] hover:text-[#F8F4EA]"
                                    : isModActive
                                    ? "bg-[#D99B38]/16 font-medium text-[#F5D692]"
                                    : "text-slate-400 hover:bg-[#D99B38]/[0.06] hover:text-slate-100"
                                }`}
                              >
                                <ModIcon
                                  size={13}
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                  className={
                                    isExecutive
                                      ? isModActive
                                        ? "shrink-0 text-[#E5B84B]"
                                        : "shrink-0 text-[#5C7194]"
                                      : isModActive
                                      ? "shrink-0 text-[#F5B841]"
                                      : "shrink-0 text-[#76654D]"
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

        {/* Restrained Decorative Mechanical Gear & Conduit Detail (steampunk full sidebar only) */}
        {!compact && !isExecutive ? (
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
        className={`relative z-10 border-t pt-2.5 ${
          isExecutive ? "border-[#1A335C]" : "border-seam"
        }`}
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
          className={`flex h-9 w-full items-center gap-2 rounded-md border text-xs font-medium transition-colors ${
            isExecutive
              ? "border-[#284C85] bg-[#0B1931]/90 text-[#F8F4EA] shadow-[inset_0_1px_0_rgba(229,184,75,0.14)] hover:border-[#E5B84B]/70 hover:text-white"
              : "border-seam-strong/80 bg-carbon text-[#F5E9D2] shadow-[inset_0_1px_0_rgba(245,184,65,0.12)] hover:border-[#D99B38] hover:text-white"
          } ${compact ? "justify-center px-0" : "px-3"}`}
        >
          <Home
            size={15}
            strokeWidth={1.6}
            aria-hidden="true"
            className={`shrink-0 ${isExecutive ? "text-[#E5B84B]" : "text-[#F5B841]"}`}
          />
          {!compact ? <span>Home</span> : null}
        </button>
      </footer>
    </aside>
  );
}
