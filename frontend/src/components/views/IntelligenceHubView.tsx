import { ArrowRight, Layers, ShieldCheck } from "lucide-react";
import { NAV_ROUTES, SECTION_META, type NavRouteDef } from "../../navigation/routes";
import type {
  ActiveTab,
  HealthData,
  IntelligenceSection,
  NetworkSummaryData,
} from "../../types/sccs";
import { StatusBadge } from "../common/StatusBadge";
import { CommandPanel, type PanelAccent } from "../executive/CommandPanel";

interface IntelligenceHubViewProps {
  section: IntelligenceSection;
  health: HealthData | null;
  summary: NetworkSummaryData | null;
  onNavigateTab: (tab: ActiveTab) => void;
}

const SECTION_HUB_COPY: Record<
  IntelligenceSection,
  {
    accent: PanelAccent;
    essentialTitle: string;
    essentialSubtitle: string;
    specializedTitle: string;
    specializedSubtitle: string;
    scopeNote: string;
  }
> = {
  structural: {
    accent: "cyan",
    essentialTitle: "Essential Analysis Workspaces",
    essentialSubtitle:
      "Core topological graph navigation, single/multi-supplier BFS cascade simulation, and criticality diagnostics.",
    specializedTitle: "Specialized Structural Diagnostics",
    specializedSubtitle:
      "Curated multi-disruption comparison, tier-by-tier redundancy audits, and single-company deep inspection.",
    scopeNote:
      "Structural Intelligence models unweighted binary recorded supplier-to-customer links (250 firms, 445 directed links). Metrics quantify topological exposure—not operational capacities or financial loss. Executive Dashboard and Model Validation remain pinned in the primary sidebar.",
  },
  operational: {
    accent: "cyan",
    essentialTitle: "Essential Operational Workspaces",
    essentialSubtitle:
      "Core four-industry pilot posture, SEC-disclosed supplier linkages, disruption simulation, and impact accounting.",
    specializedTitle: "Foundation Registries & Governance Tools",
    specializedSubtitle:
      "Pilot industry directories, legal HQ vs. capacity facility separation, BOM catalogs, qualification audits, and data quality diagnostics.",
    scopeNote:
      "Operational Intelligence tracks 4 pilot industries and 30 companies with strict provenance separation between disclosed facts, unverified structural candidates, and scenario-only stress-test pathways.",
  },
  combined: {
    accent: "purple",
    essentialTitle: "Essential Reconciliation Workspaces",
    essentialSubtitle:
      "Unified structural-operational entity alignment, cross-domain exposure filtering, and side-by-side firm comparison.",
    specializedTitle: "Specialized Provenance & Scarcity Audits",
    specializedSubtitle:
      "Alternative supplier scarcity analysis, reconciliation mapping diagnostics, and end-to-end evidence traceability.",
    scopeNote:
      "Combined Intelligence reconciles the 250-company structural graph against 30 operational pilot firms cleanly without fabricating synthetic composite risk scores.",
  },
};

function getHubModules(section: IntelligenceSection): {
  essential: NavRouteDef[];
  specialized: NavRouteDef[];
} {
  // Structural Hub presents the 6 dedicated structural modules (Executive & Model Validation stay top-level sidebar destinations)
  const pool =
    section === "structural"
      ? NAV_ROUTES.filter(
          (r) =>
            r.section === "structural" && r.id !== "executive" && r.id !== "validation"
        )
      : NAV_ROUTES.filter((r) => r.section === section);

  return {
    essential: pool.filter((r) => r.tier === "essential"),
    specialized: pool.filter((r) => r.tier === "specialized"),
  };
}

