import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { startBackgroundTask } from "@/hooks/startBackgroundTask";
import { startContentInstall, withTarget } from "@/hooks/useContent";
import { instanceKeys } from "@/hooks/queryKeys";
import { useUpdateMods } from "@/hooks/useInstances";
import { useFileDrop } from "@/hooks/useFileDrop";
import { api } from "@/lib/api";
import { fileName } from "@/lib/format";
import { isMrpack } from "@/lib/mods";
import { newInstanceUrl } from "@/lib/routes";
import { toastError } from "@/lib/toast";
import { t, useI18n } from "@/i18n";
import { toastUndo } from "@/ui";
import type { Instance, FileCheck, LocalFile, Mod } from "@/lib/types";
import { rejectedFileToast } from "./dropFiles";
import type { Ask, DropzoneState } from "./LocalFilesDropzone";

const CONTENT_FILE = /\.(jar|zip)$/i;

/** „Sodium hinzugefügt, von Modrinth erkannt“ bzw. „3 Dateien hinzugefügt, 2 davon von Modrinth erkannt“. */
function addedText(added: Mod[]) {
  const known = added.filter((m) => m.source.type === "modrinth").length;
  if (added.length === 1) {
    const { name } = added[0];
    return known ? t("detail.files.addedOneKnown", { name }) : t("components.content.added", { name });
  }
  return known ? t("detail.files.addedManyKnown", { n: added.length, k: known }) : t("detail.files.addedMany", { n: added.length });
}

/** Ein Modpack gehört nicht in die Inhalte; der Toast bietet den Import als eigene Instanz an. */
function announceModpack(paths: string[], open: (url: string) => void) {
  const pack = paths.find(isMrpack);
  if (!pack) return;
  toast(t("detail.files.modpackToast"), {
    action: { label: t("components.newInstance.importLabel"), onClick: () => open(newInstanceUrl({ type: "file", path: pack })) },
  });
}

/** Die Jars und Zips unter `paths`; für alles andere (außer Modpacks) meldet ein Toast, was passt. */
function contentFiles(paths: string[]) {
  const other = paths.find((p) => !isMrpack(p) && !CONTENT_FILE.test(p));
  if (other) rejectedFileToast(other, t("detail.files.allowedContent"));
  return paths.filter((p) => CONTENT_FILE.test(p));
}

/** Meldet Fehler und Doppelte der Prüfung per Toast; übrig bleiben Dateien mit klarer Art (`sure`) und Zips zum Nachfragen (`unsure`). */
function classify(checks: FileCheck[]): Ask {
  for (const c of checks) {
    if (c.error) toast.error(c.error);
    else if (c.duplicateOf) toast.error(t("detail.files.duplicate", { file: fileName(c.path), name: c.duplicateOf }));
  }
  const fresh = checks.filter((c) => !c.error && !c.duplicateOf);
  return {
    sure: fresh.flatMap(({ path, kind }) => (kind ? [{ path, kind }] : [])),
    unsure: fresh.filter((c) => !c.kind).map((c) => c.path),
  };
}

/**
 * Eigene Dateien in den Inhalten einer Instanz: aufs Fenster ziehen, „Datei hinzufügen“ (`pick`, nur in der App) und
 * „Mit Modrinth abgleichen“. `dropzone` gehört an `LocalFilesDropzone`.
 */
export function useLocalFiles(instance: Instance) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const save = useUpdateMods(instance.id);
  const [ask, setAsk] = useState<Ask | null>(null);
  // Während der Rückfrage würde ein weiterer Ablage-Vorgang die offenen Dateien ersetzen.
  const dragging = useFileDrop(!ask, (paths) => void take(paths).catch(toastError));

  async function take(paths: string[]) {
    announceModpack(paths, navigate);
    const files = contentFiles(paths);
    if (!files.length) return;
    const sorted = classify(await api.checkLocalFiles(instance.id, files));
    if (sorted.unsure.length) setAsk(sorted);
    else add(sorted.sure);
  }

  function add(files: LocalFile[]) {
    if (!files.length) return;
    let known = new Set<string>();
    const single = files.length === 1 ? fileName(files[0].path) : null;
    const run = withTarget(
      "files",
      async (operation) => {
        // Erst jetzt lesen: Vorgänge davor in der Warteschlange haben die Instanz vielleicht geändert.
        known = new Set((await api.getInstance(instance.id)).mods.map((m) => m.id));
        return api.addLocalFiles(instance.id, files, operation);
      },
      single ? t("detail.files.addOneLabel", { file: single }) : t("detail.files.addManyLabel", { n: files.length }),
      { doneLabel: single ? t("detail.files.addOneDone", { file: single }) : t("detail.files.addedMany", { n: files.length }), instanceIds: [instance.id] },
    );
    void startContentInstall(run, async (result) => {
      const added = result.mods.filter((m) => !known.has(m.id));
      if (!added.length) return;
      // Bei laufendem Spiel lässt die Instanz keine Änderung zu, auch kein Zurücknehmen.
      const { running } = await api.instanceStatus(instance.id);
      if (running) toast(addedText(added));
      else toastUndo(addedText(added), () => takeBack(added));
    });
  }

  function takeBack(added: Mod[]) {
    const gone = new Set(added.map((m) => m.id));
    // Aktueller Stand: seit dem Hinzufügen kann sich etwas geändert haben.
    const current = qc.getQueryData<Instance>(instanceKeys.detail(instance.id)) ?? instance;
    save.mutate({ ...current, mods: current.mods.filter((m) => !gone.has(m.id)) });
  }

  async function pick() {
    const picked = await api.pickPaths({ multiple: true, filters: [{ name: t("detail.files.pickFilter"), extensions: ["jar", "zip"] }] });
    if (picked.length) await take(picked);
  }

  function identify(m: Mod) {
    startBackgroundTask({
      key: `identify:${m.id}`,
      instanceId: instance.id,
      label: t("detail.files.matchLabel", { name: m.name }),
      doneLabel: t("detail.files.matchDone", { name: m.name }),
      task: () => api.modrinthIdentify(instance.id, [m.id]),
      onDone: (result) => {
        const now = result.mods.find((x) => x.fileName === m.fileName);
        if (now?.source.type === "modrinth") {
          toast.success(t("detail.files.identified", { name: m.name, match: now.name, version: now.version }));
        }
        else if (now) toast(t("detail.files.notFoundOnModrinth", { name: m.name }));
      },
    });
  }

  const dropzone: DropzoneState = {
    dragging,
    ask,
    onAdd: (files) => {
      setAsk(null);
      add(files);
    },
  };

  // Eigene Dateien gibt es nur in der App: der Browser liefert keine Pfade.
  return { pick: api.capabilities.pickPaths ? () => void pick().catch(toastError) : undefined, identify, dropzone };
}
