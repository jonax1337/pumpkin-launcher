import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useI18n } from "@/i18n";
import { startContentInstall, withTarget } from "@/hooks/useContent";
import { useUpdateMods } from "@/hooks/useInstances";
import { catalogKeys, instanceKeys } from "@/hooks/queryKeys";
import { toastUndo } from "@/ui";
import { api } from "@/lib/api";
import type { ContentVersion } from "@/lib/content-types";
import { undoUpdate } from "@/lib/mods";
import type { Instance, Mod } from "@/lib/types";
import { rememberVersions } from "./previousVersions";
import type { AppliedChange } from "./types";

/** Ressourcenpakete schaltet das Spiel selbst ein (`usePackControls`), nicht der Inhalt. */
const isSwitchable = (mod: Mod) => mod.kind !== "resourcepack";

/**
 * Schalten, Festhalten, Aktualisieren und Version wechseln der Inhalte einer Instanz; `titleOf` nennt den Inhalt in den
 * Meldungen. Ein Update läuft weiter, wenn die Seite verlassen wird, und lässt sich auch dann noch zurücknehmen.
 */
export function useContentActions(instance: Instance, titleOf: (mod: Mod) => string) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const save = useUpdateMods(instance.id);

  const change = (ids: string[], next: Partial<Mod>) => {
    const chosen = new Set(ids);
    return save.mutateAsync({ ...instance, mods: instance.mods.map((m) => (chosen.has(m.id) ? { ...m, ...next } : m)) });
  };
  const checkUpdatesAgain = () => void qc.invalidateQueries({ queryKey: catalogKeys.updates(instance.id) });

  const setEnabled = (mods: Mod[], enabled: boolean) => change(mods.filter(isSwitchable).map((m) => m.id), { enabled });

  /** Festhalten nimmt den Inhalt aus der Update-Prüfung; Loslassen prüft ihn neu. */
  const setPinned = (mod: Mod, pinned: boolean) => void change([mod.id], { pinned }).then(checkUpdatesAgain, () => undefined);

  /** Die alten Dateien liegen noch im Cache des Backends und kommen mit dem alten Stand der Liste zurück. */
  function undo({ before, after }: AppliedChange) {
    // Aktueller Stand: seit dem Update kann sich etwas geändert haben.
    const current = qc.getQueryData<Instance>(instanceKeys.detail(instance.id)) ?? instance;
    void save.mutateAsync({ ...current, mods: undoUpdate(current.mods, before, after) }).then((restored) => {
      rememberVersions(instance.id, after, restored.mods);
      toast(t("detail.content.updateUndone"));
      checkUpdatesAgain();
    }, () => undefined);
  }

  function applied(change: AppliedChange) {
    rememberVersions(instance.id, change.before, change.after);
    toastUndo(change.text, () => undo(change));
  }

  /** Erst beim Start eines Vorgangs gelesen: Die davor in der Warteschlange haben die Instanz vielleicht geändert. */
  const modsNow = async () => (await api.getInstance(instance.id)).mods;

  function runUpdates(ids: string[]) {
    if (!ids.length) return;
    let before: Mod[] = [];
    const single = ids.length === 1 ? instance.mods.find((m) => m.id === ids[0]) : undefined;
    const name = single && titleOf(single);
    const run = withTarget(
      single ? single.id : "updates",
      async (operation) => {
        before = await modsNow();
        return api.modrinthUpdateMods(instance.id, ids, operation);
      },
      name ? t("detail.content.updateOneLabel", { name }) : t("detail.content.updateManyLabel", { n: ids.length }),
      { doneLabel: name ? t("detail.content.updateOneDone", { name }) : t("detail.content.updateManyDone", { n: ids.length }), instanceIds: [instance.id] },
    );
    void startContentInstall(run, ({ mods: after }) => {
      const version = after.find((m) => m.id === single?.id)?.version;
      applied({ before, after, text: name && version ? t("build.nowAt", { name, version }) : t("detail.content.manyUpdated", { n: ids.length }) });
    });
  }

  function switchVersion(mod: Mod, { id, version_number: version }: ContentVersion) {
    const name = titleOf(mod);
    let before: Mod[] = [];
    const run = withTarget(
      mod.id,
      async (operation) => {
        before = await modsNow();
        return api.modrinthSwitchVersion(instance.id, mod.id, id, operation);
      },
      t("detail.content.switchLabel", { name, version }),
      { doneLabel: t("detail.content.switchDone", { name, version }), instanceIds: [instance.id] },
    );
    void startContentInstall(run, ({ mods: after }) => applied({ before, after, text: t("build.nowAt", { name, version }) }));
  }

  return { setEnabled, setPinned, runUpdates, switchVersion };
}
