import {
  Boxes,
  Factory,
  FlaskConical,
  GitBranch,
  GitCompare,
  Layers,
  LayoutDashboard,
  Link2,
  Network,
  Scale,
  ShieldAlert,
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

export type SidebarGroup = "home" | "intelligence";

export interface SidebarDestinationDef {
  navId: SidebarDestinationId;
  group: SidebarGroup;
  targetTab: ActiveTab;
  section?: IntelligenceSection;
  label: string;
  badge?: string;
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
    id: "company",
    section: "structural",
    path: "/structural/company",
    label: "Company Inspector",
    subtitle: "Deep-dive upstream suppliers, downstream customers & risk breakdown",
    tier: "specialized",
    icon: Target,
  },

  // --- B. Operational Intelligence (5 consolidated workspaces) ---
  {
    id: "op_overview",
    section: "operational",
    path: "/operational/overview",
    label: "Operational Overview",
    subtitle: "4-industry coverage, pilot company & facility registry & data availability",
    badge: "Live",
    tier: "essential",
    icon: Factory,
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
    id: "op_alternatives",
    section: "operational",
    path: "/operational/alternatives",
    label: "Alternative Supplier Workbench",
    subtitle: "Read-only qualification, capability & compatibility audit (no false capacity)",
    badge: "Live",
    tier: "specialized",
    icon: Wrench,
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
];

export const ALL_ROUTES: AnyRouteDef[] = [
  ...NAV_ROUTES,
  ...HUB_ROUTES.map((h) => ({ ...h, isHub: true })),
];

const LEGACY_PATH_REDIRECTS: Record<string, ActiveTab> = {
  "/operational/industries": "op_overview",
  "/operational/companies": "op_overview",
  "/operational/catalog": "op_overview",
  "/operational/impact": "op_simulation",
};

export function findRouteByPath(hashValue: string): AnyRouteDef | undefined {
  const normalized = hashValue
    .replace(/^#/, "")
    .trim()
    .replace(/\/+$/, "")
    .toLowerCase();
  if (!normalized) return undefined;
  const direct = ALL_ROUTES.find((r) => r.path.toLowerCase() === normalized);
  if (direct) return direct;
  const legacyTarget = LEGACY_PATH_REDIRECTS[normalized];
  return legacyTarget ? getRouteById(legacyTarget) : undefined;
}

export function getRouteById(tab: ActiveTab): AnyRouteDef {
  return ALL_ROUTES.find((r) => r.id === tab) ?? NAV_ROUTES[0];
}

export function getSidebarModulesForSection(section: IntelligenceSection): NavRouteDef[] {
  if (section === "structural") {
    return NAV_ROUTES.filter((r) => r.section === "structural" && r.id !== "executive");
  }
  return NAV_ROUTES.filter((r) => r.section === section);
}

export function getExpandedSectionForTab(tab: ActiveTab): IntelligenceSection | null {
  if (tab === "executive") {
    return null;
  }
  const route = getRouteById(tab);
  return route.section ?? null;
}

export function getSidebarDestinationForTab(tab: ActiveTab): SidebarDestinationId {
  if (tab === "executive") return "nav_executive";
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
    tab === "hub_combined"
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
