import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { MINUTE } from "@/lib/time";
import type { Instance, Mod } from "@/lib/types";
import { contentKeys } from "./queryKeys";

/** Dateigröße und Metadaten ändern sich nur, wenn sich die Inhaltsliste ändert; dann wechselt der Schlüssel. */
const ANALYSIS_STALE_MS = 5 * MINUTE;

const SIGNATURE_SEED = 5381;
const SIGNATURE_MULTIPLIER = 33;

/** Kurzer Stand der Inhaltsliste (welche Dateien, ob ein): ändert sich die Liste, liest das Backend neu. */
function signatureOf(mods: Mod[]) {
  let hash = SIGNATURE_SEED;
  for (const mod of mods) {
    const fileState = `${mod.fileName}|${mod.sha1}|${mod.enabled}`;
    for (const character of fileState) hash = (hash * SIGNATURE_MULTIPLIER + character.charCodeAt(0)) >>> 0;
  }
  return `${mods.length}:${hash}`;
}

const analysisQuery = (instance: Instance) => ({
  queryKey: contentKeys.analysis(instance.id, signatureOf(instance.mods)),
  queryFn: () => api.contentAnalysis(instance.id),
  staleTime: ANALYSIS_STALE_MS,
  retry: false,
});

/**
 * Liest schon, wenn jemand auf eine Instanz zeigt: Ihre Inhalte stehen dann beim Öffnen gleich in der richtigen Reihenfolge,
 * samt Paketen und Shadern, die erst mit der Auswahl des Spiels erscheinen (`usePackSelection`).
 */
export function prefetchContentAnalysis(instance: Instance) {
  if (!instance.mods.length) return;
  void queryClient.prefetchQuery(analysisQuery(instance));
  void queryClient.prefetchQuery({ queryKey: contentKeys.packs(instance.id), queryFn: () => api.packSelection(instance.id), retry: false });
}

/**
 * Größe und Datum der Dateien samt Hinweisen aus den Mod-Metadaten. Beim Wechsel der Liste bleibt der alte Stand stehen,
 * bis der neue da ist (die Liste springt nicht).
 */
export function useContentAnalysis(instance: Instance) {
  return useQuery({
    ...analysisQuery(instance),
    enabled: instance.mods.length > 0,
    placeholderData: (previous) => previous,
  });
}
