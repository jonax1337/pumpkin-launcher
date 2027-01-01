import { useInstanceJob, usePhase } from "@/components/play/phase";
import { useContentState } from "@/store/contentState";
import { useI18n } from "@/i18n";

/**
 * Warum die Instanz gerade nicht gestartet oder geändert wird (null = frei): ihr Spiel startet oder läuft, oder ein
 * Vorgang arbeitet an ihr. Das Backend sperrt je Instanz, Vorgänge an anderen Instanzen stören also nicht.
 */
export function useInstanceBusyReason(instanceId: string): string | null {
  const { t } = useI18n();
  const phase = usePhase(instanceId);
  const job = useInstanceJob(instanceId);
  if (phase === "running") return t("detail.busy.gameRunning");
  if (phase === "preparing") return t("detail.busy.gameInstalling");
  if (phase === "starting") return t("detail.busy.gameStarting");
  return job;
}

/**
 * Wie `useInstanceBusyReason`, und gesperrt, solange irgendein Inhalts-Vorgang läuft: für Aktionen, die selbst einen
 * starten, denn die Oberfläche führt nur einen zur Zeit aus (auch an einer anderen Instanz).
 */
export function useBusyReason(instanceId: string): string | null {
  const { t } = useI18n();
  const instanceReason = useInstanceBusyReason(instanceId);
  const jobRunning = useContentState((s) => s.active != null);
  return instanceReason ?? (jobRunning ? t("detail.busy.jobRunning") : null);
}
