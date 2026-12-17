import { Scale } from "lucide-react";

interface ScientificDisclaimerProps {
  note?: string;
}

export function ScientificDisclaimer({ note }: ScientificDisclaimerProps) {
  return (
    <aside
      aria-label="Scientific Scope and Structural Boundary"
      className="flex items-start gap-3 rounded-xl border border-teal-400/25 bg-teal-400/[0.06] px-4 py-3 text-xs leading-relaxed text-slate-300"
    >
      <Scale
        size={16}
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-teal-300"
      />
      <div>
        <strong className="font-semibold text-slate-100">Structural Scope Boundary: </strong>
        <span>
          {note ??
            "SCCS models unweighted binary recorded supplier-to-customer links only (no transaction volumes, capacities, inventory buffers, or failure probabilities). Metrics reflect topological exposure and recorded supplier redundancy—never operational failure or financial loss."}
        </span>
      </div>
    </aside>
  );
}
