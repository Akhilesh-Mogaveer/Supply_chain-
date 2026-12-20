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
          />
        );
      case "network":
        return (
          <NetworkExplorerView
            selectedCompanyId={drawerCompanyId}
            onSelectCompany={setDrawerCompanyId}
            onSimulateCompany={handleSimulateCompany}
            summary={summary}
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
        return (
          <RiskIntelligenceView
            onInspectCompany={handleInspectCompany}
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
      className={`relative isolate grid min-h-screen bg-[var(--paper)] font-sans text-[var(--ink)] transition-[grid-template-columns] duration-200 ${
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
          titleIcon={
            isSimulatorActive || activeTab === "op_overview"
              ? "play"
              : activeTab === "op_relationships" ||
                activeTab === "comb_overview" ||
                activeTab === "comb_compare"
              ? "link"
              : activeTab === "comb_exposure"
              ? "layers"
              : activeTab === "comb_components"
              ? "boxes"
              : activeTab === "comb_mapping"
              ? "network"
              : isRiskActive || activeTab === "resilience" || activeTab === "company"
              ? "shield"
              : undefined
          }
        />

        {/* Responsive Mobile Switcher (zero overflow at 375px) */}
        <div className="border-b-2 border-[var(--ink)] bg-[var(--surface)] md:hidden">
          <nav
            aria-label="Mobile Console Navigation"
            className="flex gap-1.5 overflow-x-auto px-4 py-2 pr-6"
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
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] border-2 px-2.5 text-xs transition-colors ${
                    isActive
                      ? "border-[var(--ink)] bg-[var(--accent)] font-bold text-[var(--ink)] shadow-[var(--shadow-sm)]"
                      : "border-transparent font-medium text-[var(--ink-soft)] hover:border-[var(--ink)] hover:bg-[var(--surface-alt)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Icon
                    size={14}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className={isActive ? "text-[var(--ink)]" : "text-[var(--ink-soft)]"}
                  />
                  <span>{dest.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <main className="mx-auto w-full max-w-[1640px] px-4 py-5 pr-6 sm:px-6 sm:pr-8">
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
