import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { launchAccountFor } from "@/components/accounts/useAccounts";
import { instanceBlocker } from "@/components/play/phase";
import { t } from "@/i18n/core";
import { api } from "@/lib/api";
import { isCancelled } from "@/lib/errors";
import { presetArgs } from "@/lib/jvm";
import { applyLauncherOnPlay } from "@/lib/launcherWindow";
import { instanceUrl } from "@/lib/routes";
import { LONG_TOAST_MS } from "@/lib/toast";
import type { Instance, InstanceStatus, LaunchOptions, QuickPlay } from "@/lib/types";
import { askPlayerName, openAddOffline, startMsLogin } from "@/store/accountUi";
import { isOnStage } from "@/store/current";
import { useGame } from "@/store/game";
import { useOfflineAllowed } from "@/store/offline";
import { accountName, useSettings, type ActiveAccount } from "@/store/settings";
import { markStoppedByUser, unmarkStoppedByUser } from "@/store/stopAsk";
import { useTasks } from "@/store/tasks";
import { useWorldBackup } from "@/store/worldBackup";
import { instanceKeys } from "./queryKeys";
import { instanceStatusQuery } from "./useInstances";
import { defaultMemory } from "./useMemory";

/** Steht die Instanz groß auf dem Schirm, nennt ihre Statuszeile den Fehlschlag schon samt „Erneut versuchen“; ein Hinweis sagte dasselbe noch einmal. */
const shownOnStage = (qc: QueryClient, instance: Instance) => isOnStage(instance.id, qc.getQueryData<Instance[]>(instanceKeys.all));

/** Die Instanz, wie sie jetzt ist: Zwischen Fehlschlag und neuem Versuch kann man Konto oder Speicher geändert haben. */
const latest = (qc: QueryClient, instance: Instance) => qc.getQueryData<Instance[]>(instanceKeys.all)?.find(({ id }) => id === instance.id) ?? instance;

export function useInstall() {
  const qc = useQueryClient();
  const { setProgress, clearProgress } = useGame.getState();
  const install = useMutation({
    meta: { ownErrorToast: true },
    mutationFn: (instance: Instance) => {
      useTasks.getState().clearFailedRun(instance.id);
      setProgress({ instanceId: instance.id, step: instance.loader !== "vanilla" ? "loader" : "java", done: 0, total: 0 });
      return api.installInstance(instance.id);
    },
    // Beim Spielen folgt gleich der Start; eine Erfolgsmeldung gibt es nur für Reparieren und „Erneut versuchen“.
    onSuccess: (_, instance) => {
      useTasks.getState().push({
        label: t("hooks.install.doneTask", { name: instance.name }),
        sub: t("hooks.install.readySub"),
        state: "done",
        to: instanceUrl(instance.id),
      });
      if (!useGame.getState().launching[instance.id]) toast.success(t("hooks.install.readyToast", { name: instance.name }));
    },
    onError: (err, instance) => {
      if (isCancelled(err)) return void toast(t("hooks.install.cancelled", { name: instance.name }));
      const failed = t("hooks.install.failed", { name: instance.name });
      // Meldung und Aufgaben-Menü bieten denselben Neuversuch an; läuft er schon, startet kein zweiter.
      const again = () => {
        if (useGame.getState().installs[instance.id]) return;
        const blocker = instanceBlocker(instance.id);
        if (blocker) return void toast(blocker);
        install.mutate(latest(qc, instance));
      };
      useTasks.getState().push({
        label: instance.name, status: t("tasks.installFailed"), sub: err.message, state: "fail",
        to: instanceUrl(instance.id), failedRun: instance.id, retry: again,
      });
      if (shownOnStage(qc, instance)) return;
      toast.error(failed, {
        description: err.message,
        duration: LONG_TOAST_MS,
        action: { label: t("common.retry"), onClick: again },
      });
    },
    onSettled: (_, error, instance) => {
      // Sofort, nicht erst mit der neuen Abfrage: Der Knopf ginge sonst zwischen Installation und Start noch einmal auf 0 %.
      if (!error) qc.setQueryData<InstanceStatus>(instanceKeys.status(instance.id), (s) => ({ running: false, ...s, installed: true }));
      clearProgress(instance.id);
      // Bei Fabric ohne loaderVersion schreibt das Backend die gewählte Version in die Instanz.
      const refreshed = Promise.all([
        qc.invalidateQueries({ queryKey: instanceKeys.status(instance.id) }),
        qc.invalidateQueries({ queryKey: instanceKeys.all }),
      ]);
      // Gescheitert oder abgebrochen folgt nichts, das auf den neuen Stand wartet.
      return error ? undefined : refreshed;
    },
  });
  return install;
}

/** Bricht die laufende Installation ab; das Backend beendet `instance_install` dann mit dem Fehlercode „cancelled“. */
export function useCancelInstall() {
  return useMutation({ mutationFn: (instanceId: string) => api.installCancel(instanceId) });
}

/** Das Konto, mit dem die Instanz startet; ohne eines sagt der Fehler, was fehlt (Spielername oder Microsoft-Konto). */
async function requireUsableAccount(instance: Instance): Promise<ActiveAccount> {
  const account = await launchAccountFor(instance);
  if (account) return account;
  throw new Error(useOfflineAllowed.getState().allowed ? t("hooks.launch.needPlayerName") : t("hooks.launch.needMicrosoft"));
}

