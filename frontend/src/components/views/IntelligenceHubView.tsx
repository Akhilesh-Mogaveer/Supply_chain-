import { ArrowRight, Layers, ShieldCheck } from "lucide-react";
import { SUPPLYSIGHT_ASSETS } from "../../constants/assets";
import { NAV_ROUTES, SECTION_META, type NavRouteDef } from "../../navigation/routes";
import type {
  ActiveTab,
  HealthData,
  IntelligenceSection,
  NetworkSummaryData,
} from "../../types/sccs";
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
      "Structural Intelligence models unweighted binary recorded supplier-to-customer links (250 firms, 445 directed links). Metrics quantify topological exposure—not operational capacities or financial loss. Executive Dashboard stays pinned in the primary sidebar.",
  },
  operational: {
    accent: "cyan",
    essentialTitle: "Essential Operational Workspaces",
    essentialSubtitle:
      "Four-industry pilot posture & company/facility registry, SEC-disclosed linkages, and product-aware disruption simulation.",
    specializedTitle: "Foundation Registries & Governance Tools",
    specializedSubtitle:
      "Read-only qualification, manufacturing capability & compatibility screening across candidate suppliers.",
    scopeNote:
      "Operational Intelligence tracks 4 pilot industries and 30 companies with strict provenance separation between disclosed facts, unverified structural candidates, and scenario-only stress-test pathways.",
  },
  combined: {
    accent: "cyan",
    essentialTitle: "Essential Reconciliation Workspaces",
    essentialSubtitle:
      "Unified structural-operational entity alignment, cross-domain exposure filtering, and side-by-side firm comparison.",
    specializedTitle: "Specialized Provenance & Scarcity Audits",
    specializedSubtitle:
      "Alternative supplier scarcity analysis and cross-engine entity mapping diagnostics.",
    scopeNote:
      "Combined Intelligence reconciles the 250-company structural graph against 30 operational pilot firms cleanly without fabricating synthetic composite risk scores.",
  },
};

function getHubModules(section: IntelligenceSection): {
  essential: NavRouteDef[];
  specialized: NavRouteDef[];
} {
  // Structural Hub presents the 6 dedicated structural modules (Executive stays top-level in sidebar)
  const pool =
    section === "structural"
      ? NAV_ROUTES.filter((r) => r.section === "structural" && r.id !== "executive")
      : NAV_ROUTES.filter((r) => r.section === section);

  return {
    essential: pool.filter((r) => r.tier === "essential"),
    specialized: pool.filter((r) => r.tier === "specialized"),
  };
}

function ModuleWorkspaceCard({
  module,
  onOpen,
}: {
  module: NavRouteDef;
  accent?: PanelAccent;
  onOpen: (tab: ActiveTab) => void;
}) {
  const Icon = module.icon;

  return (
    <article
      className="flex flex-col justify-between gap-4 rounded-xl border border-[#1A335C] bg-[#061020] p-4 transition-colors duration-150 hover:border-[#E5B84B]/70"
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-[#E5B84B]/40 bg-[#0B1931] text-[#E5B84B]"
            >
              <Icon size={16} strokeWidth={1.6} />
            </span>
            <div className="min-w-0">
              <h3 className="m-0 text-sm font-semibold tracking-tight text-[#F8F4EA]">
                {module.label}
              </h3>
              <span className="font-mono text-[11px] text-[#879AB8]">{module.path}</span>
            </div>
          </div>
        </div>

        <p className="m-0 text-xs leading-relaxed text-[#B8C7DD]">{module.subtitle}</p>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[#1A335C] pt-3">
        <span className="text-[11px] font-medium text-[#879AB8]">
          {module.tier === "essential" ? "Essential workspace" : "Specialized module"}
        </span>
        <button
          type="button"
          onClick={() => onOpen(module.id)}
          aria-label={`Open ${module.label}`}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#284C85] bg-[#0B1931] px-3 text-xs font-medium text-[#F8F4EA] transition-colors hover:border-[#E5B84B] hover:text-white"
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

  const bannerSrc =
    section === "structural"
      ? SUPPLYSIGHT_ASSETS.network.supplierConnectivity
      : section === "operational"
        ? SUPPLYSIGHT_ASSETS.manufacturing.semiconductor
        : SUPPLYSIGHT_ASSETS.analytics.analytics;

  return (
    <div className="flex flex-col gap-5 text-[#F8F4EA]">
      <CommandPanel
        title={meta.label}
        subtitle={meta.description}
        provenance={provenance}
        accent={copy.accent}
        icon={<Layers size={14} className="text-[#E5B84B]" aria-hidden="true" />}
        headerAction={
          <span className="font-mono text-[11px] tabular-nums text-[#E5B84B]">
            {summary
              ? `${summary.total_nodes} graph nodes · ${summary.total_edges} edges`
              : health?.master_graph_nodes
                ? `${health.master_graph_nodes} graph nodes · ${health.master_graph_edges} edges`
                : meta.tag}
          </span>
        }
      >
        <div className="grid items-center gap-4 rounded-xl border border-[#1A335C] bg-[#061020] p-4 sm:grid-cols-[minmax(0,1fr)_180px]">
          <div className="flex flex-col gap-3 text-xs leading-relaxed text-[#C9D3E5]">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                size={15}
                className="mt-0.5 shrink-0 text-[#E5B84B]"
                aria-hidden="true"
              />
              <p className="m-0">{copy.scopeNote}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#B8C7DD]">
              <span className="rounded border border-[#284C85] bg-[#0B1931] px-2 py-0.5">
                {essential.length} essential
              </span>
              <span className="rounded border border-[#284C85] bg-[#0B1931] px-2 py-0.5">
                {specialized.length} specialized
              </span>
            </div>
          </div>

          <img
            src={bannerSrc}
            alt={`${meta.label} domain preview`}
            className="hidden h-24 w-full rounded-lg border border-[#284C85] object-cover sm:block"
          />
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
