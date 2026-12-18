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
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Wrench,
  Zap,
} from "lucide-react";
import type { ConsoleTab, IntelligenceSection } from "../types/sccs";

export interface NavRouteDef {
  id: ConsoleTab;
  section: IntelligenceSection;
  path: string;
  label: string;
  subtitle: string;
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
    icon: LayoutDashboard,
  },
  {
    id: "network",
    section: "structural",
    path: "/structural/network",
    label: "Network Explorer",
    subtitle: "Interactive directed graph canvas & company adjacency directory",
    icon: Network,
  },
  {
    id: "simulator",
    section: "structural",
    path: "/structural/simulator",
    label: "Simulation Workbench",
    subtitle: "Single & multi-supplier simultaneous BFS disruption cascades",
    icon: Zap,
  },
  {
    id: "risk",
    section: "structural",
    path: "/structural/risk",
    label: "Risk Intelligence Center",
    subtitle: "Phase 5 criticality decomposition & structural vulnerability ranking",
    icon: ShieldAlert,
  },
  {
    id: "scenarios",
    section: "structural",
    path: "/structural/scenarios",
    label: "Scenario Intelligence",
    subtitle: "Phase 5 curated multi-disruption strategies & consistent comparison",
    icon: Layers,
  },
  {
    id: "resilience",
    section: "structural",
    path: "/structural/resilience",
    label: "Structural Resilience",
    subtitle: "Phase 3 unaffected recorded supplier audit across cascade tiers",
    icon: GitBranch,
  },
  {
    id: "validation",
    section: "structural",
    path: "/structural/validation",
    label: "Model Validation",
    subtitle: "Phase 6 weight sensitivity, rank stability & synthetic checks",
    icon: ShieldCheck,
  },
  {
    id: "company",
    section: "structural",
    path: "/structural/company",
    label: "Company Inspector",
    subtitle: "Deep-dive upstream suppliers, downstream customers & risk breakdown",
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
    icon: Factory,
  },
  {
    id: "op_industries",
    section: "operational",
    path: "/operational/industries",
    label: "Industry Explorer",
    subtitle: "Electronics, Automotive, Pharmaceuticals & Food/Agriculture pilot coverage",
    badge: "Foundation",
    icon: Compass,
  },
  {
    id: "op_companies",
    section: "operational",
    path: "/operational/companies",
    label: "Company & Facility Explorer",
    subtitle: "30 pilot firms separating manufacturing capacity sites from legal HQs",
    badge: "Foundation",
    icon: Building2,
  },
  {
    id: "op_catalog",
    section: "operational",
    path: "/operational/catalog",
    label: "Product & Component Explorer",
    subtitle: "Finished products, components & procurement vs. formulation BOMs",
    badge: "Foundation",
    icon: Package,
  },
  {
    id: "op_relationships",
    section: "operational",
    path: "/operational/relationships",
    label: "Supplier Relationship Explorer",
    subtitle: "Disclosed SEC links vs. unverified structural candidate relationships",
    badge: "Live",
    icon: Link2,
  },
  {
    id: "op_alternatives",
    section: "operational",
    path: "/operational/alternatives",
    label: "Alternative Supplier Workbench",
    subtitle: "Read-only qualification, capability & compatibility audit (no false capacity)",
    badge: "Live",
    icon: Wrench,
  },
  {
    id: "op_simulation",
    section: "operational",
    path: "/operational/simulation",
    label: "Operational Simulation",
    subtitle: "Evidence-only vs. segregated scenario stress-test disruption runs",
    badge: "Live",
    icon: FlaskConical,
  },
  {
    id: "op_impact",
    section: "operational",
    path: "/operational/impact",
    label: "Operational Impact Dashboard",
    subtitle: "Residual unmet demand, buffer drawdowns & allocation accounting",
    badge: "Live",
    icon: Activity,
  },
  {
    id: "op_quality",
    section: "operational",
    path: "/operational/quality",
    label: "Evidence & Data Quality",
    subtitle: "Scenario pathway consistency validation & availability diagnostics",
    badge: "Foundation",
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
    icon: Scale,
  },
  {
    id: "comb_exposure",
    section: "combined",
    path: "/combined/exposure",
    label: "Structural vs Operational Exposure",
    subtitle: "Filter reconciled firms by structural criticality, industry & evidence tier",
    badge: "Live",
    icon: Sparkles,
  },
  {
    id: "comb_compare",
    section: "combined",
    path: "/combined/compare",
    label: "Company Comparison",
    subtitle: "Side-by-side structural & operational comparison without invented scores",
    badge: "Live",
    icon: GitCompare,
  },
  {
    id: "comb_components",
    section: "combined",
    path: "/combined/components",
    label: "Component Alternative Scarcity",
    subtitle: "Limited qualified alternatives paired with buyer/supplier structural position",
    badge: "Live",
    icon: Boxes,
  },
  {
    id: "comb_mapping",
    section: "combined",
    path: "/combined/mapping",
    label: "Entity Mapping Explorer",
    subtitle: "Audit matched, unmatched, ambiguous & requires-review reconciliations",
    badge: "Live",
    icon: Target,
  },
  {
    id: "comb_traceability",
    section: "combined",
    path: "/combined/traceability",
    label: "Evidence Traceability",
    subtitle: "Source tables, USD exclusions & scenario-only isolation audit",
    badge: "Live",
    icon: FileSearch,
  },
];

export function findRouteByPath(hashValue: string): NavRouteDef | undefined {
  const normalized = hashValue.replace(/^#/, "").trim().toLowerCase();
  if (!normalized) return undefined;
  return NAV_ROUTES.find((r) => r.path.toLowerCase() === normalized);
}

export function getRouteById(tab: ConsoleTab): NavRouteDef {
  return NAV_ROUTES.find((r) => r.id === tab) ?? NAV_ROUTES[0];
}
