import { useEffect, useState } from "react";
import { Activity, ArrowLeft } from "lucide-react";
import { sccsApi } from "./api/client";
import { CompanyInspectorDrawer } from "./components/common/CompanyInspectorDrawer";
import { OperationalSimulationProvider } from "./components/common/OperationalSimulationProvider";
import { StatusBadge } from "./components/common/StatusBadge";
import { CompanyInspectorView } from "./components/views/CompanyInspectorView";
import { CombinedCompareView } from "./components/views/CombinedCompareView";
import { CombinedComponentScarcityView } from "./components/views/CombinedComponentScarcityView";
import { CombinedExposureExplorerView } from "./components/views/CombinedExposureExplorerView";
import { CombinedMappingTraceabilityView } from "./components/views/CombinedMappingTraceabilityView";
import { CombinedOverviewView } from "./components/views/CombinedOverviewView";
import { AlternativeWorkbenchView } from "./components/views/AlternativeWorkbenchView";
import {
  OperationalCatalogFoundationView,
  OperationalCompaniesFoundationView,
  OperationalQualityFoundationView,
} from "./components/views/FoundationExplorers";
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
  NAV_ROUTES,
  SECTION_META,
  findRouteByPath,
  getRouteById,
} from "./navigation/routes";
import type {
  AppMode,
  ConsoleTab,
  HealthData,
  IntelligenceSection,
  NetworkSummaryData,
} from "./types/sccs";

const SECTION_ORDER: IntelligenceSection[] = [
  "structural",
  "operational",
  "combined",
];

