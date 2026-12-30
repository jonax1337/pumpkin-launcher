import { create } from "zustand";
import { pickRecentInstance, useInstances } from "@/hooks/useInstances";
import type { Instance } from "@/lib/types";

const useChosen = create<{ id: string | null }>(() => ({ id: null }));

/** Die Instanz, mit der man gerade arbeitet: Sie steht auf dem Start, und ihre Landschaft färbt jede Seite ohne eigene. */
export const chooseInstance = (id: string) => useChosen.setState({ id });

/** Die gewählte, sonst die zuletzt gespielte Instanz; undefined, solange es keine gibt. */
const currentOf = (instances: Instance[] | undefined, id: string | null) => instances?.find((instance) => instance.id === id) ?? pickRecentInstance(instances);

export function useCurrentInstance() {
  const id = useChosen((s) => s.id);
  return currentOf(useInstances().data, id);
}

/** Steht diese Instanz gerade groß auf dem Schirm, auf dem Start oder auf ihrer eigenen Seite? */
export const isOnStage = (instanceId: string, instances: Instance[] | undefined) =>
  location.pathname === `/instances/${instanceId}` || (location.pathname === "/" && currentOf(instances, useChosen.getState().id)?.id === instanceId);
