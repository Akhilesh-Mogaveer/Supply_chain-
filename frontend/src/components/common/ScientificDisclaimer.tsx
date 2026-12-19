import { Scale } from "lucide-react";

interface ScientificDisclaimerProps {
  note?: string;
}

export function ScientificDisclaimer({ note }: ScientificDisclaimerProps) {
  return (
    <aside
      aria-label="Scientific Scope and Structural Boundary"
      className="flex items-start gap-3 rounded-lg border border-seam bg-basalt px-4 py-3 text-xs leading-relaxed text-slate-300"
    >
      <Scale
        size={16}
        strokeWidth={1.5}
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-slate-400"
      />
      <div>
        <span className="font-medium text-slate-200">Structural scope boundary: </span>
        <span>
          {note ??
            "Supply Chain Atlas models unweighted binary recorded supplier-to-customer links only (no transaction volumes, capacities, inventory buffers, or failure probabilities). Metrics reflect topological exposure and recorded supplier redundancy—never operational failure or financial loss."}
        </span>
      </div>
    </aside>
  );
}
