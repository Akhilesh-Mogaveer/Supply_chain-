/**
 * Centralized Neo-Brutalism canvas and SVG theme constants synchronized with
 * CSS custom properties in `frontend/src/styles/index.css`.
 *
 * Strictly reserved for HTML5 Canvas 2D / SVG / data-series color mapping;
 * DOM styling must reference CSS variables (`var(--*)`) directly.
 */
export const NB_THEME = {
  paper: "#FFF8E7",
  surface: "#FFFFFF",
  surfaceAlt: "#FFF1C9",
  ink: "#111111",
  inkSoft: "#3D3D3D",
  inkMuted: "#6B6B6B",
  accent: "#FFD23F",
  accent2: "#6C5CE7",
} as const;

export const NB_RISK_COLORS = {
  critical: "#FF4D5E",
  high: "#FF9F1C",
  moderate: "#4D9DFF",
  low: "#2ED47A",
  minimal: "#B8B8B8",
} as const;

export const NB_CATEGORY_COLOR_MAP: Record<string, string> = {
  Critical: NB_RISK_COLORS.critical,
  High: NB_RISK_COLORS.high,
  Moderate: NB_RISK_COLORS.moderate,
  Low: NB_RISK_COLORS.low,
  Minimal: NB_RISK_COLORS.minimal,
  Fallback: NB_RISK_COLORS.minimal,
};

export function getRiskCategoryColor(category?: string): string {
  return (category && NB_CATEGORY_COLOR_MAP[category]) || NB_RISK_COLORS.minimal;
}

export const NB_CLASSIFICATION_COLORS = {
  structural_and_operational_exposure: NB_RISK_COLORS.moderate,
  structural_exposure_only: NB_THEME.accent2,
  operational_exposure_only: NB_RISK_COLORS.low,
  insufficient_operational_evidence: NB_RISK_COLORS.high,
  insufficient_structural_evidence: NB_RISK_COLORS.critical,
  no_detected_exposure_in_available_data: NB_RISK_COLORS.minimal,
} as const;

export const NB_EVIDENCE_COLORS = {
  verified: NB_RISK_COLORS.low,
  disclosed: NB_RISK_COLORS.moderate,
  candidate: NB_RISK_COLORS.high,
  scenario_only: NB_THEME.accent2,
} as const;
