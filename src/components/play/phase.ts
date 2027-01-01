import type { UseQueryResult } from "@tanstack/react-query";
import { useInstanceStatus } from "@/hooks/useInstances";
import { t, useI18n } from "@/i18n";
import type { InstanceStatus } from "@/lib/types";
import { jobOn, useContentQueue } from "@/store/contentQueue";
import { useContentState } from "@/store/contentState";
import { useGame } from "@/store/game";

export type Phase = "loading" | "preparing" | "starting" | "running" | "crashed" | "installed" | "missing";

/** Minecraft startet oder läuft: das Backend lehnt dann jede Änderung an der Instanz ab. */
export const isGameLive = (phase: Phase) => phase === "starting" || phase === "running";

/** Es ist etwas im Gang (Installation, Start oder laufendes Spiel): Löschen, Reparieren und Kopieren sind gesperrt. */
export const isBusy = (phase: Phase) => phase === "preparing" || isGameLive(phase);

/** Was über eine Instanz bekannt ist; `derivePhase` macht daraus die eine Phase, die Spielen-Knopf und Palette zeigen. */
interface PhaseSignals {
  preparing: boolean;
  launching: boolean;
  crashed: boolean;
  status: Pick<UseQueryResult<InstanceStatus>, "data" | "isPending">;
}

export function derivePhase({ preparing, launching, crashed, status }: PhaseSignals): Phase {
  // „Spielen“ installiert zuerst, was noch fehlt: Kurz davor und nach einem Abbruch hieß es sonst einen Moment lang „Startet“.
  if (preparing || (launching && status.data && !status.data.installed)) return "preparing";
  if (status.data?.running) return "running";
  if (launching) return "starting";
  if (crashed) return "crashed";
  // Schlägt die Statusabfrage fehl, gilt die Instanz als nicht installiert; „Spielen“ installiert sie dann.
  if (status.isPending) return "loading";
  return status.data?.installed ? "installed" : "missing";
}

export function usePhase(instanceId: string): Phase {
  const status = useInstanceStatus(instanceId);
  const preparing = useGame((s) => !!s.installs[instanceId]);
  const launching = useGame((s) => !!s.launching[instanceId]);
  const crashed = useGame((s) => !!s.crashes[instanceId]);
  return derivePhase({ preparing, launching, crashed, status });
}

/** Welcher Vorgang an der Instanz arbeitet, als Satz mit seinem Namen; null, wenn keiner. */
export function useInstanceJob(instanceId: string): string | null {
  const { t } = useI18n();
  const job = useContentState((s) => (s.instanceIds.includes(instanceId) ? s.label : null));
  return job && t("detail.busy.job", { job });
}

const waitReason = (job: ReturnType<typeof jobOn>) => job && t(job.queued ? "detail.busy.queued" : "detail.busy.job", { job: job.label });

/** Warum Spielen und Löschen gerade warten müssen: Ein Vorgang ändert die Instanz oder ist für sie vorgemerkt. null = frei. */
export const instanceBlocker = (instanceId: string) => waitReason(jobOn(instanceId, useContentState.getState(), useContentQueue.getState().jobs));

/** Wie `instanceBlocker`, für mehrere Instanzen und immer auf dem Stand der Vorgänge. */
export function useInstanceBlockers(): (instanceId: string) => string | null {
  useI18n();
  const label = useContentState((s) => s.label);
  const instanceIds = useContentState((s) => s.instanceIds);
  const jobs = useContentQueue((s) => s.jobs);
  return (instanceId) => waitReason(jobOn(instanceId, { label, instanceIds }, jobs));
}
