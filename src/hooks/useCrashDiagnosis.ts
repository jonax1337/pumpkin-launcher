import { queryOptions, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { crashKeys } from "./queryKeys";
import { defaultMemory } from "./useMemory";

const diagnosisQuery = (qc: QueryClient, instanceId: string) => queryOptions({
  queryKey: crashKeys.diagnosis(instanceId),
  queryFn: async () => api.crashDiagnose(instanceId, await defaultMemory(qc)),
  staleTime: Infinity,
  gcTime: Infinity,
  retry: false,
});

/** Länger wartet die Oberfläche nach einem Absturz nicht auf die Ursache, bevor sie ihn zeigt. */
const DIAGNOSIS_WAIT_MS = 500;

/** Ersetzt die Befunde des vorigen Absturzes; fertig, wenn die neuen da sind oder die Wartezeit um ist. */
export function renewCrashDiagnosis(qc: QueryClient, instanceId: string): Promise<unknown> {
  const query = diagnosisQuery(qc, instanceId);
  qc.removeQueries({ queryKey: query.queryKey });
  return Promise.race([qc.prefetchQuery(query), new Promise((done) => setTimeout(done, DIAGNOSIS_WAIT_MS))]);
}

/**
 * Befunde zum letzten Absturz der Instanz. Sie beschreiben diesen Absturz und bleiben stehen, auch wenn der Nutzer etwas
 * behebt: Sonst verdoppelte ein zweiter Klick auf „RAM erhöhen“ den neuen Wert noch einmal. `useGameEvents` lädt sie nach
 * jedem Absturz neu.
 */
export function useCrashDiagnosis(instanceId: string, { enabled }: { enabled: boolean }) {
  const qc = useQueryClient();
  // Jeder Spielen-Knopf fragt nach dem Absturz: nur wo es einen gab, liest das Backend Berichte.
  return useQuery({ ...diagnosisQuery(qc, instanceId), enabled });
}