function ModuleWorkspaceCard({
  module,
  accent,
  onOpen,
}: {
  module: NavRouteDef;
  accent: PanelAccent;
  onOpen: (tab: ActiveTab) => void;
}) {
  const Icon = module.icon;
  const badgeVariant =
    module.badge === "Live" ? "emerald" : module.badge === "Foundation" ? "teal" : "neutral";

  return (
    <article
      className={`cosmic-glass-tile flex flex-col justify-between gap-4 rounded-xl border p-4 transition-colors duration-150 ${
        accent === "purple"
          ? "border-violet-400/22 hover:border-violet-300/45"
          : "border-sky-300/18 hover:border-cyan-300/45"
      }`}
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${
                accent === "purple"
                  ? "border-violet-400/35 bg-violet-500/12 text-violet-200"
                  : "border-cyan-300/30 bg-cyan-400/12 text-cyan-200"
              }`}
            >
              <Icon size={16} strokeWidth={1.6} />
            </span>
            <div className="min-w-0">
              <h3 className="m-0 font-display text-sm font-semibold tracking-tight text-slate-50">
                {module.label}
              </h3>
              <span className="font-mono text-[10px] text-slate-400">{module.path}</span>
            </div>
          </div>

          {module.badge ? (
            <StatusBadge label={module.badge} variant={badgeVariant} showIcon={false} />
          ) : null}
        </div>

        <p className="m-0 text-xs leading-relaxed text-slate-300/90">{module.subtitle}</p>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-sky-300/12 pt-3">
        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
          {module.tier === "essential" ? "Essential workspace" : "Specialized module"}
        </span>
        <button
          type="button"
          onClick={() => onOpen(module.id)}
          aria-label={`Open ${module.label}`}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
            accent === "purple"
              ? "border-violet-400/35 bg-violet-500/12 text-violet-100 hover:border-violet-300/65 hover:bg-violet-500/22"
              : "border-cyan-300/30 bg-cyan-400/12 text-cyan-100 hover:border-cyan-300/65 hover:bg-cyan-400/22"
          }`}
        >
          <span>Open workspace</span>
          <ArrowRight size={13} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

/**
 * Dedicated landing page for Structural, Operational, or Combined Intelligence.
 * Presents essential tools ahead of specialized tools and preserves existing routes.
 */
export function IntelligenceHubView({
  section,
  health,
  summary,
  onNavigateTab,
}: IntelligenceHubViewProps) {
  const meta = SECTION_META[section];
  const copy = SECTION_HUB_COPY[section];
  const { essential, specialized } = getHubModules(section);
  const provenance =
    section === "structural"
      ? "structural"
      : section === "operational"
        ? "operational"
        : "combined";

  return (
    <div className="flex flex-col gap-5 text-slate-100">
      <CommandPanel
        title={meta.label}
        subtitle={meta.description}
        provenance={provenance}
        accent={copy.accent}
        icon={<Layers size={14} className="text-cyan-300" aria-hidden="true" />}
        headerAction={
          <span className="font-mono text-[11px] tabular-nums text-cyan-200/85">
            {summary
              ? `${summary.total_nodes} graph nodes · ${summary.total_edges} edges`
              : health?.master_graph_nodes
                ? `${health.master_graph_nodes} graph nodes · ${health.master_graph_edges} edges`
                : meta.tag}
          </span>
        }
      >
        <div className="cosmic-glass-tile flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-300/16 px-4 py-3 text-xs leading-relaxed text-slate-300">
          <div className="flex items-start gap-2.5">
            <ShieldCheck
              size={15}
              className="mt-0.5 shrink-0 text-cyan-300"
              aria-hidden="true"
            />
            <p className="m-0">{copy.scopeNote}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-300">
            <span className="rounded border border-sky-300/20 bg-[#071630]/60 px-2 py-0.5">
              {essential.length} essential
            </span>
            <span className="rounded border border-sky-300/20 bg-[#071630]/60 px-2 py-0.5">
              {specialized.length} specialized
            </span>
          </div>
        </div>
      </CommandPanel>

      <CommandPanel
        title={copy.essentialTitle}
        subtitle={copy.essentialSubtitle}
        accent={copy.accent}
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {essential.map((mod) => (
            <ModuleWorkspaceCard
              key={mod.id}
              module={mod}
              accent={copy.accent}
              onOpen={onNavigateTab}
            />
          ))}
        </div>
      </CommandPanel>

      {specialized.length > 0 ? (
        <CommandPanel
          title={copy.specializedTitle}
          subtitle={copy.specializedSubtitle}
          accent="subtle"
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {specialized.map((mod) => (
              <ModuleWorkspaceCard
                key={mod.id}
                module={mod}
                accent="subtle"
                onOpen={onNavigateTab}
              />
            ))}
          </div>
        </CommandPanel>
      ) : null}
    </div>
  );
}
