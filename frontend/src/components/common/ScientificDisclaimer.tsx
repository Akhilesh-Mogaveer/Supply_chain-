import { Scale } from "lucide-react";

interface ScientificDisclaimerProps {
  note?: string;
}

export function ScientificDisclaimer({ note }: ScientificDisclaimerProps) {
  return (
    <aside
      aria-label="Scientific Scope and Structural Boundary"
      className="executive-panel executive-panel-gold flex items-start gap-3 rounded-xl px-4 py-3 text-xs leading-relaxed text-[#C9D3E5]"
    >
      <Scale
        size={16}
        strokeWidth={1.6}
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-[#E5B84B]"
      />
      <div>
        <span className="font-semibold text-[#E5B84B]">Structural scope boundary: </span>
        <span>
          {note ??
            "Supply Chain Atlas models unweighted binary recorded supplier-to-customer links only (no transaction volumes, capacities, inventory buffers, or failure probabilities). Metrics reflect topological exposure and recorded supplier redundancy—never operational failure or financial loss."}
        </span>
      </div>
    </aside>
  );
}
