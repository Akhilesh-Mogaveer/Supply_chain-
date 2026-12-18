import { useEffect, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { sccsApi } from "./api/client";
import { CompanyInspectorDrawer } from "./components/common/CompanyInspectorDrawer";
import { OperationalSimulationProvider } from "./components/common/OperationalSimulationProvider";
import { StatusBadge } from "./components/common/StatusBadge";
import { CommandSearchModal } from "./components/navigation/CommandSearchModal";
import { CommandSidebar } from "./components/navigation/CommandSidebar";
import { CompanyInspectorView } from "./components/views/CompanyInspectorView";
import { CombinedCompareView } from "./components/views/CombinedCompareView";
import { CombinedComponentScarcityView } from "./components/views/CombinedComponentScarcityView";
import { CombinedExposureExplorerView } from "./components/views/CombinedExposureExplorerView";
import { CombinedMappingTraceabilityView } from "./components/views/CombinedMappingTraceabilityView";
import { CombinedOverviewView } from "./components/views/CombinedOverviewView";
import { DataEvidenceHubView } from "./components/views/DataEvidenceHubView";
import { AlternativeWorkbenchView } from "./components/views/AlternativeWorkbenchView";
import {
  OperationalCatalogFoundationView,
  OperationalCompaniesFoundationView,
  OperationalQualityFoundationView,
} from "./components/views/FoundationExplorers";
import { GlobalSearchView } from "./components/views/GlobalSearchView";
import { IntelligenceHubView } from "./components/views/IntelligenceHubView";
import { LandingPage } from "./components/views/LandingPage";
import { NetworkExplorerView } from "./components/views/NetworkExplorerView";
import { OperationalImpactView } from "./components/views/OperationalImpactView";
import { OperationalOverviewView } from "./components/views/OperationalOverviewView";
import { OperationalSimulationView } from "./components/views/OperationalSimulationView";
import { OverviewView } from "./components/views/OverviewView";
import { RelationshipExplorerView } from "./components/views/RelationshipExplorerView";
import { ResilienceAnalysisView } from "./components/views/ResilienceAnalysisView";
import { RiskIntelligenceView } from "./components/views/RiskIntelligenceView";
import { ScenarioIntelligenceView } from "./components/views/ScenarioIntelligenceView";
import { SimulationWorkbenchView } from "./components/views/SimulationWorkbenchView";
import { ValidationView } from "./components/views/ValidationView";
import {
  SIDEBAR_DESTINATIONS,
  SECTION_META,
  findRouteByPath,
  getParentHubForTab,
  getRouteById,
  getSidebarDestinationForTab,
} from "./navigation/routes";
import type {
  ActiveTab,
  AppMode,
  ConsoleTab,
  HealthData,
  IntelligenceSection,
  NetworkSummaryData,
} from "./types/sccs";

const SECTION_BADGE_VARIANT: Record<
  IntelligenceSection,
  "teal" | "emerald" | "iris"
> = {
  structural: "teal",
  operational: "emerald",
  combined: "iris",
};

export default function App() {
  const initialRoute =
    typeof window !== "undefined" ? findRouteByPath(window.location.hash) : undefined;
  const [appMode, setAppMode] = useState<AppMode>(initialRoute ? "console" : "landing");
  const [activeTab, setActiveTab] = useState<ActiveTab>(
    initialRoute ? initialRoute.id : "executive"
  );
  const [health, setHealth] = useState<HealthData | null>(null);
  const [summary, setSummary] = useState<NetworkSummaryData | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState(false);

  const [drawerCompanyId, setDrawerCompanyId] = useState<string | null>(null);
  const [inspectorCompanyId, setInspectorCompanyId] = useState<string>("nvda");
  const [simTargets, setSimTargets] = useState<string[]>(["nvda"]);
  const [simScenarioId, setSimScenarioId] = useState<string | undefined>(undefined);
  const [compareCompanyIds, setCompareCompanyIds] = useState<string[]>(["nvda", "tsm", "mu"]);
  const [sidebarCompact, setSidebarCompact] = useState(false);
  const [commandSearchOpen, setCommandSearchOpen] = useState(false);

  const selectConsoleTab = (tab: ActiveTab) => {
    const route = getRouteById(tab);
    setActiveTab(route.id);
    setAppMode("console");
    if (typeof window !== "undefined") {
      const targetHash = `#${route.path}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, "", targetHash);
      }
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncFromHash = () => {
      const matched = findRouteByPath(window.location.hash);
      if (matched) {
        setActiveTab(matched.id);
        setAppMode("console");
      } else if (!window.location.hash) {
        setAppMode("landing");
      }
    };
    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener("popstate", syncFromHash);
    return () => {
      window.removeEventListener("hashchange", syncFromHash);
      window.removeEventListener("popstate", syncFromHash);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || appMode !== "console") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [appMode]);

  const fetchOverviewStats = (signal?: AbortSignal) => {
    return Promise.all([
      sccsApi.getHealth(signal),
      sccsApi.getNetworkSummary(signal),
    ])
      .then(([healthRes, sumRes]) => {
        setHealth(healthRes.data);
        setSummary(sumRes.data);
        setHealthError(false);
        setHealthLoading(false);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setHealthError(true);
        setHealthLoading(false);
      });
  };

  const handleRetryOverviewStats = () => {
    setHealthLoading(true);
    void fetchOverviewStats();
  };

  useEffect(() => {
    const controller = new AbortController();
    void fetchOverviewStats(controller.signal);
    return () => controller.abort();
  }, []);

  const handleEnterConsole = (targetTab: ConsoleTab = "executive") => {
    selectConsoleTab(targetTab);
  };

  const handleInspectCompany = (companyId: string) => {
    setInspectorCompanyId(companyId);
    if (activeTab !== "company") {
      setDrawerCompanyId(companyId);
    }
  };

  const handleSimulateCompany = (companyId: string) => {
    setSimTargets([companyId]);
    setSimScenarioId(undefined);
    selectConsoleTab("simulator");
  };

  const handleRunRecommendedScenario = (targetIds: string[], scenarioId: string) => {
    setSimTargets(targetIds);
    setSimScenarioId(scenarioId);
    selectConsoleTab("simulator");
  };

  if (appMode === "landing") {
    return (
      <LandingPage
        health={health}
        summary={summary}
        loading={healthLoading}
        error={healthError}
        onRetryStats={handleRetryOverviewStats}
        onEnterConsole={handleEnterConsole}
      />
    );
  }

  const currentNav = getRouteById(activeTab);
  const currentSection = currentNav.section;
  const activeSidebarId = getSidebarDestinationForTab(activeTab);
  const parentHub = getParentHubForTab(activeTab);
  const showSideDrawer = Boolean(
    drawerCompanyId && activeTab !== "network" && activeTab !== "company"
  );

  const renderMainView = () => {
    switch (activeTab) {
      case "hub_structural":
        return (
          <IntelligenceHubView
            section="structural"
            health={health}
            summary={summary}
            onNavigateTab={selectConsoleTab}
          />
        );
      case "hub_operational":
        return (
          <IntelligenceHubView
            section="operational"
            health={health}
            summary={summary}
            onNavigateTab={selectConsoleTab}
          />
        );
      case "hub_combined":
        return (
          <IntelligenceHubView
            section="combined"
            health={health}
            summary={summary}
            onNavigateTab={selectConsoleTab}
          />
        );
      case "hub_search":
        return <GlobalSearchView onNavigateTab={selectConsoleTab} />;
      case "hub_data_evidence":
        return <DataEvidenceHubView onNavigateTab={selectConsoleTab} />;
      case "executive":
        return (
          <OverviewView
            onNavigateTab={selectConsoleTab}
            onInspectCompany={handleInspectCompany}
            onRunRecommendedScenario={handleRunRecommendedScenario}
          />
        );
      case "network":
        return (
          <NetworkExplorerView
            selectedCompanyId={drawerCompanyId}
            onSelectCompany={setDrawerCompanyId}
            onSimulateCompany={handleSimulateCompany}
          />
        );
      case "simulator":
        return (
          <SimulationWorkbenchView
            key={`${simTargets.join(",")}|${simScenarioId ?? ""}`}
            initialTargets={simTargets}
            initialScenarioId={simScenarioId}
            onInspectCompany={handleInspectCompany}
          />
        );
      case "risk":
        return <RiskIntelligenceView onInspectCompany={handleInspectCompany} />;
      case "scenarios":
        return (
          <ScenarioIntelligenceView
            onRunRecommendedScenario={handleRunRecommendedScenario}
          />
        );
      case "resilience":
        return <ResilienceAnalysisView onInspectCompany={handleInspectCompany} />;
      case "validation":
        return <ValidationView onInspectCompany={handleInspectCompany} />;
      case "company":
        return (
          <CompanyInspectorView
            companyId={inspectorCompanyId}
            onSelectCompany={setInspectorCompanyId}
            onSimulateCompany={handleSimulateCompany}
          />
        );
      case "op_overview":
        return <OperationalOverviewView onNavigateTab={selectConsoleTab} />;
      case "op_industries":
        return <OperationalOverviewView onNavigateTab={selectConsoleTab} />;
      case "op_companies":
        return <OperationalCompaniesFoundationView />;
      case "op_catalog":
        return <OperationalCatalogFoundationView />;
      case "op_quality":
        return <OperationalQualityFoundationView />;
      case "op_relationships":
        return <RelationshipExplorerView />;
      case "op_alternatives":
        return <AlternativeWorkbenchView />;
      case "op_simulation":
        return <OperationalSimulationView />;
      case "op_impact":
        return <OperationalImpactView onNavigateTab={selectConsoleTab} />;
      case "comb_overview":
        return (
          <CombinedOverviewView
            onNavigateTab={selectConsoleTab}
            onInspectCompany={handleInspectCompany}
          />
        );
      case "comb_exposure":
        return (
          <CombinedExposureExplorerView
            onNavigateTab={selectConsoleTab}
            onInspectStructural={handleInspectCompany}
            onSendToCompare={(ids) => {
              setCompareCompanyIds(ids);
              selectConsoleTab("comb_compare");
            }}
          />
        );
      case "comb_mapping":
        return (
          <CombinedMappingTraceabilityView
            mode="mapping"
            onInspectStructural={handleInspectCompany}
          />
        );
      case "comb_traceability":
        return (
          <CombinedMappingTraceabilityView
            mode="traceability"
            onInspectStructural={handleInspectCompany}
          />
        );
      case "comb_components":
        return (
          <CombinedComponentScarcityView
            onNavigateTab={selectConsoleTab}
            onInspectStructural={handleInspectCompany}
          />
        );
      case "comb_compare":
        return (
          <CombinedCompareView
            initialCompanyIds={compareCompanyIds}
            onInspectStructural={handleInspectCompany}
          />
        );
    }
  };

  const isExecutive = activeTab === "executive";

  return (
    <OperationalSimulationProvider>
    <div
      className={`relative isolate grid min-h-screen bg-[#020816] text-slate-100 transition-[grid-template-columns] duration-200 ${
        sidebarCompact
          ? "md:grid-cols-[68px_minmax(0,1fr)]"
          : "md:grid-cols-[250px_minmax(0,1fr)]"
      }`}
    >
      {/* Persistent Cosmic Deep-Space Backdrop behind Sidebar, Header & Glass Panels */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-20 overflow-hidden"
      >
        <img
          src="/assets/sccs/backgrounds/sccs-cosmic-bg.png"
          alt=""
          className={`h-full w-full object-cover object-bottom transition-opacity duration-300 ${
            isExecutive ? "opacity-42" : "opacity-18"
          }`}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 75% 58% at 62% 24%, rgba(14, 116, 144, 0.09) 0%, rgba(2, 7, 19, 0.72) 66%, rgba(2, 6, 16, 0.88) 100%)",
          }}
        />
      </div>

      {/* Command-Style Intelligence Sidebar (250px full / 68px icon-only) */}
      <CommandSidebar
        activeTab={activeTab}
        compact={sidebarCompact}
        onToggleCompact={() => setSidebarCompact((v) => !v)}
        onSelectTab={selectConsoleTab}
        onOpenCommandSearch={() => setCommandSearchOpen(true)}
        health={health}
        healthError={healthError}
      />

      {/* Main Content Workspace */}
      <div className="flex min-w-0 max-w-full flex-col overflow-x-clip">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 overflow-hidden border-b border-cyan-300/16 bg-[#040D1E]/62 px-4 py-3 backdrop-blur-xl shadow-[inset_0_-1px_0_rgba(56,189,248,0.08)] sm:px-7 sm:py-3.5">
          {/* Subtle Earth Horizon Backdrop inside Dashboard Header */}
          <img
            src="/assets/sccs/overlays/header-earth-overlay.jpg"
            alt=""
            aria-hidden="true"
            className={`cosmic-horizon-mask pointer-events-none absolute -top-6 right-0 -z-10 h-36 w-[780px] max-w-full object-cover object-center mix-blend-screen transition-opacity duration-300 ${
              isExecutive ? "opacity-40" : "opacity-18"
            }`}
          />

          <div className="min-w-0">
            {/* Breadcrumb Navigation */}
            <nav
              aria-label="Breadcrumb"
              className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400"
            >
              <button
                type="button"
                onClick={() => selectConsoleTab("executive")}
                className="font-medium text-cyan-200/80 transition-colors hover:text-white"
              >
                Executive Dashboard
              </button>
              {parentHub ? (
                <>
                  <ChevronRight size={12} aria-hidden="true" className="text-slate-500" />
                  <button
                    type="button"
                    onClick={() => selectConsoleTab(parentHub.id)}
                    className="font-medium text-cyan-200/80 transition-colors hover:text-white"
                  >
                    {parentHub.label}
                  </button>
                </>
              ) : null}
              {activeTab !== "executive" ? (
                <>
                  <ChevronRight size={12} aria-hidden="true" className="text-slate-500" />
                  <span className="font-medium text-slate-100">{currentNav.label}</span>
                </>
              ) : null}
            </nav>

            <div className="mb-1 flex flex-wrap items-center gap-2">
              {currentSection ? (
                <StatusBadge
                  label={SECTION_META[currentSection].label}
                  variant={SECTION_BADGE_VARIANT[currentSection]}
                  showIcon={false}
                />
              ) : (
                <StatusBadge
                  label={activeTab === "hub_search" ? "Module Directory" : "Governance & Provenance"}
                  variant={activeTab === "hub_search" ? "teal" : "emerald"}
                  showIcon={false}
                />
              )}
              <span className="hidden font-mono text-[11px] text-cyan-200/60 sm:inline">
                {currentNav.path}
              </span>
            </div>
            <h1 className="m-0 font-display text-base font-semibold tracking-tight text-slate-50 sm:text-lg">
              {currentNav.label}
            </h1>
            <p className="m-0 max-w-3xl text-xs leading-relaxed text-slate-300/80">
              {currentNav.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCommandSearchOpen(true)}
              aria-label="Open global command search (Ctrl+K)"
              className="inline-flex h-8 items-center gap-2 rounded-lg border border-cyan-300/24 bg-[#071730]/70 px-2.5 text-xs text-slate-200 backdrop-blur-md transition-colors hover:border-cyan-300/55 hover:text-white"
            >
              <Search size={13} className="text-cyan-300" aria-hidden="true" />
              <span className="hidden sm:inline">Quick Search</span>
              <span className="rounded border border-sky-300/20 bg-[#040E22] px-1 py-0.5 font-mono text-[9px] text-cyan-200/85">
                Ctrl+K
              </span>
            </button>
            {health ? (
              <span className="rounded-lg border border-cyan-300/22 bg-[#071730]/60 px-2.5 py-1 font-mono text-xs tabular-nums text-cyan-100/85 backdrop-blur-md">
                Master graph {health.master_graph_nodes} firms · {health.master_graph_edges} links
              </span>
            ) : null}
            {showSideDrawer ? (
              <button
                type="button"
                onClick={() => setDrawerCompanyId(null)}
                className="h-8 rounded-lg border border-cyan-300/30 bg-[#081934]/80 px-3 text-xs font-medium text-cyan-100 transition-colors hover:border-cyan-300/60"
              >
                Close inspector ({drawerCompanyId})
              </button>
            ) : null}
          </div>
        </header>

        {/* Responsive Mobile 7-Destination Switcher (zero overflow at 390px) */}
        <div className="border-b border-cyan-300/14 bg-[#040E21]/82 backdrop-blur-md md:hidden">
          <nav
            aria-label="Mobile Console Navigation"
            className="flex gap-1.5 overflow-x-auto px-4 py-2"
          >
            {SIDEBAR_DESTINATIONS.map((dest) => {
              const Icon = dest.icon;
              const isActive = activeSidebarId === dest.navId;
              return (
                <button
                  key={dest.navId}
                  type="button"
                  aria-current={activeTab === dest.targetTab ? "page" : undefined}
                  onClick={() => selectConsoleTab(dest.targetTab)}
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    isActive
                      ? "border-cyan-300/40 bg-cyan-400/15 text-slate-100"
                      : "border-transparent text-[#A8B5C8] hover:text-slate-100"
                  }`}
                >
                  <Icon
                    size={14}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className={isActive ? "text-cyan-300" : "text-slate-400"}
                  />
                  <span>{dest.label}</span>
                  {dest.badge === "Live" ? (
                    <span className="rounded border border-emerald-400/25 bg-emerald-400/10 px-1 py-0.5 font-mono text-[9px] text-emerald-300">
                      Live
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <main className="mx-auto w-full max-w-[1640px] px-4 py-5 sm:px-6">
          <div className={showSideDrawer ? "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]" : ""}>
            <div className="min-w-0">{renderMainView()}</div>

            {showSideDrawer ? (
              <CompanyInspectorDrawer
                companyId={drawerCompanyId}
                onClose={() => setDrawerCompanyId(null)}
                onSelectCompany={handleInspectCompany}
                onSimulateCompany={handleSimulateCompany}
              />
            ) : null}
          </div>
        </main>
      </div>
    </div>
    {commandSearchOpen ? (
      <CommandSearchModal
        open={commandSearchOpen}
        onClose={() => setCommandSearchOpen(false)}
        onSelectTab={selectConsoleTab}
      />
    ) : null}
    </OperationalSimulationProvider>
  );
}
