import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { create } from "zustand";
import { useI18n } from "@/i18n";
import { ConfirmDialog, type MenuEntry } from "@/ui";
import { useInstanceBlockers, usePhase } from "@/components/play/phase";
import { DeleteInstanceText } from "@/components/DeleteInstanceText";
import { ExportDialog } from "@/components/ExportDialog";
import { NameDialog } from "@/components/NameDialog";
import { startBackgroundTask } from "@/hooks/startBackgroundTask";
import { confirmTargetProps } from "@/hooks/useConfirmTarget";
import { backupsQuery, worldsQuery } from "@/hooks/useWorlds";
import { useDeleteInstance, useGroups, useRenameInstance, useSetGroup } from "@/hooks/useInstances";
import { usePlay } from "@/hooks/usePlay";
import { askStop } from "@/store/stopAsk";
import { useSaveTemplate } from "@/hooks/useTemplates";
import { useCreateShortcut } from "@/hooks/useCreateShortcut";
import { useInstanceBusyReason } from "@/pages/detail/guards";
import { api } from "@/lib/api";
import type { ExportRequest } from "@/lib/backend";
import { revealLocalPath } from "@/lib/links";
import { queryClient } from "@/lib/queryClient";
import { instanceUrl } from "@/lib/routes";
import { toastError } from "@/lib/toast";
import type { Instance } from "@/lib/types";

/** Maximale Länge des Instanznamens. */
export const NAME_MAX_LENGTH = 64;

/** Welche Instanz gerade einen der Dialoge offen hat (einmal im Layout gerendert). */
type InstanceActions = {
  template: Instance | null;
  exporting: Instance | null;
  remove: Instance | null;
  newGroup: Instance | null;
  renaming: Instance | null;
};
const NO_DIALOG: InstanceActions = { template: null, exporting: null, remove: null, newGroup: null, renaming: null };
const useInstanceActions = create<InstanceActions>(() => NO_DIALOG);

const askRename = (instance: Instance) => useInstanceActions.setState({ renaming: instance });
const askSaveTemplate = (instance: Instance) => useInstanceActions.setState({ template: instance });
const askExport = (instance: Instance) => useInstanceActions.setState({ exporting: instance });
const askNewGroup = (instance: Instance) => useInstanceActions.setState({ newGroup: instance });

/** Länger wartet die Rückfrage nicht auf das, was sie nennt. */
const DELETE_ASK_WAIT_MS = 200;

/** Welche Welten und Sicherungen mit verloren gehen; schon gelesen, wenn jemand auf „Löschen“ zeigt. */
const readLosses = ({ id }: Instance) => Promise.allSettled([queryClient.ensureQueryData(worldsQuery(id)), queryClient.ensureQueryData(backupsQuery(id))]);

/** Wartet kurz auf das, was verloren geht: So wächst die Rückfrage nicht vor den Augen. */
export async function askDelete(instance: Instance) {
  await Promise.race([readLosses(instance), new Promise((done) => setTimeout(done, DELETE_ASK_WAIT_MS))]);
  useInstanceActions.setState({ remove: instance });
}

/** Spielordner der Instanz im Dateimanager öffnen; Fehler als Toast. */
function openInstanceFolder(instance: Instance) {
  api.instanceDir(instance.id).then(api.openPath).catch(toastError);
}

/** Instanz duplizieren: Fortschritt und „Abbrechen“ im Aufgaben-Menü, danach ein Toast mit Sprung zur Kopie. */
function useDuplicate() {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (instance: Instance) =>
    startBackgroundTask({
      key: `duplicate:${instance.id}`,
      instanceId: instance.id,
      label: t("components.instance.duplicateTask", { name: instance.name }),
      doneLabel: t("components.instance.duplicateTaskDone", { name: instance.name }),
      cancellable: true,
      task: (op) => api.duplicateInstance(instance.id, op),
      onDone: (copy) =>
        toast.success(t("components.instance.createdQuoted", { name: copy.name }), {
          action: { label: t("common.open"), onClick: () => navigate(instanceUrl(copy.id)) },
        }),
    });
}

