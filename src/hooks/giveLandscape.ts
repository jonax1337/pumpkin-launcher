import type { QueryClient } from "@tanstack/react-query";
import { instanceSaved } from "./useInstances";
import { api } from "@/lib/api";
import type { Instance } from "@/lib/types";
import type { Landscape } from "@/stage/landscapes";
import { sceneOf } from "@/store/look";

/** Gibt der neuen Instanz die Landschaft, mit der sie auf der Bühne stand; eine, die schon eine hat, behält sie. */
export async function giveLandscape(qc: QueryClient, instance: Instance, landscape: Landscape): Promise<Instance> {
  if (instance.scene) return instance;
  try {
    const saved = await api.setInstanceScene(instance.id, sceneOf(landscape));
    void instanceSaved(qc, saved);
    return saved;
  } catch (err) {
    // Die Instanz gibt es: Mit der Landschaft aus ihrer ID ist sie trotzdem vollständig.
    console.warn("Landschaft nicht gesetzt", err);
    return instance;
  }
}
