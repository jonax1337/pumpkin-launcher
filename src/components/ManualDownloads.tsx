import { useCallback, useEffect } from "react";
import { create } from "zustand";
import { useAdoptDownloads, useBlockedDownloads, type ManualTarget } from "@/hooks/useAdoptDownloads";
import { instanceUrl } from "@/lib/routes";
import { useTasks } from "@/store/tasks";

/** Eine Aufgabe „Von Hand laden“: die Dateien einer Instanz und wie weit sie sind. */
export interface ManualEntry {
  key: number;
  target: ManualTarget;
  done: ReadonlySet<number>;
  /** Gescheitertes Einbauen mit seinem Grund. */
  failed: ReadonlyMap<number, string>;
  retry: (fileId: number) => void;
  /** Dateien, deren Seite schon geöffnet wurde. */
  opened: ReadonlySet<number>;
  /** Abgebrochen, aber noch zurücknehmbar: unsichtbar und ohne Suche, der Stand bleibt. */
  dropped: boolean;
}

export const useManualDownloads = create<{ entries: ManualEntry[] }>(() => ({ entries: [] }));

/** Ob das Aufgabenfenster unter seinem Knopf in der Titelleiste offen ist. */
export const useTasksPanel = create<{ open: boolean }>(() => ({ open: false }));

let nextKey = 0;

const patch = (key: number, changes: (entry: ManualEntry) => Partial<ManualEntry>) =>
  useManualDownloads.setState(({ entries }) => ({ entries: entries.map((e) => (e.key === key ? { ...e, ...changes(e) } : e)) }));

/**
 * Merkt Dateien vor, die CurseForge nur über die Webseite ausliefert, und zeigt sie im Aufgabenfenster.
 * Kommen für eine Instanz weitere dazu, bleiben ihre noch fehlenden in derselben Aufgabe.
 */
export function openManualDownloads(target: ManualTarget) {
  if (!target.items.length) return;
  useManualDownloads.setState(({ entries }) => {
    const before = entries.find((e) => e.target.instanceId === target.instanceId);
    const missing = before && !before.dropped
      ? before.target.items.filter((old) => !before.done.has(old.fileId) && !target.items.some((item) => item.fileId === old.fileId))
      : [];
    const entry: ManualEntry = {
      key: nextKey++,
      target: { ...target, items: [...missing, ...target.items] },
      done: new Set(),
      failed: new Map(),
      retry: () => {},
      opened: new Set(),
      dropped: false,
    };
    return { entries: [...entries.filter((e) => e !== before), entry] };
  });
  useTasksPanel.setState({ open: true });
}

export const dropManualDownloads = (key: number) => patch(key, () => ({ dropped: true }));
export const restoreManualDownloads = (key: number) => patch(key, () => ({ dropped: false }));
export const markManualPageOpened = (key: number, fileId: number) => patch(key, (e) => ({ opened: new Set(e.opened).add(fileId) }));

/**
 * Manche Autoren erlauben den Download ihrer Mods nur über CurseForge. Das umgeht Pumpkin Launcher nicht: Der Nutzer lädt
 * die Datei dort selbst, der Launcher sieht sie im Downloads-Ordner (Größe und Prüfsumme müssen stimmen) und baut sie ein.
 * Die Suche läuft hier, damit sie auch bei geschlossenem Aufgabenfenster weitergeht.
 */
export function ManualDownloads() {
  useBlockedDownloads(openManualDownloads);
  const entries = useManualDownloads((s) => s.entries);
  return entries.map((entry) => <Adoption key={entry.key} entry={entry} />);
}

function Adoption({ entry: { key, target, dropped } }: { entry: ManualEntry }) {
  const finish = useCallback(() => {
    useManualDownloads.setState(({ entries }) => ({ entries: entries.filter((e) => e.key !== key) }));
    useTasks.getState().push({ label: target.instanceName, sub: "", state: "done", to: instanceUrl(target.instanceId) });
  }, [key, target]);
  const { done, failed, retry } = useAdoptDownloads(dropped ? null : target, finish);
  useEffect(() => patch(key, () => ({ done, failed, retry })), [key, done, failed, retry]);
  return null;
}
