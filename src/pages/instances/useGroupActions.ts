import { useI18n } from "@/i18n";
import { toastUndo } from "@/ui";
import type { Instance } from "@/lib/types";
import { useLookStore } from "@/store/look";
import { movedGroup } from "./libraryModel";
import { useAssignGroup } from "./useBulkActions";

/**
 * Gruppen der Bibliothek ändern: Instanzen verschieben (mit „Rückgängig“), eine Gruppe umbenennen oder nach vorn und hinten
 * schieben. `groups` sind die Namen in der angezeigten Reihenfolge; Gruppen gibt es nur über die Instanzen, die sie tragen.
 */
export function useGroupActions(instances: Instance[], groups: string[]) {
  const { t } = useI18n();
  const assign = useAssignGroup();
  const { collapsed, setCollapsed, setGroupOrder } = useLookStore();
  const membersOf = (group: string) => instances.filter((instance) => instance.group === group);
  const namesOwner = (moved: Instance[]) => (moved.length === 1 ? moved[0].name : t("library.instances", { n: moved.length }));

  function move(ids: string[], group: string | null) {
    const moved = instances.filter((instance) => ids.includes(instance.id) && instance.group !== group);
    if (!moved.length) return;
    setCollapsed(group ?? "", false);
    const undo = () => assign.mutate(moved.map(({ id, group: before }) => ({ id, group: before })));
    const what = namesOwner(moved);
    const message = group ? t("library.movedTo", { what, group }) : t("library.movedOut", { what });
    assign.mutate(moved.map(({ id }) => ({ id, group })), { onSuccess: () => toastUndo(message, undo) });
  }

  function rename(group: string, next: string) {
    if (next === group) return;
    setGroupOrder(groups.map((name) => (name === group ? next : name)));
    setCollapsed(next, collapsed.includes(group));
    setCollapsed(group, false);
    assign.mutate(membersOf(group).map(({ id }) => ({ id, group: next })));
  }

  return {
    move,
    rename,
    shift: (group: string, step: -1 | 1) => setGroupOrder(movedGroup(groups, group, step)),
    dissolve: (group: string) => move(membersOf(group).map((instance) => instance.id), null),
  };
}
