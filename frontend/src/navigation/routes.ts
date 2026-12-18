import {
  Activity,
  Building2,
  Boxes,
  Compass,
  Database,
  Factory,
  FileSearch,
  FlaskConical,
  GitBranch,
  GitCompare,
  Layers,
  LayoutDashboard,
  Link2,
  Network,
  Package,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Wrench,
  Zap,
} from "lucide-react";
import type {
  ActiveTab,
  ConsoleTab,
  HubTab,
  IntelligenceSection,
  SidebarDestinationId,
} from "../types/sccs";

export interface NavRouteDef {
  id: ConsoleTab;
  section: IntelligenceSection;
  path: string;
  label: string;
  subtitle: string;
  badge?: string;
  tier: "essential" | "specialized";
  icon: typeof LayoutDashboard;
}

export interface HubRouteDef {
  id: HubTab;
  section?: IntelligenceSection;
  path: string;
  label: string;
  subtitle: string;
  badge?: string;
  icon: typeof LayoutDashboard;
}

export interface AnyRouteDef {
  id: ActiveTab;
  section?: IntelligenceSection;
  path: string;
  label: string;
  subtitle: string;
  badge?: string;
  icon: typeof LayoutDashboard;
  isHub?: boolean;
}

export type SidebarGroup = "home" | "intelligence" | "tools";

export interface SidebarDestinationDef {
  navId: SidebarDestinationId;
  group: SidebarGroup;
  targetTab: ActiveTab;
  section?: IntelligenceSection;
  label: string;
  badge?: string;
  shortcut?: string;
  icon: typeof LayoutDashboard;
}

export const SECTION_META: Record<
  IntelligenceSection,
  { label: string; shortLabel: string; tag: string; description: string }
> = {
  structural: {
    label: "Structural Intelligence",
    shortLabel: "Structural",
    tag: "250 nodes · 445 edges",
    description: "Unweighted binary supply topology, BFS cascades & Phase 1–6 graph metrics.",
  },
  operational: {
    label: "Operational Intelligence",
    shortLabel: "Operational",
    tag: "4 industries · 30 pilot firms",
    description: "Product-aware component dependencies, compatibility & scenario stress testing.",
  },
  combined: {
    label: "Combined Intelligence",
    shortLabel: "Combined",
    tag: "Reconciliation · O6",
    description: "Entity alignment & structural vs. operational exposure comparison.",
  },
};

