import type { Instance } from "@/lib/types";
import { startContentInstall, withTarget } from "./useContent";

type BackgroundTask = {
  /** Was der Vorgang betrifft (Projekt-ID o. ä.), damit die passende Zeile ihren Fortschritt zeigt. */
  key: string;
  /** Name im Aufgaben-Menü während des Laufs, `doneLabel` danach. */
  label: string;
  doneLabel: string;
  /** Das Aufgaben-Menü zeigt „Abbrechen“. */
  cancellable?: boolean;
  /** Die Instanz, an der der Vorgang arbeitet; ohne Angabe legt er eine neue an. */
  instanceId?: string;
  task: (operationId: string) => Promise<Instance>;
  /** Läuft nur bei Erfolg. */
  onDone?: (result: Instance) => void;
};

/** Startet einen Vorgang im Hintergrund: Fortschritt und Verlauf im Aufgaben-Menü, einer nach dem anderen (`useContentPending`). */
export function startBackgroundTask({ key, label, doneLabel, cancellable, instanceId, task, onDone }: BackgroundTask) {
  void startContentInstall(withTarget(key, task, label, { cancellable, doneLabel, instanceIds: instanceId ? [instanceId] : undefined }), onDone);
}
