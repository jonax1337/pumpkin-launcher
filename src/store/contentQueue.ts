import { create } from "zustand";

/** Ein vorgemerkter Inhalts-Vorgang. `target` sagt, was er betrifft (Projekt-ID), damit die passende Zeile „Vorgemerkt“ zeigt. */
export interface QueuedContent {
  id: string;
  target: string;
  label: string;
  /** Die Instanzen, an denen er arbeiten wird; fehlt, wenn er eine neue anlegt. */
  instanceIds?: string[];
  /** Meldet Fehler selbst und ist fertig, wenn der Vorgang zu Ende ist; die Warteschlange setzt danach den nächsten fort. */
  start: () => Promise<unknown>;
}

/** Inhalts-Vorgänge, die auf den laufenden warten; sie laufen der Reihe nach (hooks/contentQueue.ts). */
export const useContentQueue = create<{ jobs: QueuedContent[] }>(() => ({ jobs: [] }));

/** Der Vorgang, der an der Instanz arbeitet (`running`), sonst der erste, der für sie vorgemerkt ist; null, wenn sie frei ist. */
export function jobOn(instanceId: string, running: { label: string | null; instanceIds: string[] }, jobs: QueuedContent[]) {
  if (running.label && running.instanceIds.includes(instanceId)) return { label: running.label, queued: false };
  const waiting = jobs.find((job) => job.instanceIds?.includes(instanceId));
  return waiting ? { label: waiting.label, queued: true } : null;
}