/** Export als `.mrpack` wie Duplizieren im Aufgaben-Menü; der Erfolgs-Toast führt zur Datei im Dateimanager. */
function useExport() {
  const { t } = useI18n();
  return (instance: Instance, request: ExportRequest, path: string) =>
    startBackgroundTask({
      key: `export:${instance.id}`,
      instanceId: instance.id,
      label: t("components.instance.exportTask", { name: instance.name }),
      doneLabel: t("components.instance.exportTaskDone", { name: instance.name }),
      cancellable: true,
      // Ein Content-Lauf liefert eine Instanz (für „Öffnen“ im Verlauf); beim Export ist es die exportierte, frisch gelesen:
      // die Kopie vom Öffnen des Dialogs könnte veraltet sein und landete im Cache.
      task: (op) => api.exportInstance(instance.id, request, path, op).then(() => api.getInstance(instance.id)),
      onDone: () =>
        toast.success(t("components.instance.exportedQuoted", { name: instance.name }), {
          description: path,
          action: { label: t("components.instance.revealInFolder"), onClick: () => revealLocalPath(path) },
        }),
    });
}

/**
 * Gruppe einer Instanz wählen: vorhandene Gruppen, „Neue Gruppe…“, „Aus Gruppe entfernen“.
 * Instanz-Menü (als Untermenü) und Einstellungen teilen sich die Einträge.
 */
export function useGroupMenu(instance: Instance | undefined): MenuEntry[] {
  const { t } = useI18n();
  const groups = useGroups();
  const setGroup = useSetGroup(instance?.id ?? "");
  if (!instance) return [];
  const assign = (group: string | null) => setGroup.mutate(group);
  return [
    ...groups.map((group) => ({ id: `group:${group}`, text: group, checked: group === instance.group, onSelect: () => assign(group) })),
    ...(groups.length ? ["-" as const] : []),
    { id: "group-new", text: t("components.instance.newGroupMenu"), icon: "plus", onSelect: () => askNewGroup(instance) },
    ...(instance.group
      ? [{ id: "group-none", text: t("components.instance.removeFromGroup"), icon: "close" as const, onSelect: () => assign(null) }]
      : []),
  ];
}

/**
 * Einträge für das Menü einer Instanz: Knopf „…“ und Rechtsklick teilen sie sich. Ohne Instanz leer.
 * `besideButtons`: Es klappt neben den Knöpfen „Spielen“ und „Verwalten“ auf und wiederholt sie nicht.
 * `opened`: Man ist schon in der Instanz, „Verwalten“ entfällt.
 */
export function useInstanceMenu(instance: Instance | undefined, { besideButtons = false, opened = false }: { besideButtons?: boolean; opened?: boolean } = {}): MenuEntry[] {
  const { t } = useI18n();
  const phase = usePhase(instance?.id ?? "");
  const blocker = useInstanceBlockers()(instance?.id ?? "");
  const play = usePlay();
  const duplicate = useDuplicate();
  const createShortcut = useCreateShortcut();
  const navigate = useNavigate();
  const groupItems = useGroupMenu(instance);
  const lockReason = useInstanceBusyReason(instance?.id ?? "") ?? blocker;
  const running = phase === "running";
  const locked = lockReason !== null;
  if (!instance) return [];
  const rare: MenuEntry[] = [
    { id: "log", text: t("components.log.ariaLabel"), icon: "log", onSelect: () => navigate(instanceUrl(instance.id, "console")) },
    { id: "instance-settings", text: t("common.settings"), icon: "settings", onSelect: () => navigate(instanceUrl(instance.id, "settings")) },
    "-",
    { id: "dup", text: t("components.instance.duplicate"), icon: "copy", disabled: locked, onSelect: () => duplicate(instance) },
    { id: "exp", text: t("components.instance.exportEllipsis"), icon: "upload", disabled: locked, onSelect: () => askExport(instance) },
    { id: "tpl", text: t("components.instance.saveAsTemplate"), icon: "package", onSelect: () => askSaveTemplate(instance) },
    ...(api.capabilities.shortcuts
      ? [{ id: "shortcut", text: t("deepLinks.shortcut.menu"), icon: "link" as const, onSelect: () => createShortcut.mutate(instance) }]
      : []),
  ];
  const buttons: MenuEntry[] = [
    running
      ? { id: "stop", text: t("components.game.quitEllipsis"), icon: "stop", onSelect: () => askStop(instance) }
      : { id: "play", text: t("common.play"), icon: "play", disabled: locked || phase === "loading", onSelect: () => void play(instance) },
    ...(opened ? [] : [{ id: "open", text: t("home.manage"), icon: "layers" as const, onSelect: () => navigate(instanceUrl(instance.id)) }]),
    "-",
  ];
  return [
    ...(besideButtons ? [] : buttons),
    // Warum gleich so vieles grau ist
    ...(lockReason ? [{ label: lockReason }] : []),
    { id: "rename", text: t("common.rename"), icon: "edit", disabled: locked, onSelect: () => askRename(instance) },
    { id: "group", text: t("components.instance.group"), icon: "library", disabled: locked, items: groupItems },
    { id: "dir", text: t("components.instance.openFolder"), icon: "folder", onSelect: () => openInstanceFolder(instance) },
    // Mit „Spielen“ und „Verwalten“ passt die ganze Liste nicht ins kleinste Fenster, und „Löschen“ fiele heraus.
    ...(besideButtons ? rare : [{ id: "more", text: t("library.moreActions"), icon: "more" as const, items: rare }]),
    "-",
    { id: "del", text: t("common.delete"), icon: "trash", bad: true, disabled: locked, onPoint: () => void readLosses(instance), onSelect: () => void askDelete(instance) },
  ];
}

