import type { IndustryType } from "../../types/operational";
import type { ComparisonClassification } from "../../types/combined";

export const INDUSTRY_LABELS: Record<IndustryType, string> = {
  electronics: "Electronics",
  automotive: "Automotive",
  pharmaceuticals: "Pharmaceuticals",
  food_agriculture: "Food & Agriculture",
};

export const CLASSIFICATION_LABELS: Record<ComparisonClassification, string> = {
  structural_and_operational_exposure: "Structural + Operational Exposure",
  structural_exposure_only: "Structural Exposure Only",
  operational_exposure_only: "Operational Exposure Only",
  insufficient_operational_evidence: "Insufficient Operational Evidence",
  insufficient_structural_evidence: "Insufficient Structural Evidence",
  no_detected_exposure_in_available_data: "No Detected Exposure",
};

export const CLASSIFICATION_DESCRIPTIONS: Record<ComparisonClassification, string> = {
  structural_and_operational_exposure:
    "Entity is connected in the 250-company structural topology AND has verified/disclosed or candidate operational dependencies/capabilities.",
  structural_exposure_only:
    "Entity is matched across both datasets with structural exposure, while the operational audit recorded zero procurement/capability dependencies.",
  operational_exposure_only:
    "Entity has verified/disclosed operational supply dependencies or capabilities, while having no structural edges or sitting outside the 250-company graph.",
  insufficient_operational_evidence:
    "Structural exposure is present, but operational impact cannot be evaluated because the company lies outside the 30-company pilot or lacks verified identity reconciliation.",
  insufficient_structural_evidence:
    "Operational entity has missing structural metrics or sits outside the 250-company structural graph without disclosed procurement links.",
  no_detected_exposure_in_available_data:
    "Isolated structural node with zero recorded edges and no detected operational supply exposure.",
};
