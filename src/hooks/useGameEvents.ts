import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useNavigate, type NavigateFunction } from "react-router";
import { toast } from "sonner";
import { t } from "@/i18n/core";
import { api } from "@/lib/api";
import { formatClock } from "@/lib/format";
import { restoreLauncherAfterPlay } from "@/lib/launcherWindow";
import { instanceUrl } from "@/lib/routes";
import { LONG_TOAST_MS } from "@/lib/toast";
import type { ExitPayload, Instance, InstanceStatus } from "@/lib/types";
import { isOnStage } from "@/store/current";
import { useGame } from "@/store/game";
import { consumeStoppedByUser } from "@/store/stopAsk";
import { renewCrashDiagnosis } from "./useCrashDiagnosis";
import { instanceKeys, instanceRelatedKeys, logKeys, screenshotKeys, worldKeys } from "./queryKeys";

/**
 * Nach dem Ende des Spiels: Das Backend hat die Spielzeit der Sitzung angerechnet und ihr Protokoll gesichert,
 * das Spiel Welten, Serverliste und Screenshots geändert.
 */
function refreshAfterExit(qc: QueryClient, instanceId: string) {
  qc.setQueryData<InstanceStatus>(instanceKeys.status(instanceId), (s) => s && { ...s, running: false });
  void qc.invalidateQueries({ queryKey: instanceKeys.all });
  void qc.invalidateQueries({ queryKey: worldKeys.all(instanceId) });
  void qc.invalidateQueries({ queryKey: screenshotKeys.list(instanceId) });
  void qc.invalidateQueries({ queryKey: logKeys.sessions(instanceId) });
}

const crashNoticeId = (instanceId: string) => `crash-${instanceId}`;

/** Wer die Instanz öffnet, sieht den Absturz dort und braucht den Hinweis nicht mehr. */
export const dismissCrashNotice = (instanceId: string) => void toast.dismiss(crashNoticeId(instanceId));

/** Bleibt stehen, bis der Nutzer reagiert: ein Absturz ist keine vorübergehende Meldung. Ursache und Abhilfe nennt die Seite der Instanz. */
function notifyCrash(instanceId: string, name: string, openInstance: () => void) {
  toast.error(t("hooks.game.crashed", { name }), {
    id: crashNoticeId(instanceId),
    duration: Infinity,
    action: { label: t("home.showCause"), onClick: openInstance },
  });
}

/**
 * Sagt dem Nutzer, wie das Spiel endete: ruhig, wenn er es selbst beendet hat, sonst als Fehler bei Absturz oder Exit-Code ungleich 0.
 * Einen Absturz, den der Schirm schon zeigt, meldet kein zweiter Hinweis.
 * Ein Absturz erscheint erst mit seiner Ursache: Name, Knopf und Modell wechseln so in einem Bild.
 */
async function handleExit(exit: ExitPayload, qc: QueryClient, navigate: NavigateFunction) {
  const { instanceId, code, crashed } = exit;
  const stopped = consumeStoppedByUser(instanceId);
  if (crashed && !stopped) {
    await renewCrashDiagnosis(qc, instanceId);
    useGame.getState().setCrash(exit);
  }
  const since = useGame.getState().started[instanceId];
  useGame.getState().setStarted(instanceId, null);
  restoreLauncherAfterPlay();
  refreshAfterExit(qc, instanceId);
  const instances = qc.getQueryData<Instance[]>(instanceKeys.all);
  const name = instances?.find((i) => i.id === instanceId)?.name ?? "Minecraft";
  const showLog = { label: t("components.log.ariaLabel"), onClick: () => navigate(instanceUrl(instanceId, "console")) };
  if (stopped) {
    const message = since ? t("hooks.game.exitedPlayed", { duration: formatClock(Date.now() - since) }) : t("hooks.game.exited");
    const inLog = location.pathname + location.search === instanceUrl(instanceId, "console");
    toast(message, inLog ? undefined : { action: showLog });
  } else if (crashed) {
    if (!isOnStage(instanceId, instances)) notifyCrash(instanceId, name, () => navigate(instanceUrl(instanceId)));
  } else if (code != null && code !== 0) {
    toast.error(t("hooks.game.exitedWithCode", { name, code }), { duration: LONG_TOAST_MS, action: showLog });
  }
}

/** Verbindet die Backend-Events mit dem Spiel-Store. Einmal im Layout einhängen. */
export function useGameEvents() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  useEffect(() => {
    const { setProgress, appendLog } = useGame.getState();
    const subs = [
      // Events laufen dem invoke-Ergebnis nach; ohne Guard setzen späte Events eine abgeschlossene Installation wieder auf "läuft".
      api.onInstallProgress((p) => useGame.getState().installs[p.instanceId] && setProgress(p)),
      api.onLog(appendLog),
      api.onExit((exit) => void handleExit(exit, qc, navigate)),
      // Das Backend hat Instanzen umgebaut (z. B. Migration): Listen und Details neu laden.
      api.onInstancesChanged(() => instanceRelatedKeys.forEach((queryKey) => void qc.invalidateQueries({ queryKey }))),
    ];
    return () => subs.forEach((p) => p.then((unlisten) => unlisten()));
  }, [qc, navigate]);
}