export const NAV_ROUTES: NavRouteDef[] = [
  // --- A. Structural Intelligence (8 preserved modules) ---
  {
    id: "executive",
    section: "structural",
    path: "/structural/executive",
    label: "Executive Intelligence",
    subtitle: "Master topology KPIs, top critical suppliers & risk scatter landscape",
    tier: "essential",
    icon: LayoutDashboard,
  },
  {
    id: "network",
    section: "structural",
    path: "/structural/network",
    label: "Network Explorer",
    subtitle: "Interactive directed graph canvas & company adjacency directory",
    tier: "essential",
    icon: Network,
  },
  {
    id: "simulator",
    section: "structural",
    path: "/structural/simulator",
    label: "Simulation Workbench",
    subtitle: "Single & multi-supplier simultaneous BFS disruption cascades",
    tier: "essential",
    icon: Zap,
  },
  {
    id: "risk",
    section: "structural",
    path: "/structural/risk",
    label: "Risk Intelligence Center",
    subtitle: "Phase 5 criticality decomposition & structural vulnerability ranking",
    tier: "essential",
    icon: ShieldAlert,
  },
  {
    id: "scenarios",
    section: "structural",
    path: "/structural/scenarios",
    label: "Scenario Intelligence",
    subtitle: "Phase 5 curated multi-disruption strategies & consistent comparison",
    tier: "specialized",
    icon: Layers,
  },
  {
    id: "resilience",
    section: "structural",
    path: "/structural/resilience",
    label: "Structural Resilience",
    subtitle: "Phase 3 unaffected recorded supplier audit across cascade tiers",
    tier: "specialized",
    icon: GitBranch,
  },
  {
    id: "validation",
    section: "structural",
    path: "/structural/validation",
    label: "Model Validation",
    subtitle: "Phase 6 weight sensitivity, rank stability & synthetic checks",
    tier: "specialized",
    icon: ShieldCheck,
  },
  {
    id: "company",
    section: "structural",
    path: "/structural/company",
    label: "Company Inspector",
    subtitle: "Deep-dive upstream suppliers, downstream customers & risk breakdown",
    tier: "specialized",
    icon: Target,
  },

  // --- B. Operational Intelligence (9 Phase O7 routes) ---
  {
    id: "op_overview",
    section: "operational",
    path: "/operational/overview",
    label: "Operational Overview",
    subtitle: "4-industry coverage, evidence vs. scenario boundaries & data availability",
    badge: "Live",
    tier: "essential",
    icon: Factory,
  },
  {
    id: "op_industries",
    section: "operational",
    path: "/operational/industries",
    label: "Industry Explorer",
    subtitle: "Electronics, Automotive, Pharmaceuticals & Food/Agriculture pilot coverage",
    badge: "Foundation",
    tier: "specialized",
    icon: Compass,
  },
  {
    id: "op_companies",
    section: "operational",
    path: "/operational/companies",
    label: "Company & Facility Explorer",
    subtitle: "30 pilot firms separating manufacturing capacity sites from legal HQs",
    badge: "Foundation",
    tier: "specialized",
    icon: Building2,
  },
  {
    id: "op_catalog",
    section: "operational",
    path: "/operational/catalog",
    label: "Product & Component Explorer",
    subtitle: "Finished products, components & procurement vs. formulation BOMs",
    badge: "Foundation",
    tier: "specialized",
    icon: Package,
  },
  {
    id: "op_relationships",
    section: "operational",
    path: "/operational/relationships",
    label: "Supplier Relationship Explorer",
    subtitle: "Disclosed SEC links vs. unverified structural candidate relationships",
    badge: "Live",
    tier: "essential",
    icon: Link2,
  },
  {
    id: "op_alternatives",
    section: "operational",
    path: "/operational/alternatives",
    label: "Alternative Supplier Workbench",
    subtitle: "Read-only qualification, capability & compatibility audit (no false capacity)",
    badge: "Live",
    tier: "specialized",
    icon: Wrench,
  },
  {
    id: "op_simulation",
    section: "operational",
    path: "/operational/simulation",
    label: "Operational Simulation",
    subtitle: "Evidence-only vs. segregated scenario stress-test disruption runs",
    badge: "Live",
    tier: "essential",
    icon: FlaskConical,
  },
  {
    id: "op_impact",
    section: "operational",
    path: "/operational/impact",
    label: "Operational Impact Dashboard",
    subtitle: "Residual unmet demand, buffer drawdowns & allocation accounting",
    badge: "Live",
    tier: "essential",
    icon: Activity,
  },
  {
    id: "op_quality",
    section: "operational",
    path: "/operational/quality",
    label: "Evidence & Data Quality",
    subtitle: "Scenario pathway consistency validation & availability diagnostics",
    badge: "Foundation",
    tier: "specialized",
    icon: Database,
  },

  // --- C. Combined Intelligence (6 Phase O7 routes) ---
  {
    id: "comb_overview",
    section: "combined",
    path: "/combined/overview",
    label: "Combined Intelligence Overview",
    subtitle: "Unified entity reconciliation, classifications & 6 intelligence questions",
    badge: "Live",
    tier: "essential",
    icon: Scale,
  },
  {
    id: "comb_exposure",
    section: "combined",
    path: "/combined/exposure",
    label: "Structural vs Operational Exposure",
    subtitle: "Filter reconciled firms by structural criticality, industry & evidence tier",
    badge: "Live",
    tier: "essential",
    icon: Sparkles,
  },
  {
    id: "comb_compare",
    section: "combined",
    path: "/combined/compare",
    label: "Company Comparison",
    subtitle: "Side-by-side structural & operational comparison without invented scores",
    badge: "Live",
    tier: "essential",
    icon: GitCompare,
  },
  {
    id: "comb_components",
    section: "combined",
    path: "/combined/components",
    label: "Component Alternative Scarcity",
    subtitle: "Limited qualified alternatives paired with buyer/supplier structural position",
    badge: "Live",
    tier: "specialized",
    icon: Boxes,
  },
  {
    id: "comb_mapping",
    section: "combined",
    path: "/combined/mapping",
    label: "Entity Mapping Explorer",
    subtitle: "Audit matched, unmatched, ambiguous & requires-review reconciliations",
    badge: "Live",
    tier: "specialized",
    icon: Target,
  },
  {
    id: "comb_traceability",
    section: "combined",
    path: "/combined/traceability",
    label: "Evidence Traceability",
    subtitle: "Source tables, USD exclusions & scenario-only isolation audit",
    badge: "Live",
    tier: "specialized",
    icon: FileSearch,
  },
];

export const HUB_ROUTES: HubRouteDef[] = [
  {
    id: "hub_structural",
    section: "structural",
    path: "/structural",
    label: "Structural Intelligence",
    subtitle:
      "Phase 1–6 unweighted binary supply topology workspaces: graph exploration, BFS cascades, risk & resilience.",
    icon: Network,
  },
  {
    id: "hub_operational",
    section: "operational",
    path: "/operational",
    label: "Operational Intelligence",
    subtitle:
      "Four-industry pilot registries, SEC-disclosed supplier dependencies, qualification & scenario stress testing.",
    badge: "Live",
    icon: Factory,
  },
  {
    id: "hub_combined",
    section: "combined",
    path: "/combined",
    label: "Combined Intelligence",
    subtitle:
      "Cross-domain reconciliation between the 250-company structural graph and 30 operational pilot firms.",
    badge: "Live",
    icon: Scale,
  },
  {
    id: "hub_search",
    path: "/search",
    label: "Global Search",
    subtitle: "Client-side searchable directory across all 23 existing SCCS intelligence modules.",
    icon: Search,
  },
  {
    id: "hub_data_evidence",
    path: "/data-evidence",
    label: "Data & Evidence",
    subtitle:
      "Audit provenance separation, real data availability limits, scenario consistency & USD exclusions.",
    icon: Database,
  },
];

