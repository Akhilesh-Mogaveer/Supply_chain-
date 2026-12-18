import { useCallback, useMemo, useState, type ReactNode } from "react";
import {
  OperationalSimulationSessionContext,
  type OperationalSimulationSessionEntry,
} from "../../state/operationalSimulationSession";
import type {
  OperationalSimulationData,
  OperationalSimulationRequest,
} from "../../types/operational";

export function OperationalSimulationProvider({ children }: { children: ReactNode }) {
  const [sessionRuns, setSessionRuns] = useState<OperationalSimulationSessionEntry[]>([]);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  const recordRun = useCallback(
    (request: OperationalSimulationRequest, result: OperationalSimulationData) => {
      const id = `${result.mode}-${result.disruption_target.disrupted_supplier_id}-${result.disruption_target.component_id}-${Date.now()}`;
      const executedAtLabel = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      const entry: OperationalSimulationSessionEntry = {
        id,
        executedAtLabel,
        request,
        result,
      };
      setSessionRuns((prev) => [entry, ...prev].slice(0, 5));
      setActiveRunId(id);
    },
    []
  );

  const selectRun = useCallback((runId: string) => {
    setActiveRunId(runId);
  }, []);

  const value = useMemo(() => {
    const latestRun = sessionRuns[0] ?? null;
    const activeRun = sessionRuns.find((entry) => entry.id === activeRunId) ?? latestRun;
    return {
      sessionRuns,
      activeRunId,
      latestRun,
      activeRun,
      recordRun,
      selectRun,
    };
  }, [sessionRuns, activeRunId, recordRun, selectRun]);

  return (
    <OperationalSimulationSessionContext.Provider value={value}>
      {children}
    </OperationalSimulationSessionContext.Provider>
  );
}