async function launchOptionsFor(account: ActiveAccount, quickPlay: QuickPlay | null, qc: QueryClient): Promise<LaunchOptions> {
  const { javaPath, minMemoryMb, jvmPreset, jvmArgs, launch, window, discordPresence } = useSettings.getState();
  const { enabled: backupWorlds, keep: backupKeep } = useWorldBackup.getState();
  return {
    username: accountName(account),
    accountId: account.kind === "microsoft" ? account.id : null,
    javaPath: javaPath || null,
    defaultMemoryMb: await defaultMemory(qc),
    backupWorlds,
    backupKeep,
    defaultMinMemoryMb: minMemoryMb,
    defaultJvmArgs: presetArgs(jvmPreset, jvmArgs),
    defaultWindow: window.type === "default" ? null : window,
    defaultLaunch: launch,
    discordPresence,
    quickPlay,
  };
}

/** Ein Start; `retry` beginnt ihn von vorn, für die Fehlerzeile im Aufgaben-Menü. */
type LaunchRun = { instance: Instance; quickPlay: QuickPlay | null; retry: () => void };

function useLaunch() {
  const qc = useQueryClient();
  return useMutation({
    meta: { ownErrorToast: true },
    mutationFn: async ({ instance, quickPlay }: LaunchRun) => {
      useTasks.getState().clearFailedRun(instance.id);
      const account = await requireUsableAccount(instance);
      useGame.getState().beginRun(instance.id);
      return api.launchInstance(instance.id, await launchOptionsFor(account, quickPlay, qc));
    },
    onSuccess: (_, { instance }) => {
      useGame.getState().setStarted(instance.id, Date.now());
      applyLauncherOnPlay();
      // Ohne vorherigen Status (Abfrage fehlgeschlagen) gilt die Instanz jetzt als installiert und laufend.
      qc.setQueryData<InstanceStatus>(instanceKeys.status(instance.id), (s) => ({ installed: true, ...s, running: true }));
      // Endet das Spiel sofort, kann instance-exit vor dieser Antwort kommen: echten Status nachladen.
      void qc.invalidateQueries({ queryKey: instanceKeys.status(instance.id) });
      return qc.invalidateQueries({ queryKey: instanceKeys.all });
    },
    // Name erst während der Installation entfernt: selten, deshalb nur Meldung mit direktem Weg zum Dialog.
    onError: async (err, { instance, retry }) => {
      useTasks.getState().push({
        label: instance.name, status: t("tasks.launchFailed"), sub: err.message, state: "fail",
        to: instanceUrl(instance.id), failedRun: instance.id, retry,
      });
      if (await launchAccountFor(instance)) return void (shownOnStage(qc, instance) || toast.error(err.message));
      const action = useOfflineAllowed.getState().allowed
        ? { label: t("hooks.launch.setPlayerName"), onClick: openAddOffline }
        : { label: t("components.account.msLogin"), onClick: () => void startMsLogin() };
      toast.error(err.message, { duration: LONG_TOAST_MS, action });
    },
  });
}

/**
 * „Spielen“: prüft den Spielernamen, installiert bei Bedarf und startet danach, mit `quickPlay` direkt in eine Welt oder auf einen Server.
 * Ohne Namen öffnet sich der Dialog „Spielername hinzufügen“; nach dem Speichern geht es hier weiter.
 * Fehler melden `useInstall`/`useLaunch` selbst; der Knopf fällt dann in den Ausgangszustand zurück.
 */
export function usePlay() {
  const qc = useQueryClient();
  const install = useInstall();
  const launch = useLaunch();
  const play = async (instance: Instance, onLaunched?: () => void, quickPlay: QuickPlay | null = null): Promise<void> => {
    const game = useGame.getState();
    if (game.launching[instance.id] || game.installs[instance.id]) return;
    // Knöpfe sind dann gesperrt; Links von außen, Palette und „Erneut versuchen“ kommen trotzdem bis hierher.
    const blocker = instanceBlocker(instance.id);
    if (blocker) return void toast(blocker);
    game.setLaunching(instance.id, true);
    try {
      if (!(await launchAccountFor(instance))) {
        return askPlayerName({ label: instance.name, run: () => void play(instance, onLaunched, quickPlay) });
      }
      // Ein noch nicht geladener Status wird abgewartet; schlägt die Abfrage fehl, wird wie bei „nicht installiert“ zuerst installiert.
      const status = await qc.ensureQueryData(instanceStatusQuery(instance.id)).catch(() => undefined);
      // Die Palette startet auch, bevor der Status da ist: Läuft das Spiel schon, bleibt es bei dem einen.
      if (status?.running) return;
      if (!status?.installed) await install.mutateAsync(instance);
      // Der Neuversuch aus dem Aufgaben-Menü kommt ohne `onLaunched`: Die Seite von damals ist vielleicht längst verlassen.
      await launch.mutateAsync({ instance, quickPlay, retry: () => void play(latest(qc, instance), undefined, quickPlay) });
      onLaunched?.();
    } catch {
      // Toast kommt aus useInstall/useLaunch.
    } finally {
      game.setLaunching(instance.id, false);
    }
  };
  return play;
}

export function useKill() {
  return useMutation({
    mutationFn: (instance: Instance) => {
      markStoppedByUser(instance.id);
      return api.killInstance(instance.id);
    },
    onError: (_, instance) => unmarkStoppedByUser(instance.id),
  });
}
