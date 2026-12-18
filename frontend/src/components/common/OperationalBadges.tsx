import type {
  CompatibilityStatus,
  EvidenceStatus,
  IndustryType,
  MeasurementStatus,
} from "../../types/operational";
import type { ComparisonClassification, MappingStatus } from "../../types/combined";
import { CLASSIFICATION_LABELS, INDUSTRY_LABELS } from "./badgeLabels";
import { StatusBadge } from "./StatusBadge";

export function EvidenceStatusBadge({ status }: { status: EvidenceStatus | string }) {
  const s = status.toLowerCase();
  if (s === "verified") return <StatusBadge label="Verified" variant="emerald" />;
  if (s === "disclosed") return <StatusBadge label="Disclosed (SEC/Filing)" variant="teal" />;
  if (s === "candidate") return <StatusBadge label="Candidate (Unverified)" variant="amber" />;
  if (s === "scenario-only" || s === "scenario") {
    return <StatusBadge label="Scenario-Only" variant="iris" />;
  }
  return <StatusBadge label={status} variant="neutral" />;
}

export function MeasurementStatusBadge({
  status,
}: {
  status: MeasurementStatus | string;
}) {
  const s = status.toLowerCase();
  if (s === "verified" || s === "available" || s === "known_available") {
    return <StatusBadge label="Verified / Available" variant="emerald" />;
  }
  if (s === "disclosed") {
    return <StatusBadge label="Disclosed" variant="teal" />;
  }
  if (s === "partial") {
    return <StatusBadge label="Partial Data" variant="amber" />;
  }
  if (s === "scenario" || s === "scenario_only_available") {
    return <StatusBadge label="Scenario Assumption" variant="iris" />;
  }
  if (s === "financial_disclosure_only_excluded") {
    return <StatusBadge label="USD Balance Excluded" variant="amber" />;
  }
  if (s === "unavailable_in_real_data" || s === "not_disclosed" || s === "unknown") {
    return <StatusBadge label="Unknown / Unavailable" variant="crimson" />;
  }
  return <StatusBadge label={status} variant="neutral" />;
}

export function IndustryBadge({ industry }: { industry: IndustryType | string }) {
  const label = INDUSTRY_LABELS[industry as IndustryType] ?? industry;
  const variantMap: Record<string, "teal" | "iris" | "emerald" | "amber"> = {
    electronics: "teal",
    automotive: "iris",
    pharmaceuticals: "emerald",
    food_agriculture: "amber",
  };
  return <StatusBadge label={label} variant={variantMap[industry] ?? "neutral"} />;
}

export function MappingStatusBadge({ status }: { status: MappingStatus }) {
  if (status === "matched") return <StatusBadge label="Matched" variant="emerald" />;
  if (status === "unmatched") return <StatusBadge label="Unmatched" variant="neutral" />;
  if (status === "ambiguous") return <StatusBadge label="Ambiguous (Blocked)" variant="crimson" />;
  return <StatusBadge label="Requires Review" variant="amber" />;
}

export function StructuralExposureBadge({
  category,
  present = true,
}: {
  category?: string | null;
  present?: boolean;
}) {
  if (!present) return <StatusBadge label="Absent in Structural Graph" variant="neutral" />;
  if (category) return <StatusBadge label={`Structural: ${category}`} />;
  return <StatusBadge label="Structural Exposed" variant="teal" />;
}

export function OperationalExposureBadge({
  hasExposure,
  tier,
}: {
  hasExposure: boolean;
  tier?: string;
}) {
  if (!hasExposure) return <StatusBadge label="No Real Op Dependencies" variant="neutral" />;
  if (tier === "disclosed" || tier === "verified") {
    return <StatusBadge label="Operational: Disclosed" variant="teal" />;
  }
  if (tier === "mixed") {
    return <StatusBadge label="Operational: Mixed" variant="teal" />;
  }
  if (tier === "candidate") {
    return <StatusBadge label="Operational: Candidate" variant="amber" />;
  }
  return <StatusBadge label="Operational Exposed" variant="teal" />;
}

export function ComparisonClassificationBadge({
  classification,
}: {
  classification: ComparisonClassification;
}) {
  const variantMap: Record<
    ComparisonClassification,
    "teal" | "emerald" | "amber" | "crimson" | "iris" | "neutral"
  > = {
    structural_and_operational_exposure: "teal",
    structural_exposure_only: "iris",
    operational_exposure_only: "emerald",
    insufficient_operational_evidence: "amber",
    insufficient_structural_evidence: "crimson",
    no_detected_exposure_in_available_data: "neutral",
  };
  return (
    <StatusBadge
      label={CLASSIFICATION_LABELS[classification] ?? classification}
      variant={variantMap[classification] ?? "neutral"}
    />
  );
}

export function CompatibilityStatusBadge({ status }: { status: CompatibilityStatus | string }) {
  if (status === "eligible") return <StatusBadge label="Qualified" variant="emerald" />;
  if (status === "conditionally_eligible") {
    return <StatusBadge label="Conditional" variant="amber" />;
  }
  if (status === "ineligible") return <StatusBadge label="Rejected" variant="crimson" />;
  if (status === "unknown") return <StatusBadge label="Unknown" variant="neutral" />;
  return <StatusBadge label={status} variant="neutral" />;
}
