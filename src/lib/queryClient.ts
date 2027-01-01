import { MutationCache, QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { isCancelled } from "@/lib/errors";

/** Abfragen ohne eigene Angabe gelten kurz als frisch; was seltener wechselt, setzt `staleTime` selbst (hooks/staleTimes.ts). */
const DEFAULT_STALE_MS = 30_000;

/**
 * Der eine Client der App: auch Code außerhalb von React (Stores, Anmeldeablauf) kommt so an den Cache.
 * Mutations-Fehler zentral als Toast; Mutationen mit eigenem Fehler-Toast setzen `meta.ownErrorToast`.
 * Query-Fehler zeigen die Seiten inline.
 */
export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (err, _vars, _ctx, mutation) => {
      if (mutation.meta?.ownErrorToast) return;
      // Abbrechen war Absicht: neutral melden, nicht als Fehler.
      if (isCancelled(err)) toast(err.message);
      else toast.error(err.message);
    },
  }),
  // Alle Antworten kommen vom Backend auf diesem Rechner, und das meiste davon geht ohne Netz. TanStack Query hielte sonst nach dem
  // Verlust der Verbindung alles an, auch Spielen und Löschen; was Netz braucht, scheitert so mit seinem eigenen Grund.
  defaultOptions: {
    queries: { staleTime: DEFAULT_STALE_MS, refetchOnWindowFocus: false, refetchOnReconnect: true, retry: 1, networkMode: "always" },
    mutations: { networkMode: "always" },
  },
});
