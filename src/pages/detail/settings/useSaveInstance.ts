import { useQueryClient } from "@tanstack/react-query";
import { useUpdateInstance } from "@/hooks/useInstances";
import { useLatest } from "@/hooks/useLatest";
import { instanceKeys } from "@/hooks/queryKeys";
import type { Instance } from "@/lib/types";

/** Ändert Felder auf dem neuesten Stand der Instanz. Jede Änderung gilt sofort; Fehler meldet die App. */
export function useSaveInstance(instance: Instance) {
  const qc = useQueryClient();
  const update = useUpdateInstance();
  const latest = useLatest(instance);
  return (patch: Partial<Instance>) => {
    const key = instanceKeys.detail(instance.id);
    const next = { ...(qc.getQueryData<Instance>(key) ?? latest.current), ...patch };
    // Gespeichert wird die ganze Instanz: Ohne den Vorgriff nähme die nächste Änderung diese wieder zurück, solange sie läuft.
    qc.setQueryData(key, next);
    update.mutate(next, { onError: () => void qc.invalidateQueries({ queryKey: instanceKeys.all }) });
  };
}
