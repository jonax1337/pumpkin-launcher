import { useInstances } from "@/hooks/useInstances";
import { useStorageOverview } from "@/hooks/useStorage";

/** Die Platzübersicht und die Instanzen mit ihrem Platz, die größten zuerst; was es nicht mehr gibt, fällt weg. */
export function useInstanceUsage() {
  const overview = useStorageOverview();
  const instances = useInstances().data ?? [];
  const usage = (overview.data?.instances ?? [])
    .flatMap(({ id, bytes }) => instances.filter((instance) => instance.id === id).map((instance) => ({ instance, bytes })))
    .sort((a, b) => b.bytes - a.bytes);
  return { overview, usage };
}

export type InstanceUsage = ReturnType<typeof useInstanceUsage>["usage"];
