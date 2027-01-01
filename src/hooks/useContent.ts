import { useEffect } from "react";
import { MutationObserver, notifyManager, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { withInstance } from "@/components/catalog/catalogModel";
import { t } from "@/i18n";
import { api } from "@/lib/api";
import { cancelledError, errorMessage, isCancelled } from "@/lib/errors";
import type { ContentProject, ModUpdate } from "@/lib/content-types";
import { queryClient } from "@/lib/queryClient";
import { instanceUrl } from "@/lib/routes";
import { toastError } from "@/lib/toast";
import { HOUR } from "@/lib/time";
import type { Instance } from "@/lib/types";
import { useContentQueue } from "@/store/contentQueue";
import { useContentState } from "@/store/contentState";
import { useTasks, type DoneTask } from "@/store/tasks";
import { enqueueContent } from "./contentQueue";
import { useOnline } from "./useOnline";
import { catalogKeys, instanceKeys } from "./queryKeys";
import { CATALOG_STALE_MS } from "./staleTimes";

export type ContentRun<R = Instance> = ((operationId: string) => Promise<R>) & {
  target?: string; label?: string; doneLabel?: string; cancellable?: boolean; instanceIds?: string[];
};

/**
 * Hängt an einen Lauf, was er betrifft (für den Fortschritt in der passenden Zeile)
 * und wie er im Aufgaben-Menü heißt („Sodium installieren“, danach „Sodium installiert“).
 * `cancellable`: Backend-Befehl `pack_install_cancel` bricht ihn ab, das Aufgaben-Menü zeigt dann „Abbrechen“.
 * `instanceIds`: die Instanzen, an denen er arbeitet; nur sie sind währenddessen für Start und Änderungen gesperrt.
 * Ohne Angabe legt der Lauf eine neue Instanz an.
 */
export const withTarget = <R = Instance>(
  target: string,
  run: (operationId: string) => Promise<R>,
  label?: string,
  options?: { cancellable?: boolean; doneLabel?: string; instanceIds?: string[] },
): ContentRun<R> =>
  Object.assign(run, { target, label, doneLabel: options?.doneLabel, cancellable: options?.cancellable, instanceIds: options?.instanceIds });

/**
 * Bricht den laufenden Vorgang ab; das Ergebnis meldet der zentrale Fehler-Toast neutral. Der Wunsch bleibt im Store stehen:
 * Zwischen zwei Aufrufen ans Backend (Mods eines Startpakets, mehrere Exporte) hört dort niemand zu.
 */
export function cancelContent() {
  const op = useContentState.getState().active;
  if (!op) return;
  useContentState.setState({ cancelling: true, cancellable: false });
  void api.packInstallCancel(op).catch(toastError);
}

/** Zwischen zwei Schritten eines Laufs: wirft wie das Backend, wenn inzwischen jemand abbrechen will. */
export function stopIfCancelled() {
  if (useContentState.getState().cancelling) throw cancelledError();
}

/**
 * Führt einen Lauf als sichtbaren Vorgang aus (Fortschritt im Store, Eintrag im Verlauf) und gibt sein Ergebnis zurück;
 * null, wenn schon einer läuft. `finish` macht aus dem Ergebnis den Verlaufseintrag.
 */
export async function trackContent<R>(
  qc: QueryClient,
  run: ContentRun<R>,
  finish: (result: R, label: string) => Pick<DoneTask, "label" | "sub" | "to">,
): Promise<R | null> {
  // A second submit while one runs is ignored: the running operation is already shown.
  if (useContentState.getState().active) return null;
  const operationId = crypto.randomUUID();
  const label = run.label ?? t("ui.tasks.loadingContents");
  useContentState.setState({
    active: operationId, target: run.target ?? null, label, cancellable: !!run.cancellable, progress: null, instanceIds: run.instanceIds ?? [],
    cancelling: false,
  });
  let unlisten: (() => void) | undefined;
  try {
    unlisten = await api.onContentProgress((progress) => {
      if (progress.operationId === operationId && useContentState.getState().active === operationId) useContentState.setState({ progress });
    });
    const result = await run(operationId);
    useTasks.getState().push({ ...finish(result, run.doneLabel ?? label), state: "done" });
    // Erst freigeben, wenn die Abfragen den neuen Stand gemeldet haben: Sonst stünde kurz wieder „Hinzufügen“ da.
    await new Promise<void>((resolve) => notifyManager.schedule(resolve));
    return result;
  } catch (error) {
    // Wer selbst abbricht, hat keinen Fehler: keine Zeile im Aufgaben-Menü.
    if (!isCancelled(error)) {
      const instanceId = run.instanceIds?.[0];
      // Der Neuversuch reiht sich ein, damit er einen inzwischen laufenden Vorgang nicht verfehlt.
      // Als Mutation, damit Fehler wie beim ersten Versuch zentral gemeldet werden.
      const attempt = new MutationObserver(qc, { mutationFn: () => trackContent(qc, run, finish), retry: false });
      const retry = () => enqueueContent({ target: run.target ?? "", label, instanceIds: run.instanceIds, start: () => attempt.mutate().catch(() => undefined) });
      useTasks.getState().push({ label, sub: errorMessage(error), state: "fail", to: instanceId && instanceUrl(instanceId), retry });
    }
    throw error;
  } finally {
    unlisten?.();
    useContentState.setState({ active: null, target: null, label: null, cancellable: false, instanceIds: [], cancelling: false });
    void qc.invalidateQueries({ queryKey: instanceKeys.all });
    void qc.invalidateQueries({ queryKey: instanceKeys.statuses });
    void qc.invalidateQueries({ queryKey: catalogKeys.allUpdates });
  }
}

/** Zeigt die geänderte Instanz überall sofort, nicht erst nach dem Neuladen: Auch aus der Liste liest sich, was schon drin ist. */
export function showChanged(qc: QueryClient, instance: Instance) {
  qc.setQueryData(instanceKeys.detail(instance.id), instance);
  qc.setQueryData<Instance[]>(instanceKeys.all, (list) => list && withInstance(list, instance));
}

const installMutation = (qc: QueryClient) => ({
  mutationFn: (install: ContentRun) =>
    trackContent(qc, install, (instance, label) => {
      showChanged(qc, instance);
      return { label, sub: instance.name, to: instanceUrl(instance.id) };
    }),
  retry: false,
});

export function useContentInstall() {
  return useMutation(installMutation(useQueryClient()));
}

/**
 * Startet einen Lauf ohne Komponente: `onDone` läuft auch, wenn die Seite inzwischen verlassen wurde. Läuft schon ein Vorgang,
 * reiht er sich dahinter ein. Fehler meldet der zentrale Handler des Clients; fertig ist er, wenn der Vorgang zu Ende oder eingereiht ist.
 */
export async function startContentInstall(run: ContentRun, onDone?: (result: Instance) => void) {
  const start = () =>
    new MutationObserver(queryClient, installMutation(queryClient))
      .mutate(run)
      .then((result) => result && onDone?.(result), () => undefined);
  if (!useContentState.getState().active) return start();
  enqueueContent({ target: run.target ?? "", label: run.label ?? t("ui.tasks.loadingContents"), instanceIds: run.instanceIds, start });
}

/** Läuft oder wartet ein Vorgang, der `target` betrifft? */
export function useContentPending(target: string): boolean {
  const running = useContentState((state) => state.target === target);
  const waiting = useContentQueue((state) => state.jobs.some((job) => job.target === target));
  return running || waiting;
}

/** Titel und Icons eines Projekts ändern sich praktisch nie. */
const PROJECT_INFO_STALE_MS = HOUR;

/** Icons und Titel der installierten Modrinth-Inhalte, ein Aufruf pro Liste. Fehler: Liste zeigt Kacheln und Dateinamen. */
export function useProjects(projectIds: string[]) {
  const ids = [...new Set(projectIds)].sort();
  return useQuery({
    queryKey: catalogKeys.projects(ids),
    queryFn: async () => new Map((await api.modrinthProjects(ids)).map((p): [string, ContentProject] => [p.id, p])),
    enabled: ids.length > 0,
    staleTime: PROJECT_INFO_STALE_MS,
    placeholderData: (prev) => prev,
    retry: false,
  });
}

/** Update-Check einer Instanz: gemeinsamer Schlüssel und Cache (10 min) für Detail und Bibliothek. */
const updatesQuery = (instanceId: string) => ({
  queryKey: catalogKeys.updates(instanceId),
  queryFn: () => api.modrinthCheckUpdates(instanceId),
  staleTime: CATALOG_STALE_MS,
  retry: false,
});

/** Update-Check einer Instanz; still, wenn Modrinth nicht erreichbar ist. */
export function useModUpdates(instanceId: string, enabled: boolean) {
  return useQuery({ ...updatesQuery(instanceId), enabled });
}

/**
 * Update-Hinweise je Mod-ID, deren Stand noch stimmt: direkt nach dem Aktualisieren läuft der Check erst neu.
 * `enabled` false liest nur, was im Cache liegt (Bibliothek, gefüllt von `useBackgroundUpdates`).
 */
export function useCurrentUpdates(instance: Instance, enabled: boolean): Map<string, ModUpdate> {
  const { data } = useModUpdates(instance.id, enabled);
  const current = (data ?? []).filter((u) => instance.mods.some((m) => m.id === u.modId && m.version === u.currentVersion && !m.pinned));
  return new Map(current.map((u) => [u.modId, u]));
}

/**
 * Sparsamer Update-Check im Hintergrund für mehrere Instanzen (Bibliothek, Start): nur online, höchstens zwei gleichzeitig,
 * frische Einträge (< 10 min) werden nicht neu abgefragt. Ergebnisse landen im selben Cache wie `useModUpdates`.
 */
export function useBackgroundUpdates(instanceIds: string[]) {
  const qc = useQueryClient();
  const online = useOnline();
  const key = instanceIds.join("|");
  useEffect(() => {
    if (!key || !online) return;
    const queue = key.split("|");
    let stopped = false;
    const worker = async () => {
      for (let id = queue.shift(); id && !stopped; id = queue.shift()) await qc.prefetchQuery(updatesQuery(id));
    };
    void Promise.all([worker(), worker()]);
    return () => void (stopped = true);
  }, [qc, key, online]);
}
