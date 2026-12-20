import { ArrowRight, Layers, ShieldCheck } from "lucide-react";
import { NAV_ROUTES, SECTION_META, type NavRouteDef } from "../../navigation/routes";
import type {
  ActiveTab,
  HealthData,
  IntelligenceSection,
  NetworkSummaryData,
} from "../../types/sccs";
import { CommandPanel } from "../executive/CommandPanel";

interface IntelligenceHubViewProps {
  section: IntelligenceSection;
  health: HealthData | null;
  summary: NetworkSummaryData | null;
  onNavigateTab: (tab: ActiveTab) => void;
}

const SECTION_TOP_STRIP: Record<IntelligenceSection, string> = {
  structural: "border-t-[6px] border-t-[var(--accent)]",
  operational: "border-t-[6px] border-t-[var(--risk-moderate)]",
  combined: "border-t-[6px] border-t-[var(--accent-2)]",
};

const SECTION_HUB_COPY: Record<
  IntelligenceSection,
  {
    essentialTitle: string;
    essentialSubtitle: string;
    specializedTitle: string;
    specializedSubtitle: string;
    scopeNote: string;
  }
> = {
  structural: {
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
  index,
  section,
  onOpen,
}: {
  module: NavRouteDef;
  index: number;
  section: IntelligenceSection;
  onOpen: (tab: ActiveTab) => void;
}) {
  const Icon = module.icon;
  const numLabel = String(index + 1).padStart(2, "0");

  return (
    <article
      className={`nb-panel group flex flex-col justify-between gap-4 p-4 transition-[transform,box-shadow] duration-100 hover:-translate-x-[2px] hover:-translate-y-[2px] hover:shadow-[var(--shadow-lg)] ${SECTION_TOP_STRIP[section]}`}
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-[6px] border-2 border-[var(--ink)] bg-[var(--surface-alt)] text-[var(--ink)]"
            >
              <Icon size={16} strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              <h3 className="font-display m-0 text-base font-bold tracking-tight text-[var(--ink)]">
                {module.label}
              </h3>
              <span className="font-mono text-[11px] text-[var(--ink-muted)]">{module.path}</span>
            </div>
          </div>

          <span className="font-display shrink-0 text-2xl font-bold leading-none tabular-nums text-[var(--ink)]">
            {numLabel}
          </span>
        </div>

        <p className="m-0 text-xs leading-relaxed text-[var(--ink-soft)]">{module.subtitle}</p>
      </div>

      <div className="flex items-center justify-between gap-2 border-t-2 border-[var(--ink)] pt-3">
        <span className="font-mono text-[11px] font-bold text-[var(--ink-muted)] uppercase">
          {module.tier === "essential" ? "Essential workspace" : "Specialized module"}
        </span>
        <button
          type="button"
          onClick={() => onOpen(module.id)}
          aria-label={`Open ${module.label}`}
          className="nb-button inline-flex h-8 items-center gap-1.5 px-3 text-xs"
        >
          <span>Open workspace</span>
          <ArrowRight
            size={13}
            aria-hidden="true"
            className="transition-transform duration-100 group-hover:translate-x-1"
          />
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

  const totalModules = essential.length + specialized.length;

  return (
    <div className="flex flex-col gap-5 text-[var(--ink)]">
      <CommandPanel
        title={meta.label}
        subtitle={meta.description}
        provenance={provenance}
        icon={<Layers size={14} className="text-[var(--ink)]" aria-hidden="true" />}
        headerAction={
          <span className="font-mono text-[11px] font-bold tabular-nums text-[var(--ink)]">
            {summary
              ? `${summary.total_nodes} graph nodes · ${summary.total_edges} edges`
              : health?.master_graph_nodes
                ? `${health.master_graph_nodes} graph nodes · ${health.master_graph_edges} edges`
                : meta.tag}
          </span>
        }
      >
        <div
          className={`nb-panel grid items-center gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] ${SECTION_TOP_STRIP[section]}`}
        >
          <div className="flex flex-col gap-3 text-xs leading-relaxed text-[var(--ink-soft)]">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                size={16}
                className="mt-0.5 shrink-0 text-[var(--ink)]"
                aria-hidden="true"
              />
              <p className="m-0">{copy.scopeNote}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold text-[var(--ink)]">
              <span className="rounded-[4px] border-2 border-[var(--ink)] bg-[var(--surface-alt)] px-2 py-0.5">
                {essential.length} essential
              </span>
              <span className="rounded-[4px] border-2 border-[var(--ink)] bg-[var(--surface-alt)] px-2 py-0.5">
                {specialized.length} specialized
              </span>
            </div>
          </div>

          <div className="nb-tile hidden flex-col items-end justify-center px-5 py-3 sm:flex">
            <span className="font-display text-3xl font-bold leading-none tabular-nums text-[var(--ink)]">
              {String(totalModules).padStart(2, "0")}
            </span>
            <span className="mt-1 font-mono text-[10px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
              Workspaces
            </span>
          </div>
        </div>
      </CommandPanel>

      <CommandPanel
        title={copy.essentialTitle}
        subtitle={copy.essentialSubtitle}
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {essential.map((mod, idx) => (
            <ModuleWorkspaceCard
              key={mod.id}
              module={mod}
              index={idx}
              section={section}
              onOpen={onNavigateTab}
            />
          ))}
        </div>
      </CommandPanel>

      {specialized.length > 0 ? (
        <CommandPanel
          title={copy.specializedTitle}
          subtitle={copy.specializedSubtitle}
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {specialized.map((mod, idx) => (
              <ModuleWorkspaceCard
                key={mod.id}
                module={mod}
                index={essential.length + idx}
                section={section}
                onOpen={onNavigateTab}
              />
            ))}
          </div>
        </CommandPanel>
      ) : null}
    </div>
  );
}