export const SIDEBAR_DESTINATIONS: SidebarDestinationDef[] = [
  {
    navId: "nav_executive",
    group: "home",
    targetTab: "executive",
    label: "Executive Dashboard",
    icon: LayoutDashboard,
  },
  {
    navId: "nav_structural",
    group: "intelligence",
    targetTab: "hub_structural",
    section: "structural",
    label: "Structural Intelligence",
    icon: Network,
  },
  {
    navId: "nav_operational",
    group: "intelligence",
    targetTab: "hub_operational",
    section: "operational",
    label: "Operational Intelligence",
    badge: "Live",
    icon: Factory,
  },
  {
    navId: "nav_combined",
    group: "intelligence",
    targetTab: "hub_combined",
    section: "combined",
    label: "Combined Intelligence",
    badge: "Live",
    icon: Scale,
  },
  {
    navId: "nav_search",
    group: "tools",
    targetTab: "hub_search",
    label: "Global Search",
    shortcut: "Ctrl+K",
    icon: Search,
  },
  {
    navId: "nav_data_evidence",
    group: "tools",
    targetTab: "hub_data_evidence",
    label: "Data & Evidence",
    icon: Database,
  },
  {
    navId: "nav_validation",
    group: "tools",
    targetTab: "validation",
    label: "Model Validation",
    icon: ShieldCheck,
  },
];

export const ALL_ROUTES: AnyRouteDef[] = [
  ...NAV_ROUTES,
  ...HUB_ROUTES.map((h) => ({ ...h, isHub: true })),
];

export function findRouteByPath(hashValue: string): AnyRouteDef | undefined {
  const normalized = hashValue
    .replace(/^#/, "")
    .trim()
    .replace(/\/+$/, "")
    .toLowerCase();
  if (!normalized) return undefined;
  return ALL_ROUTES.find((r) => r.path.toLowerCase() === normalized);
}

export function getRouteById(tab: ActiveTab): AnyRouteDef {
  return ALL_ROUTES.find((r) => r.id === tab) ?? NAV_ROUTES[0];
}

export function getSidebarModulesForSection(section: IntelligenceSection): NavRouteDef[] {
  if (section === "structural") {
    return NAV_ROUTES.filter(
      (r) => r.section === "structural" && r.id !== "executive" && r.id !== "validation"
    );
  }
  return NAV_ROUTES.filter((r) => r.section === section);
}

export function getExpandedSectionForTab(tab: ActiveTab): IntelligenceSection | null {
  if (
    tab === "executive" ||
    tab === "validation" ||
    tab === "hub_search" ||
    tab === "hub_data_evidence"
  ) {
    return null;
  }
  const route = getRouteById(tab);
  return route.section ?? null;
}

export function getSidebarDestinationForTab(tab: ActiveTab): SidebarDestinationId {
  if (tab === "executive") return "nav_executive";
  if (tab === "validation") return "nav_validation";
  if (tab === "hub_search") return "nav_search";
  if (tab === "hub_data_evidence") return "nav_data_evidence";
  if (
    tab === "hub_structural" ||
    tab === "network" ||
    tab === "simulator" ||
    tab === "risk" ||
    tab === "scenarios" ||
    tab === "resilience" ||
    tab === "company"
  ) {
    return "nav_structural";
  }
  if (tab === "hub_operational" || tab.startsWith("op_")) {
    return "nav_operational";
  }
  return "nav_combined";
}

export function getParentHubForTab(tab: ActiveTab): HubRouteDef | null {
  if (
    tab === "executive" ||
    tab === "hub_structural" ||
    tab === "hub_operational" ||
    tab === "hub_combined" ||
    tab === "hub_search" ||
    tab === "hub_data_evidence" ||
    tab === "validation"
  ) {
    return null;
  }
  const route = getRouteById(tab);
  if (route.section === "structural") {
    return HUB_ROUTES.find((h) => h.id === "hub_structural") ?? null;
  }
  if (route.section === "operational") {
    return HUB_ROUTES.find((h) => h.id === "hub_operational") ?? null;
  }
  if (route.section === "combined") {
    return HUB_ROUTES.find((h) => h.id === "hub_combined") ?? null;
  }
  return null;
}
