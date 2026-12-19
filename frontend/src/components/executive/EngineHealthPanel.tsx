import { Activity, AlertTriangle, CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import type { OperationalOverviewData } from "../../types/operational";
import type { HealthData, NetworkSummaryData } from "../../types/sccs";

type EngineState = "Healthy" | "Degraded" | "Failed" | "Unavailable";

interface EngineRow {
  name: string;
  status: EngineState;
  detail: string;
}

interface EngineHealthPanelProps {
  health: HealthData | null;
  healthError: boolean;
  summary: NetworkSummaryData | null;
  graphError: string | null;
  graphLoadedCount: number;
  criticalityCount: number;
  vulnerabilityCount: number;
  scenarioCount: number;
  resilienceLoaded: boolean;
  opOverview: OperationalOverviewData | null;
}

function statusMeta(status: EngineState) {
  switch (status) {
    case "Healthy":
      return {
        badgeClass: "border-emerald-500/40 bg-emerald-500/14 text-emerald-300",
        Icon: CheckCircle2,
        iconClass: "text-emerald-400",
      };
    case "Degraded":
      return {
        badgeClass: "border-amber-500/40 bg-amber-500/14 text-amber-300",
        Icon: AlertTriangle,
        iconClass: "text-amber-400",
      };
    case "Failed":
      return {
        badgeClass: "border-rose-500/40 bg-rose-500/14 text-rose-300",
        Icon: XCircle,
        iconClass: "text-rose-400",
      };
    default:
      return {
        badgeClass: "border-slate-500/40 bg-slate-500/14 text-slate-300",
        Icon: HelpCircle,
        iconClass: "text-slate-400",
      };
  }
}

export function EngineHealthPanel({
  health,
  healthError,
  summary,
  graphError,
  graphLoadedCount,
  criticalityCount,
  vulnerabilityCount,
  scenarioCount,
  resilienceLoaded,
  opOverview,
}: EngineHealthPanelProps) {
  const dataPipelineStatus: EngineState = (() => {
    if (healthError) return "Failed";
    if (!health) return "Unavailable";
    if (!health.datasets_available) return "Failed";
    if (opOverview) {
      const okStatus =
        opOverview.data_quality.overall_status === "passed" ||
        opOverview.data_quality.overall_status === "clean";
      return opOverview.data_quality.total_validation_errors === 0 && okStatus
        ? "Healthy"
        : "Degraded";
    }
    return "Degraded";
  })();

  const networkEngineStatus: EngineState = (() => {
    if (healthError && graphError) return "Failed";
    if (!health && graphLoadedCount === 0 && !summary) return "Unavailable";
    if (graphError || !summary || graphLoadedCount === 0 || health?.engine_available === false) {
      return health?.engine_available === false ? "Failed" : "Degraded";
    }
    return "Healthy";
  })();

  const simulationEngineStatus: EngineState = (() => {
    if (healthError) return "Unavailable";
    if (health && !health.engine_available) return "Failed";
    if (scenarioCount > 0 && resilienceLoaded) return "Healthy";
    if (scenarioCount > 0 || resilienceLoaded) return "Degraded";
    return "Unavailable";
  })();

  const analyticsEngineStatus: EngineState = (() => {
    if (criticalityCount > 0 && vulnerabilityCount > 0) return "Healthy";
    if (criticalityCount > 0 || vulnerabilityCount > 0) return "Degraded";
    return healthError ? "Failed" : "Unavailable";
  })();

  const rows: EngineRow[] = [
    {
      name: "Data Pipeline",
      status: dataPipelineStatus,
      detail: opOverview
        ? `${opOverview.data_quality.overall_status} · ${opOverview.data_quality.total_validation_errors} errors`
        : health?.datasets_available
        ? "Datasets loaded · O1/O2 telemetry unavailable"
        : "Dataset check pending or unavailable",
    },
    {
      name: "Network Engine",
      status: networkEngineStatus,
      detail: summary
        ? `${summary.total_nodes} nodes · ${summary.total_edges} edges`
        : graphError
        ? "Graph topology endpoint unavailable"
        : "Awaiting summary telemetry",
    },
    {
      name: "Simulation Engine",
      status: simulationEngineStatus,
      detail:
        scenarioCount > 0
          ? `${scenarioCount} curated scenario${scenarioCount === 1 ? "" : "s"} ready`
          : "BFS simulator telemetry pending",
    },
    {
      name: "Analytics Engine",
      status: analyticsEngineStatus,
      detail:
        criticalityCount > 0 && vulnerabilityCount > 0
          ? `${criticalityCount} criticality · ${vulnerabilityCount} vulnerability scores`
          : "Phase 5 risk ranking status",
    },
  ];

  return (
    <section
      aria-label="System & Engine Health"
      className="executive-panel flex h-full min-w-0 flex-col justify-between gap-3 rounded-xl p-4 sm:p-5"
    >
      <header className="flex items-start justify-between gap-2 border-b border-[#1A335C]/90 pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Activity size={15} className="shrink-0 text-[#E5B84B]" aria-hidden="true" />
            <h2 className="m-0 text-sm font-semibold tracking-tight text-[#F8F4EA]">
              System &amp; Engine Health
            </h2>
          </div>
          <p className="mt-1 mb-0 text-xs text-[#879AB8]">
            Verified live subsystem &amp; API telemetry
          </p>
        </div>

        {health ? (
          <span className="shrink-0 rounded border border-[#1A335C] bg-[#050C18] px-2 py-0.5 font-mono text-[10px] text-[#879AB8]">
            v{health.app_version}
          </span>
        ) : null}
      </header>

      <div className="flex flex-1 flex-col justify-center gap-2.5">
        {rows.map((row) => {
          const meta = statusMeta(row.status);
          const Icon = meta.Icon;
          return (
            <div
              key={row.name}
              className="flex items-center justify-between gap-3 rounded-lg border border-[#1A335C]/80 bg-[#060F1F]/90 px-3.5 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Icon size={16} className={`shrink-0 ${meta.iconClass}`} aria-hidden="true" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-[#F8F4EA]">{row.name}</div>
                  <div className="truncate text-[11px] text-[#879AB8]">{row.detail}</div>
                </div>
              </div>

              <span
                className={`shrink-0 rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
              >
                {row.status}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