function RenameDialog({ instance, onClose }: { instance: Instance; onClose: () => void }) {
  const { t } = useI18n();
  const rename = useRenameInstance(instance.id);
  function renamed() {
    toast.success(t("detail.settings.nameSaved"));
    onClose();
  }
  const submit = (name: string) => (name === instance.name ? onClose() : rename.mutate(name, { onSuccess: renamed }));
  return (
    <NameDialog
      title={t("components.instance.renameTitle")}
      label={t("components.instance.nameField")}
      initial={instance.name}
      maxLength={NAME_MAX_LENGTH}
      pending={rename.isPending}
      onSubmit={submit}
      onClose={onClose}
    />
  );
}

function SaveTemplateDialog({ instance, onClose }: { instance: Instance; onClose: () => void }) {
  const { t } = useI18n();
  const save = useSaveTemplate();
  return (
    <NameDialog
      title={t("components.instance.saveAsTemplate")}
      label={t("components.instance.templateName")}
      help={t("components.instance.templateHelp", { count: instance.mods.length })}
      initial={instance.name}
      maxLength={100}
      pending={save.isPending}
      allowBlank
      onSubmit={(name) => save.mutate({ instance, name: name || instance.name }, { onSuccess: onClose })}
      onClose={onClose}
    />
  );
}

function NewGroupDialog({ instance, onClose }: { instance: Instance; onClose: () => void }) {
  const { t } = useI18n();
  const setGroup = useSetGroup(instance.id);
  return (
    <NameDialog
      title={t("components.instance.newGroupTitle")}
      label={t("components.instance.groupName")}
      help={t("components.instance.groupHelp", { name: instance.name })}
      initial=""
      maxLength={40}
      pending={setGroup.isPending}
      onSubmit={(group) => setGroup.mutate(group, { onSuccess: onClose })}
      onClose={onClose}
    />
  );
}

/** Dialoge der Instanz-Aktionen; einmal im Layout. */
export function InstanceDialogs() {
  const { t } = useI18n();
  const { template, exporting, remove, newGroup, renaming } = useInstanceActions();
  const del = useDeleteInstance();
  const exportPack = useExport();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const close = () => useInstanceActions.setState(NO_DIALOG);
  return (
    <>
      {template && <SaveTemplateDialog key={template.id} instance={template} onClose={close} />}
      {exporting && (
        <ExportDialog
          key={exporting.id}
          instance={exporting}
          onExport={(request, path) => exportPack(exporting, request, path)}
          onClose={close}
        />
      )}
      {newGroup && <NewGroupDialog key={newGroup.id} instance={newGroup} onClose={close} />}
      {renaming && <RenameDialog key={renaming.id} instance={renaming} onClose={close} />}
      <ConfirmDialog
        cancelLabel={t("library.delete.keep")}
        {...confirmTargetProps(remove, close, {
          title: (instance) => t("components.instance.deleteQuotedTitle", { name: instance.name }),
          text: (instance) => <DeleteInstanceText instances={[instance]} />,
          pending: del.isPending,
          onConfirm: (instance, closeDialog) =>
            del.mutate(instance.id, {
              onSuccess: () => {
                toast.success(t("library.delete.done", { what: instance.name }));
                if (pathname.startsWith(instanceUrl(instance.id))) navigate("/instances");
                closeDialog();
              },
            }),
        })}
      />
    </>
  );
}
