import { useQueryClient } from "@tanstack/react-query";
import { listed } from "@/components/catalog/labels";
import { instanceKeys } from "@/hooks/queryKeys";
import { useUpdateMods } from "@/hooks/useInstances";
import { t } from "@/i18n";
import { toastUndo } from "@/ui";
import { removeWithDependencies, undoRemove } from "@/lib/mods";
import type { Instance, Mod } from "@/lib/types";

/** Die Inhalte ohne `ids` und ohne deren Abhängigkeiten, die niemand mehr braucht; dazu alles, was dabei geht. */
function planRemoval(mods: Mod[], ids: string[]) {
  let remaining = mods;
  const removed: Mod[] = [];
  for (const id of ids) {
    const result = removeWithDependencies(remaining, id);
    remaining = result.mods;
    removed.push(...result.removed);
  }
  return { remaining, removed };
}

/** Bis zu zwei Inhalte beim Namen, mehr als Anzahl. */
const namesOf = (removed: Mod[], titleOf: (mod: Mod) => string) =>
  removed.length > 2 ? t("detail.content.itemsCount.other", { n: removed.length }) : listed(removed.map(titleOf));

/** Inhalte entfernen, mit „Rückgängig“ in der Meldung. */
export function useRemoval(instance: Instance, titleOf: (mod: Mod) => string) {
  const qc = useQueryClient();
  const save = useUpdateMods(instance.id);

  function undo(before: Mod[], removed: Mod[]) {
    // Aktuellen Stand nehmen: in der Zwischenzeit können weitere Änderungen passiert sein.
    const current = qc.getQueryData<Instance>(instanceKeys.detail(instance.id)) ?? instance;
    if (removed.some((mod) => current.mods.some((m) => m.id === mod.id))) return;
    save.mutate({ ...current, mods: undoRemove(current.mods, before, removed) });
  }

  return (ids: string[]) => {
    const before = instance.mods;
    const { remaining, removed } = planRemoval(before, ids);
    if (!removed.length) return;
    const text = t("detail.content.removedToast", { things: namesOf(removed, titleOf) });
    // Die Anzahl allein verschwiege, was über die Wahl hinaus mitgeht.
    const swept = removed.length > 2 ? removed.filter((mod) => !ids.includes(mod.id)) : [];
    const also = swept.length ? t("detail.content.removedAlso", { names: listed(swept.map(titleOf)) }) : undefined;
    // Erst melden, wenn es wirklich weg ist: Ein Fehler stellt die Liste wieder her und hat seine eigene Meldung.
    void save.mutateAsync({ ...instance, mods: remaining }).then(() => toastUndo(text, () => undo(before, removed), also), () => undefined);
  };
}
