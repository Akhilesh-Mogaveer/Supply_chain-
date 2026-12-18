import { useRef, useState } from "react";
import {
  Activity,
  ChevronDown,
  ChevronRight,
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
import type { ActiveTab, HealthData, IntelligenceSection } from "../../types/sccs";

interface CommandSidebarProps {
  activeTab: ActiveTab;
  compact: boolean;
  onToggleCompact: () => void;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenCommandSearch: () => void;
  health: HealthData | null;
  healthError: boolean;
}

const GROUPS: Array<{ id: SidebarGroup; label: string }> = [
  { id: "home", label: "HOME" },
  { id: "intelligence", label: "INTELLIGENCE" },
  { id: "tools", label: "TOOLS" },
];

interface TooltipState {
  label: string;
  badge?: string;
  top: number;
}

/**
 * Command-Style Intelligence Navigation sidebar supporting full (~250px) and
 * compact icon-only (~68px) modes, three-level grouping (HOME / INTELLIGENCE / TOOLS),
 * auto-expanding active intelligence categories, tooltips in compact mode,
 * and a fixed compact System Status footer.
 */
export function CommandSidebar({
  activeTab,
  compact,
  onToggleCompact,
  onSelectTab,
  onOpenCommandSearch,
  health,
  healthError,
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
      className={`sticky top-0 z-30 hidden h-screen flex-col justify-between overflow-visible border-r border-cyan-300/14 bg-[#040D1E]/80 py-3.5 backdrop-blur-xl shadow-[inset_-1px_0_0_rgba(125,211,252,0.07)] transition-[padding] duration-200 md:flex ${
        compact ? "px-2" : "px-2.5"
      }`}
    >
      {/* Floating HUD Tooltip for Compact Icon-Only Mode (never clipped by scroll containers) */}
      {compact && tooltip ? (
        <div
          role="tooltip"
          style={{ top: tooltip.top }}
          className="pointer-events-none absolute left-[calc(100%+10px)] z-50 -translate-y-1/2 whitespace-nowrap rounded-lg border border-cyan-300/35 bg-[#06152B]/95 px-2.5 py-1.5 text-xs font-medium text-slate-100 shadow-[0_8px_24px_rgba(2,6,18,0.75)] backdrop-blur-md"
        >
          <span>{tooltip.label}</span>
          {tooltip.badge ? (
            <span className="ml-2 rounded border border-emerald-400/30 bg-emerald-400/12 px-1 py-0.5 font-mono text-[9px] text-emerald-300">
              {tooltip.badge}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {/* Brand Header + Full/Compact Toggle */}
        <div
          className={`flex items-center border-b border-cyan-300/14 pb-3 ${
            compact ? "flex-col gap-2 px-0.5" : "justify-between gap-2 px-1.5"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              aria-hidden="true"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-cyan-300/35 bg-cyan-400/12 text-cyan-200 shadow-[inset_0_1px_0_rgba(186,230,253,0.28),0_0_14px_rgba(34,211,238,0.14)]"
            >
              <Activity size={15} strokeWidth={1.6} />
            </div>
            {!compact ? (
              <div className="min-w-0">
                <p className="m-0 truncate font-display text-sm font-semibold tracking-tight text-slate-50">
                  SCCS Console
                </p>
                <p className="m-0 truncate text-[11px] text-cyan-200/65">
                  Command Navigation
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
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-sky-300/18 bg-[#081730]/65 text-slate-300 transition-colors hover:border-cyan-300/45 hover:text-white"
          >
            {compact ? (
              <PanelLeftOpen size={14} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={14} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Scrollable Three-Level Hierarchy Navigation */}
        <nav
          aria-label="Primary Destinations"
          className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto pr-0.5"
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
                    className="mx-2 my-0.5 border-t border-cyan-300/12"
                  />
                ) : (
                  <div className="px-2 pb-0.5">
                    <span className="font-mono text-[10px] font-semibold tracking-[0.16em] text-sky-300/55 uppercase">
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
                        className={`relative flex items-center rounded-lg border transition-all duration-150 ${
                          isActiveGroup
                            ? "border-cyan-300/35 bg-gradient-to-r from-cyan-400/16 via-sky-500/10 to-violet-500/14 text-white shadow-[inset_0_1px_0_rgba(186,230,253,0.20),0_0_12px_rgba(34,211,238,0.08)]"
                            : "border-transparent text-[#A8B5C8] hover:border-sky-300/14 hover:bg-sky-400/[0.07] hover:text-slate-100"
                        }`}
                      >
                        {/* Subtle Left Active Rail Indicator */}
                        {isActiveGroup ? (
                          <span
                            aria-hidden="true"
                            className="absolute left-0.5 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.75)]"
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
                            showCompactTooltip(
                              e.currentTarget,
                              dest.shortcut ? `${dest.label} (${dest.shortcut})` : dest.label,
                              dest.badge
                            )
                          }
                          onMouseLeave={() => setTooltip(null)}
                          onFocus={(e) =>
                            showCompactTooltip(
                              e.currentTarget,
                              dest.shortcut ? `${dest.label} (${dest.shortcut})` : dest.label,
                              dest.badge
                            )
                          }
                          onBlur={() => setTooltip(null)}
                          className={`flex h-8.5 min-w-0 flex-1 items-center gap-2 text-left text-xs font-medium focus-visible:rounded-lg ${
                            compact ? "justify-center px-0" : "px-2"
                          }`}
                        >
                          <Icon
                            size={15}
                            strokeWidth={1.6}
                            aria-hidden="true"
                            className={
                              isActiveGroup
                                ? "shrink-0 text-cyan-300"
                                : "shrink-0 text-slate-400"
                            }
                          />
                          {!compact ? <span className="truncate">{dest.label}</span> : null}
                        </button>

                        {!compact && dest.badge === "Live" ? (
                          <span className="mr-0.5 shrink-0 rounded border border-emerald-400/25 bg-emerald-400/10 px-1 py-0.5 font-mono text-[8.5px] text-emerald-300">
                            Live
                          </span>
                        ) : null}

                        {!compact && dest.shortcut ? (
                          <button
                            type="button"
                            onClick={onOpenCommandSearch}
                            aria-label="Open command search palette (Ctrl+K)"
                            title="Open Quick Search (Ctrl+K)"
                            className="mr-1.5 shrink-0 rounded border border-cyan-300/24 bg-[#071832]/80 px-1.5 py-0.5 font-mono text-[9px] text-cyan-200/85 transition-colors hover:border-cyan-300/60 hover:text-white"
                          >
                            {dest.shortcut}
                          </button>
                        ) : null}

                        {!compact && section ? (
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            aria-label={`Toggle ${dest.label} modules`}
                            onClick={() => toggleSection(section)}
                            className="mr-1 grid h-5 w-5 shrink-0 place-items-center rounded text-slate-400 transition-colors hover:bg-sky-400/10 hover:text-white"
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
                          className="ml-3.5 flex flex-col gap-0.5 border-l border-cyan-300/18 pl-2.5 py-0.5"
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
                                className={`relative flex h-7 w-full items-center justify-between gap-1.5 rounded-md px-2 text-left text-[11.5px] transition-colors ${
                                  isModActive
                                    ? "bg-cyan-400/14 font-medium text-cyan-100"
                                    : "text-slate-400 hover:bg-sky-400/8 hover:text-slate-100"
                                }`}
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  <ModIcon
                                    size={13}
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                    className={
                                      isModActive ? "shrink-0 text-cyan-300" : "shrink-0 text-slate-500"
                                    }
                                  />
                                  <span className="truncate">{mod.label}</span>
                                </span>
                                {mod.badge === "Live" ? (
                                  <span
                                    aria-hidden="true"
                                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400/85"
                                  />
                                ) : null}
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

      {/* Fixed Compact System Status Footer (Not a Navigation Destination) */}
      <footer
        aria-label="System Status"
        className="border-t border-cyan-300/14 pt-2.5"
      >
        {compact ? (
          <div
            tabIndex={0}
            aria-label={`System Status: ${health?.status ?? (healthError ? "Offline" : "Connecting")}`}
            onMouseEnter={(e) =>
              showCompactTooltip(
                e.currentTarget,
                `System ${health?.status ?? (healthError ? "Offline" : "Connecting")}${
                  health ? ` · ${health.master_graph_nodes}n/${health.master_graph_edges}e` : ""
                }`
              )
            }
            onMouseLeave={() => setTooltip(null)}
            onFocus={(e) =>
              showCompactTooltip(
                e.currentTarget,
                `System ${health?.status ?? (healthError ? "Offline" : "Connecting")}`
              )
            }
            onBlur={() => setTooltip(null)}
            className="cosmic-glass-tile mx-auto flex h-9 w-10 items-center justify-center rounded-lg border border-sky-300/16"
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                health
                  ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                  : healthError
                    ? "bg-rose-400"
                    : "bg-cyan-400"
              }`}
            />
          </div>
        ) : (
          <div className="cosmic-glass-tile flex flex-col gap-1 rounded-xl border border-sky-300/16 px-2.5 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                System Status
              </span>
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-medium ${
                  health
                    ? "text-emerald-300"
                    : healthError
                      ? "text-rose-300"
                      : "text-cyan-300"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    health
                      ? "bg-emerald-400"
                      : healthError
                        ? "bg-rose-400"
                        : "bg-cyan-400"
                  }`}
                />
                {health ? health.status : healthError ? "Offline" : "Connecting"}
              </span>
            </div>
            <div className="font-mono text-[10px] tabular-nums text-slate-400">
              {health
                ? `${health.master_graph_nodes ?? "—"} nodes · ${health.master_graph_edges ?? "—"} edges · v${health.app_version}`
                : "FastAPI /api/v1 telemetry"}
            </div>
          </div>
        )}
      </footer>
    </aside>
  );
}
