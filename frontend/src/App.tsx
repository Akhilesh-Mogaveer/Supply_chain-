import { useEffect, useState } from "react";
import { sccsApi } from "./api/client";
import { CompanyInspectorDrawer } from "./components/common/CompanyInspectorDrawer";
import { OperationalSimulationProvider } from "./components/common/OperationalSimulationProvider";
import { CommandSearchModal } from "./components/navigation/CommandSearchModal";
import { CommandSidebar } from "./components/navigation/CommandSidebar";
import { ConsolePageHeader } from "./components/navigation/ConsolePageHeader";
import { CompanyInspectorView } from "./components/views/CompanyInspectorView";
import { CombinedCompareView } from "./components/views/CombinedCompareView";
import { CombinedComponentScarcityView } from "./components/views/CombinedComponentScarcityView";
import { CombinedExposureExplorerView } from "./components/views/CombinedExposureExplorerView";
import { CombinedMappingExplorerView } from "./components/views/CombinedMappingExplorerView";
import { CombinedOverviewView } from "./components/views/CombinedOverviewView";
import { AlternativeWorkbenchView } from "./components/views/AlternativeWorkbenchView";
import { IntelligenceHubView } from "./components/views/IntelligenceHubView";
import { LandingPage } from "./components/views/LandingPage";
import { NetworkExplorerView } from "./components/views/NetworkExplorerView";
import { OperationalOverviewView } from "./components/views/OperationalOverviewView";
import { OperationalSimulationView } from "./components/views/OperationalSimulationView";
import { OverviewView } from "./components/views/OverviewView";
import { RelationshipExplorerView } from "./components/views/RelationshipExplorerView";
import { ResilienceAnalysisView } from "./components/views/ResilienceAnalysisView";
import { RiskIntelligenceView } from "./components/views/RiskIntelligenceView";
import { ScenarioIntelligenceView } from "./components/views/ScenarioIntelligenceView";
import { SimulationWorkbenchView } from "./components/views/SimulationWorkbenchView";
import {
  SIDEBAR_DESTINATIONS,
  findRouteByPath,
  getRouteById,
  getSidebarDestinationForTab,
} from "./navigation/routes";
import type {
  ActiveTab,
  AppMode,
  ConsoleTab,
  HealthData,
  NetworkSummaryData,
} from "./types/sccs";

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
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [refreshingExecutive, setRefreshingExecutive] = useState(false);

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
        setLastUpdated(new Date());
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setHealthError(true);
        setHealthLoading(false);
      });
  };

  const handleRefreshExecutive = () => {
    setRefreshingExecutive(true);
    setRefreshTick((t) => t + 1);
    void fetchOverviewStats().finally(() => {
      setRefreshingExecutive(false);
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

  const handleReturnHome = () => {
    setAppMode("landing");
    setCommandSearchOpen(false);
    setDrawerCompanyId(null);
    if (typeof window !== "undefined" && window.location.hash) {
      window.history.pushState(null, "", `${window.location.pathname}${window.location.search}`);
    }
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
  const activeSidebarId = getSidebarDestinationForTab(activeTab);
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
      case "executive":
        return (
          <OverviewView
            onNavigateTab={selectConsoleTab}
            onInspectCompany={handleInspectCompany}
            onRunRecommendedScenario={handleRunRecommendedScenario}
            summary={summary}
            health={health}
            healthError={healthError}
            refreshTick={refreshTick}
            onDataRefreshed={setLastUpdated}
          />
        );
      case "network":
        return (
          <NetworkExplorerView
            selectedCompanyId={drawerCompanyId}
            onSelectCompany={setDrawerCompanyId}
            onSimulateCompany={handleSimulateCompany}
            summary={summary}
            refreshTick={refreshTick}
            onDataRefreshed={setLastUpdated}
          />
        );
      case "simulator":
        return (
          <SimulationWorkbenchView
            key={`${simTargets.join(",")}|${simScenarioId ?? ""}`}
            initialTargets={simTargets}
            initialScenarioId={simScenarioId}
            onInspectCompany={handleInspectCompany}
            refreshTick={refreshTick}
            onDataRefreshed={setLastUpdated}
          />
        );
      case "risk":
        return (
          <RiskIntelligenceView
            onInspectCompany={handleInspectCompany}
            refreshTick={refreshTick}
            onDataRefreshed={setLastUpdated}
          />
        );
      case "scenarios":
        return (
          <ScenarioIntelligenceView
            onRunRecommendedScenario={handleRunRecommendedScenario}
          />
        );
      case "resilience":
        return <ResilienceAnalysisView onInspectCompany={handleInspectCompany} />;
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
      case "op_relationships":
        return <RelationshipExplorerView />;
      case "op_alternatives":
        return <AlternativeWorkbenchView />;
      case "op_simulation":
        return <OperationalSimulationView />;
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
          <CombinedMappingExplorerView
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

  const isConsoleOpen = appMode === "console";
  const isExecutiveActive = activeTab === "executive";
  const isSimulatorActive = activeTab === "simulator";
  const isRiskActive = activeTab === "risk";

  return (
    <OperationalSimulationProvider>
    <div
      className={`executive-command-console neoclassical-network-console relative isolate grid min-h-screen bg-abyss text-slate-100 transition-[grid-template-columns] duration-200 ${
        sidebarCompact
          ? "md:grid-cols-[68px_minmax(0,1fr)]"
          : "md:grid-cols-[250px_minmax(0,1fr)]"
      }`}
      data-view-mode={isConsoleOpen ? activeTab : "landing"}
    >
      {/* Command-Style Intelligence Navigation Sidebar (250px full / 68px icon-only) */}
      <CommandSidebar
        activeTab={activeTab}
        compact={sidebarCompact}
        onToggleCompact={() => setSidebarCompact((v) => !v)}
        onSelectTab={selectConsoleTab}
        onGoHome={handleReturnHome}
        variant="executive"
      />

      {/* Main Content Workspace */}
      <div className="flex min-w-0 max-w-full flex-col overflow-x-clip">
        <ConsolePageHeader
          title={currentNav.label}
          subtitle={
            isExecutiveActive
              ? "Global network topology, critical dependencies and disruption risk"
              : currentNav.subtitle
          }
          onOpenQuickSearch={() => setCommandSearchOpen(true)}
          variant="executive"
          serifTitle={true}
          titleIcon={
            isSimulatorActive
              ? "play"
              : isRiskActive || activeTab === "resilience"
              ? "shield"
              : undefined
          }
          lastUpdated={lastUpdated}
          onRefresh={handleRefreshExecutive}
          refreshing={refreshingExecutive}
          showTelemetryMeta={!isExecutiveActive}
        />

        {/* Responsive Mobile Switcher (zero overflow at 390px) */}
        <div className="border-b border-[#1A335C] bg-[#060E1F] md:hidden">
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
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                    isActive
                      ? "border-[#E5B84B]/60 bg-[#E5B84B]/15 text-[#F8F4EA]"
                      : "border-transparent text-[#879AB8] hover:text-[#F8F4EA]"
                  }`}
                >
                  <Icon
                    size={14}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className={isActive ? "text-[#E5B84B]" : "text-sky-400/75"}
                  />
                  <span>{dest.label}</span>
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
      <div className="executive-command-console neoclassical-network-console">
        <CommandSearchModal
          open={commandSearchOpen}
          onClose={() => setCommandSearchOpen(false)}
          onSelectTab={selectConsoleTab}
        />
      </div>
    ) : null}
    </OperationalSimulationProvider>
  );
}
