import { useEffect, useState } from "react";
import {
  Activity,
  ArrowLeft,
  GitBranch,
  Layers,
  LayoutDashboard,
  Network,
  ShieldAlert,
  ShieldCheck,
  Target,
  Zap,
} from "lucide-react";
import { sccsApi } from "./api/client";
import { CompanyInspectorDrawer } from "./components/common/CompanyInspectorDrawer";
import { StatusBadge } from "./components/common/StatusBadge";
import { CompanyInspectorView } from "./components/views/CompanyInspectorView";
import { LandingPage } from "./components/views/LandingPage";
import { NetworkExplorerView } from "./components/views/NetworkExplorerView";
import { OverviewView } from "./components/views/OverviewView";
import { ResilienceAnalysisView } from "./components/views/ResilienceAnalysisView";
import { RiskIntelligenceView } from "./components/views/RiskIntelligenceView";
import { ScenarioIntelligenceView } from "./components/views/ScenarioIntelligenceView";
import { SimulationWorkbenchView } from "./components/views/SimulationWorkbenchView";
import { ValidationView } from "./components/views/ValidationView";
import type {
  AppMode,
  ConsoleTab,
  HealthData,
  NetworkSummaryData,
} from "./types/sccs";

interface NavDef {
  id: ConsoleTab;
  label: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavDef[] = [
  {
    id: "executive",
    label: "Executive Intelligence",
    subtitle: "Master topology KPIs, top critical suppliers & risk scatter landscape",
    icon: LayoutDashboard,
  },
  {
    id: "network",
    label: "Network Explorer",
    subtitle: "Interactive directed graph canvas & company adjacency directory",
    icon: Network,
  },
  {
    id: "simulator",
    label: "Simulation Workbench",
    subtitle: "Single & multi-supplier simultaneous BFS disruption cascades",
    icon: Zap,
  },
  {
    id: "risk",
    label: "Risk Intelligence Center",
    subtitle: "Phase 5 criticality decomposition & structural vulnerability ranking",
    icon: ShieldAlert,
  },
  {
    id: "scenarios",
    label: "Scenario Intelligence",
    subtitle: "Phase 5 curated multi-disruption strategies & consistent comparison",
    icon: Layers,
  },
  {
    id: "resilience",
    label: "Structural Resilience",
    subtitle: "Phase 3 unaffected recorded supplier audit across cascade tiers",
    icon: GitBranch,
  },
  {
    id: "validation",
    label: "Model Validation",
    subtitle: "Phase 6 weight sensitivity, rank stability & synthetic checks",
    icon: ShieldCheck,
  },
  {
    id: "company",
    label: "Company Inspector",
    subtitle: "Deep-dive upstream suppliers, downstream customers & risk breakdown",
    icon: Target,
  },
];

export default function App() {
  const [appMode, setAppMode] = useState<AppMode>("landing");
  const [activeTab, setActiveTab] = useState<ConsoleTab>("executive");
  const [health, setHealth] = useState<HealthData | null>(null);
  const [summary, setSummary] = useState<NetworkSummaryData | null>(null);
  const [healthError, setHealthError] = useState(false);

  const [drawerCompanyId, setDrawerCompanyId] = useState<string | null>(null);
  const [inspectorCompanyId, setInspectorCompanyId] = useState<string>("nvda");
  const [simTargets, setSimTargets] = useState<string[]>(["nvda"]);
  const [simScenarioId, setSimScenarioId] = useState<string | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      sccsApi.getHealth(controller.signal),
      sccsApi.getNetworkSummary(controller.signal),
    ])
      .then(([healthRes, sumRes]) => {
        setHealth(healthRes.data);
        setSummary(sumRes.data);
        setHealthError(false);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setHealthError(true);
      });
    return () => controller.abort();
  }, []);

  const handleEnterConsole = (targetTab: ConsoleTab = "executive") => {
    setActiveTab(targetTab);
    setAppMode("console");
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
    setActiveTab("simulator");
    setAppMode("console");
  };

  const handleRunRecommendedScenario = (targetIds: string[], scenarioId: string) => {
    setSimTargets(targetIds);
    setSimScenarioId(scenarioId);
    setActiveTab("simulator");
    setAppMode("console");
  };

  if (appMode === "landing") {
    return (
      <LandingPage
        health={health}
        summary={summary}
        onEnterConsole={handleEnterConsole}
      />
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];
  const showSideDrawer = Boolean(
    drawerCompanyId && activeTab !== "network" && activeTab !== "company"
  );

  return (
    <div className="grid min-h-screen bg-abyss text-slate-100 md:grid-cols-[256px_minmax(0,1fr)]">
      {/* Desktop Clearinghouse Sidebar */}
      <aside
        aria-label="Primary Console Navigation"
        className="sticky top-0 hidden h-screen flex-col justify-between border-r border-seam bg-basalt/95 px-3.5 py-4 md:flex"
      >
        <div className="flex flex-col gap-4 overflow-y-auto">
          <div className="flex items-center justify-between gap-2 border-b border-seam pb-3.5">
            <div className="flex items-center gap-2.5">
              <div
                aria-hidden="true"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-teal-400/40 bg-teal-400/12 text-teal-300"
              >
                <Activity size={17} />
              </div>
              <div>
                <p className="m-0 font-display text-sm font-bold tracking-tight text-slate-100">
                  SCCS Console
                </p>
                <p className="m-0 text-[11px] text-[#8B9BB4]">Risk &amp; Cascade Engine</p>
              </div>
            </div>
          </div>

          <nav aria-label="Intelligence Modules" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const current = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={current ? "page" : undefined}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                    current
                      ? "border-teal-400/40 bg-teal-400/12 text-teal-200"
                      : "border-transparent text-slate-300 hover:bg-carbon hover:text-slate-100"
                  }`}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2.5 border-t border-seam pt-3">
          <button
            type="button"
            onClick={() => setAppMode("landing")}
            className="inline-flex items-center gap-1.5 rounded-md border border-seam-strong bg-carbon px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-teal-400/40 hover:text-teal-200"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            <span>Overview Landing</span>
          </button>

          <div className="flex items-center justify-between">
            <span className="text-xs text-[#8B9BB4]">FastAPI Status</span>
            {health ? (
              <StatusBadge label={health.status} />
            ) : healthError ? (
              <StatusBadge label="Offline" variant="crimson" />
            ) : (
              <StatusBadge label="Connecting" variant="teal" />
            )}
          </div>
          {health ? (
            <div className="font-mono text-[11px] tabular-nums text-[#8B9BB4]">
              {health.master_graph_nodes ?? "—"} nodes / {health.master_graph_edges ?? "—"} edges
              <br />
              API v{health.app_version} ({health.environment})
            </div>
          ) : null}
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-seam bg-abyss/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="min-w-0">
            <h1 className="m-0 font-display text-base font-bold tracking-tight text-slate-100 sm:text-lg">
              {currentNav.label}
            </h1>
            <p className="m-0 text-xs text-[#8B9BB4]">{currentNav.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAppMode("landing")}
              className="inline-flex items-center gap-1 rounded-md border border-seam-strong bg-basalt px-2.5 py-1 text-xs text-slate-300 md:hidden"
            >
              <ArrowLeft size={12} aria-hidden="true" />
              <span>Landing</span>
            </button>
            {health ? (
              <span className="rounded-full border border-teal-400/35 bg-teal-400/10 px-3 py-1 font-mono text-xs tabular-nums text-teal-200">
                Master Graph: {health.master_graph_nodes} Firms / {health.master_graph_edges} Links
              </span>
            ) : null}
            {showSideDrawer ? (
              <button
                type="button"
                onClick={() => setDrawerCompanyId(null)}
                className="rounded-md border border-seam-strong bg-carbon px-3 py-1 text-xs font-medium text-slate-200 hover:border-teal-400/40"
              >
                Close Inspector ({drawerCompanyId})
              </button>
            ) : null}
          </div>
        </header>

        {/* Mobile Horizontal Module Bar */}
        <nav
          aria-label="Mobile Console Navigation"
          className="flex gap-1.5 overflow-x-auto border-b border-seam bg-basalt px-4 py-2 md:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const current = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={current ? "page" : undefined}
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                  current
                    ? "border-teal-400/40 bg-teal-400 text-abyss"
                    : "border-seam-strong bg-carbon text-slate-200"
                }`}
              >
                <Icon size={13} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <main className="mx-auto w-full max-w-[1560px] px-4 py-5 sm:px-6 sm:py-6">
          <div className={showSideDrawer ? "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]" : ""}>
            <div className="min-w-0">
              {activeTab === "executive" ? (
                <OverviewView
                  onNavigateTab={setActiveTab}
                  onInspectCompany={handleInspectCompany}
                  onRunRecommendedScenario={handleRunRecommendedScenario}
                />
              ) : activeTab === "network" ? (
                <NetworkExplorerView
                  selectedCompanyId={drawerCompanyId}
                  onSelectCompany={setDrawerCompanyId}
                  onSimulateCompany={handleSimulateCompany}
                />
              ) : activeTab === "simulator" ? (
                <SimulationWorkbenchView
                  key={`${simTargets.join(",")}|${simScenarioId ?? ""}`}
                  initialTargets={simTargets}
                  initialScenarioId={simScenarioId}
                  onInspectCompany={handleInspectCompany}
                />
              ) : activeTab === "risk" ? (
                <RiskIntelligenceView onInspectCompany={handleInspectCompany} />
              ) : activeTab === "scenarios" ? (
                <ScenarioIntelligenceView
                  onRunRecommendedScenario={handleRunRecommendedScenario}
                />
              ) : activeTab === "resilience" ? (
                <ResilienceAnalysisView onInspectCompany={handleInspectCompany} />
              ) : activeTab === "validation" ? (
                <ValidationView onInspectCompany={handleInspectCompany} />
              ) : (
                <CompanyInspectorView
                  companyId={inspectorCompanyId}
                  onSelectCompany={setInspectorCompanyId}
                  onSimulateCompany={handleSimulateCompany}
                />
              )}
            </div>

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
  );
}