const SECTION_DEFAULT_TAB: Record<IntelligenceSection, ConsoleTab> = {
  structural: "executive",
  operational: "op_overview",
  combined: "comb_overview",
};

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
  const [activeTab, setActiveTab] = useState<ConsoleTab>(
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

  const selectConsoleTab = (tab: ConsoleTab) => {
    const route = getRouteById(tab);
    setActiveTab(route.id);
    setAppMode("console");
    if (typeof window !== "undefined") {
      const targetHash = `#${route.path}`;
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, "", targetHash);
      }
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onHashChange = () => {
      const matched = findRouteByPath(window.location.hash);
      if (matched) {
        setActiveTab(matched.id);
        setAppMode("console");
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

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

  const handleReturnLanding = () => {
    setAppMode("landing");
    if (typeof window !== "undefined" && window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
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
  const currentSection = currentNav.section;
  const activeSectionRoutes = NAV_ROUTES.filter((r) => r.section === currentSection);
  const showSideDrawer = Boolean(
    drawerCompanyId && activeTab !== "network" && activeTab !== "company"
  );

  const renderMainView = () => {
    switch (activeTab) {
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

  return (
    <OperationalSimulationProvider>
    <div className="grid min-h-screen bg-abyss text-slate-100 md:grid-cols-[296px_minmax(0,1fr)]">
      {/* Desktop Clearinghouse Sidebar with 3 Intelligence Groups */}
      <aside
        aria-label="Primary Console Navigation"
        className="sticky top-0 hidden h-screen flex-col justify-between border-r border-seam bg-basalt px-3 py-3 md:flex"
      >
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-0.5">
          <div className="flex items-center gap-2.5 border-b border-seam px-2 pb-2.5">
            <div
              aria-hidden="true"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-seam-strong bg-carbon text-teal-300"
            >
              <Activity size={15} strokeWidth={1.5} />
            </div>
            <div>
              <p className="m-0 font-display text-sm font-medium tracking-tight text-slate-100">
                SCCS Console
              </p>
              <p className="m-0 text-[11px] text-[#7C8CA4]">Systemic Contagion Atlas</p>
            </div>
          </div>

          <nav aria-label="Intelligence Modules" className="flex flex-col gap-3">
            {SECTION_ORDER.map((sectionKey) => {
              const meta = SECTION_META[sectionKey];
              const items = NAV_ROUTES.filter((r) => r.section === sectionKey);
              return (
                <div key={sectionKey} className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between px-2 pb-0.5">
                    <span className="text-[10px] font-semibold tracking-wider text-[#7C8CA4] uppercase">
                      {meta.label}
                    </span>
                    <span className="font-mono text-[10px] text-[#64748B]">
                      {items.length}
                    </span>
                  </div>
                  {items.map((item) => {
                    const Icon = item.icon;
                    const current = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={item.label}
                        aria-current={current ? "page" : undefined}
                        onClick={() => selectConsoleTab(item.id)}
                        className={`flex h-7 w-full items-center justify-between gap-1.5 rounded-md px-2 text-left text-xs font-medium transition-colors duration-150 ${
                          current
                            ? "bg-graphite text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                            : "text-[#A8B5C8] hover:bg-carbon hover:text-slate-100"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <Icon
                            size={14}
                            strokeWidth={1.5}
                            aria-hidden="true"
                            className={current ? "shrink-0 text-teal-300" : "shrink-0 text-[#7C8CA4]"}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge === "Live" ? (
                          <span className="shrink-0 rounded bg-teal-400/10 px-1.5 py-0.5 font-mono text-[9px] text-teal-300">
                            Live
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2 border-t border-seam px-1 pt-2.5">
          <button
            type="button"
            onClick={handleReturnLanding}
            className="inline-flex h-8 items-center gap-2 rounded-lg border border-seam-strong bg-carbon px-2.5 text-xs font-medium text-[#A8B5C8] transition-colors duration-150 hover:border-white/25 hover:text-slate-100"
          >
            <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Overview landing</span>
          </button>

          <div className="flex items-center justify-between px-1">
            <span className="text-xs text-[#7C8CA4]">FastAPI status</span>
            {health ? (
              <StatusBadge label={health.status} />
            ) : healthError ? (
              <StatusBadge label="Offline" variant="crimson" />
            ) : (
              <StatusBadge label="Connecting" variant="teal" />
            )}
          </div>
          {health ? (
            <div className="px-1 font-mono text-xs tabular-nums text-[#7C8CA4]">
              {health.master_graph_nodes ?? "—"} nodes · {health.master_graph_edges ?? "—"} edges
              <br />
              v{health.app_version} · {health.environment}
            </div>
          ) : null}
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex min-w-0 max-w-full flex-col overflow-x-clip">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-seam bg-abyss/95 px-4 py-2.5 backdrop-blur-sm sm:px-6 sm:py-3">
          <div className="min-w-0">
            <div className="mb-0.5 flex flex-wrap items-center gap-2">
              <StatusBadge
                label={SECTION_META[currentSection].label}
                variant={SECTION_BADGE_VARIANT[currentSection]}
                showIcon={false}
              />
              <span className="hidden font-mono text-[11px] text-[#7C8CA4] sm:inline">
                {currentNav.path}
              </span>
            </div>
            <h1 className="m-0 font-display text-base font-medium tracking-tight text-slate-100 sm:text-lg">
              {currentNav.label}
            </h1>
            <p className="m-0 max-w-3xl text-xs leading-relaxed text-[#8B9BB4]">
              {currentNav.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleReturnLanding}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-seam-strong bg-basalt px-2.5 text-xs text-[#A8B5C8] md:hidden"
            >
              <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Landing</span>
            </button>
            {health ? (
              <span className="font-mono text-xs tabular-nums text-[#7C8CA4]">
                Master graph {health.master_graph_nodes} firms · {health.master_graph_edges} links
              </span>
            ) : null}
            {showSideDrawer ? (
              <button
                type="button"
                onClick={() => setDrawerCompanyId(null)}
                className="h-8 rounded-lg border border-seam-strong bg-carbon px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25"
              >
                Close inspector ({drawerCompanyId})
              </button>
            ) : null}
          </div>
        </header>

        {/* Mobile Domain Switcher + Scrollable Module Strip (zero overflow at 390px) */}
        <div className="flex flex-col border-b border-seam bg-basalt md:hidden">
          <div
            role="tablist"
            aria-label="Intelligence Systems"
            className="flex gap-1.5 overflow-x-auto border-b border-seam/60 px-4 py-2"
          >
            {SECTION_ORDER.map((sectionKey) => {
              const meta = SECTION_META[sectionKey];
              const isCurrentSection = currentSection === sectionKey;
              return (
                <button
                  key={sectionKey}
                  type="button"
                  role="tab"
                  aria-selected={isCurrentSection}
                  onClick={() => selectConsoleTab(SECTION_DEFAULT_TAB[sectionKey])}
                  className={`inline-flex h-7 shrink-0 items-center rounded-md border px-2.5 text-xs font-medium transition-colors ${
                    isCurrentSection
                      ? "border-teal-400/40 bg-teal-400/10 text-teal-200"
                      : "border-seam-strong bg-carbon text-[#A8B5C8]"
                  }`}
                >
                  {meta.shortLabel}
                </button>
              );
            })}
          </div>

          <nav
            aria-label="Mobile Console Navigation"
            className="flex gap-1.5 overflow-x-auto px-4 py-2"
          >
            {activeSectionRoutes.map((item) => {
              const Icon = item.icon;
              const current = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={current ? "page" : undefined}
                  onClick={() => selectConsoleTab(item.id)}
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    current
                      ? "border-white/20 bg-graphite text-slate-100"
                      : "border-transparent text-[#A8B5C8] hover:text-slate-100"
                  }`}
                >
                  <Icon
                    size={15}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className={current ? "text-teal-300" : "text-[#7C8CA4]"}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <main className="mx-auto w-full max-w-[1520px] px-4 py-6 sm:px-8">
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
    </OperationalSimulationProvider>
  );
}
