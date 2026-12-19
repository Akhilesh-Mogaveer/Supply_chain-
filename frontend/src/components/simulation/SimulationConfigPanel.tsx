import { Layers, Play, Plus, Settings2, Trash2, Zap } from "lucide-react";
import type { CompanySummaryItem, RecommendedScenarioItem } from "../../types/sccs";

interface SimulationConfigPanelProps {
  mode: "single" | "multiple";
  onModeChange: (nextMode: "single" | "multiple") => void;
  singleTarget: string;
  onSingleTargetChange: (nextId: string) => void;
  multiTargets: string[];
  onAddMultiTarget: (id: string) => void;
  onRemoveMultiTarget: (id: string) => void;
  addCandidate: string;
  onAddCandidateChange: (nextId: string) => void;
  scenarioId: string;
  onScenarioIdChange: (nextVal: string) => void;
  companies: CompanySummaryItem[];
  companyNameMap: Map<string, string>;
  recommended: RecommendedScenarioItem[];
  loading: boolean;
  onExecuteSingle: () => void;
  onExecuteMulti: () => void;
  onRunPreset: (targetIds: string[], presetScenarioId: string) => void;
}

export function SimulationConfigPanel({
  mode,
  onModeChange,
  singleTarget,
  onSingleTargetChange,
  multiTargets,
  onAddMultiTarget,
  onRemoveMultiTarget,
  addCandidate,
  onAddCandidateChange,
  scenarioId,
  onScenarioIdChange,
  companies,
  companyNameMap,
  recommended,
  loading,
  onExecuteSingle,
  onExecuteMulti,
  onRunPreset,
}: SimulationConfigPanelProps) {
  return (
    <section
      aria-label="Disruption Simulation Controls"
      className="executive-panel executive-panel-gold-bright flex flex-col gap-3.5 rounded-xl p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5B84B]/25 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Settings2 size={15} className="shrink-0 text-[#E5B84B]" aria-hidden="true" />
            <h2 className="font-industrial m-0 text-sm font-semibold tracking-[0.02em] text-[#F8F4EA] sm:text-base">
              Disruption Scenario Configuration
            </h2>
          </div>
          <p className="mt-1 mb-0 text-xs text-[#879AB8]">
            Single-supplier BFS traversal or simultaneous multi-supplier cascade removal
          </p>
        </div>

        <div
          className="flex gap-1.5 rounded-lg border border-[#E5B84B]/35 bg-[#061020] p-1"
          role="group"
          aria-label="Simulation mode selector"
        >
          <button
            type="button"
            aria-pressed={mode === "single"}
            onClick={() => onModeChange("single")}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all ${
              mode === "single"
                ? "bg-[#E5B84B] text-[#061020] shadow-[0_0_12px_rgba(229,184,75,0.3)]"
                : "text-[#B8C7DD] hover:text-[#F5D77F]"
            }`}
          >
            <Zap size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>Single supplier</span>
          </button>
          <button
            type="button"
            aria-pressed={mode === "multiple"}
            onClick={() => onModeChange("multiple")}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all ${
              mode === "multiple"
                ? "bg-[#E5B84B] text-[#061020] shadow-[0_0_12px_rgba(229,184,75,0.3)]"
                : "text-[#B8C7DD] hover:text-[#F5D77F]"
            }`}
          >
            <Layers size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>Multi-supplier</span>
          </button>
        </div>
      </div>

      {mode === "single" ? (
        <form
          className="flex flex-wrap items-center gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            onExecuteSingle();
          }}
        >
          <label htmlFor="sim-single-target" className="sr-only">
            Select target supplier
          </label>
          <select
            id="sim-single-target"
            value={singleTarget}
            onChange={(e) => onSingleTargetChange(e.target.value)}
            className="executive-control-gold h-9 w-full rounded-lg px-3 text-xs text-[#F8F4EA] focus:outline-none sm:w-auto sm:min-w-72"
          >
            {companies.length === 0 ? (
              <option value="nvda">Nvidia (nvda)</option>
            ) : (
              companies.map((c) => (
                <option key={c.company_id} value={c.company_id}>
                  {c.company_name} ({c.company_id}) — Out: {c.out_degree}
                </option>
              ))
            )}
          </select>

          <label htmlFor="sim-scen-id" className="sr-only">
            Optional scenario identifier
          </label>
          <input
            id="sim-scen-id"
            placeholder="Scenario ID (optional)"
            value={scenarioId}
            onChange={(e) => onScenarioIdChange(e.target.value)}
            className="executive-control-gold h-9 rounded-lg px-3 text-xs text-[#F8F4EA] placeholder:text-[#7D92B2] focus:outline-none"
          />

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#F5D77F]/80 bg-[#E5B84B] px-4 text-xs font-semibold text-[#061020] shadow-[0_0_16px_rgba(229,184,75,0.28)] transition-all hover:bg-[#F5D77F] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play size={14} strokeWidth={1.8} aria-hidden="true" />
            <span>{loading ? "Simulating..." : "Execute Single BFS"}</span>
          </button>
        </form>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="sim-multi-add" className="sr-only">
              Add supplier to simultaneous disruption set
            </label>
            <select
              id="sim-multi-add"
              value={addCandidate}
              onChange={(e) => onAddCandidateChange(e.target.value)}
              className="executive-control-gold h-9 w-full rounded-lg px-3 text-xs text-[#F8F4EA] focus:outline-none sm:w-auto sm:min-w-72"
            >
              {companies.map((c) => (
                <option key={c.company_id} value={c.company_id}>
                  {c.company_name} ({c.company_id}) — Out: {c.out_degree}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => onAddMultiTarget(addCandidate)}
              className="executive-control-gold inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-[#DDE6F3] hover:text-[#F5D77F]"
            >
              <Plus size={14} strokeWidth={1.6} aria-hidden="true" />
              <span>Add target</span>
            </button>

            <input
              aria-label="Multi-scenario identifier"
              placeholder="Scenario ID (optional)"
              value={scenarioId}
              onChange={(e) => onScenarioIdChange(e.target.value)}
              className="executive-control-gold h-9 rounded-lg px-3 text-xs text-[#F8F4EA] placeholder:text-[#7D92B2] focus:outline-none"
            />

            <button
              type="button"
              disabled={loading || multiTargets.length === 0}
              onClick={onExecuteMulti}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-rose-400/70 bg-rose-500 px-4 text-xs font-semibold text-white transition-colors hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-50 sm:ml-auto"
            >
              <Play size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>{loading ? "Simulating..." : "Run simultaneous removal"}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#879AB8]">
              Active disruption set ({multiTargets.length})
            </span>
            {multiTargets.map((tid) => (
              <span
                key={tid}
                className="inline-flex items-center gap-2 rounded-md border border-rose-500/40 bg-rose-500/14 px-2.5 py-1 text-xs font-medium text-rose-200"
              >
                <span>
                  {companyNameMap.get(tid) ?? tid} ({tid})
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${tid}`}
                  onClick={() => onRemoveMultiTarget(tid)}
                  className="rounded p-0.5 hover:bg-rose-500/25"
                >
                  <Trash2 size={12} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>

          {recommended.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#E5B84B]/25 pt-3">
              <span className="text-xs text-[#879AB8]">Phase 5 presets</span>
              {recommended.slice(0, 5).map((rec) => {
                const tids = rec.target_supplier_ids
                  .split(";")
                  .map((s) => s.trim())
                  .filter(Boolean);
                return (
                  <button
                    key={rec.scenario_id}
                    type="button"
                    disabled={loading}
                    onClick={() => onRunPreset(tids, rec.scenario_id)}
                    className="executive-control-gold rounded-md px-2.5 py-1 text-xs text-[#C9D3E5] hover:text-[#F5D77F] disabled:opacity-50"
                  >
                    {rec.target_supplier_names}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
