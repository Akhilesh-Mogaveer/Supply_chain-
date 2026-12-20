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
      className="nb-panel flex flex-col gap-3.5 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[var(--ink)] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Settings2 size={15} className="shrink-0 text-[var(--ink)]" aria-hidden="true" />
            <h2 className="font-display m-0 text-sm font-bold tracking-[0.01em] text-[var(--ink)] sm:text-base">
              Disruption Scenario Configuration
            </h2>
          </div>
          <p className="mt-1 mb-0 text-xs text-[var(--ink-soft)]">
            Single-supplier BFS traversal or simultaneous multi-supplier cascade removal
          </p>
        </div>

        <div
          className="flex gap-1.5"
          role="group"
          aria-label="Simulation mode selector"
        >
          <button
            type="button"
            aria-pressed={mode === "single"}
            onClick={() => onModeChange("single")}
            className={`nb-button inline-flex h-8 items-center gap-1.5 px-3 text-xs ${
              mode === "single"
                ? ""
                : "!bg-[var(--surface)] hover:!bg-[var(--accent)]"
            }`}
          >
            <Zap size={14} strokeWidth={1.8} aria-hidden="true" />
            <span>Single supplier</span>
          </button>
          <button
            type="button"
            aria-pressed={mode === "multiple"}
            onClick={() => onModeChange("multiple")}
            className={`nb-button inline-flex h-8 items-center gap-1.5 px-3 text-xs ${
              mode === "multiple"
                ? ""
                : "!bg-[var(--surface)] hover:!bg-[var(--accent)]"
            }`}
          >
            <Layers size={14} strokeWidth={1.8} aria-hidden="true" />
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
            className="nb-input h-9 w-full px-3 text-xs text-[var(--ink)] sm:w-auto sm:min-w-72"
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
            className="nb-input h-9 px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
          />

          <button
            type="submit"
            disabled={loading}
            className="nb-button inline-flex h-9 items-center gap-2 px-4 text-xs disabled:cursor-not-allowed disabled:opacity-50"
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
              className="nb-input h-9 w-full px-3 text-xs text-[var(--ink)] sm:w-auto sm:min-w-72"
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
              className="nb-button inline-flex h-9 items-center gap-1.5 !bg-[var(--surface)] px-3 text-xs hover:!bg-[var(--accent)]"
            >
              <Plus size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>Add target</span>
            </button>

            <input
              aria-label="Multi-scenario identifier"
              placeholder="Scenario ID (optional)"
              value={scenarioId}
              onChange={(e) => onScenarioIdChange(e.target.value)}
              className="nb-input h-9 px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
            />

            <button
              type="button"
              disabled={loading || multiTargets.length === 0}
              onClick={onExecuteMulti}
              className="nb-button inline-flex h-9 items-center gap-2 !bg-[var(--risk-critical)] px-4 text-xs disabled:cursor-not-allowed disabled:opacity-50 sm:ml-auto"
            >
              <Play size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>{loading ? "Simulating..." : "Run simultaneous removal"}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[var(--ink-soft)]">
              Active disruption set ({multiTargets.length})
            </span>
            {multiTargets.map((tid) => (
              <span
                key={tid}
                className="inline-flex items-center gap-2 rounded-[4px] border-2 border-[var(--ink)] bg-[var(--risk-critical)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--ink)]"
              >
                <span>
                  {companyNameMap.get(tid) ?? tid} ({tid})
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${tid}`}
                  onClick={() => onRemoveMultiTarget(tid)}
                  className="rounded-[2px] p-0.5 hover:bg-[var(--surface)]"
                >
                  <Trash2 size={12} strokeWidth={1.8} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>

          {recommended.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 border-t-2 border-[var(--ink)] pt-3">
              <span className="text-xs font-medium text-[var(--ink-soft)]">Phase 5 presets</span>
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
                    className="nb-button !bg-[var(--surface)] px-2.5 py-1 text-xs !font-medium hover:!bg-[var(--accent)] disabled:opacity-50"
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
