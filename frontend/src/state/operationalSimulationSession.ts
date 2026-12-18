import { createContext, useContext } from "react";
import type {
  OperationalSimulationData,
  OperationalSimulationRequest,
} from "../types/operational";

export interface OperationalSimulationSessionEntry {
  id: string;
  executedAtLabel: string;
  request: OperationalSimulationRequest;
  result: OperationalSimulationData;
}

export interface OperationalSimulationSessionContextValue {
  sessionRuns: OperationalSimulationSessionEntry[];
  activeRunId: string | null;
  latestRun: OperationalSimulationSessionEntry | null;
  activeRun: OperationalSimulationSessionEntry | null;
  recordRun: (
    request: OperationalSimulationRequest,
    result: OperationalSimulationData
  ) => void;
  selectRun: (runId: string) => void;
}

export const OperationalSimulationSessionContext =
  createContext<OperationalSimulationSessionContextValue | null>(null);

export function useOperationalSimulationSession(): OperationalSimulationSessionContextValue {
  const ctx = useContext(OperationalSimulationSessionContext);
  if (!ctx) {
    throw new Error(
      "useOperationalSimulationSession must be used inside OperationalSimulationProvider."
    );
  }
  return ctx;
}
