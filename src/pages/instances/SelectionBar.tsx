import { useEffect, useRef } from "react";
import { useI18n } from "@/i18n";
import { Button, Menu, type MenuEntry } from "@/ui";
import { api } from "@/lib/api";
import { toastError } from "@/lib/toast";
import type { Instance } from "@/lib/types";
import { useExportMany } from "./useBulkActions";

/** Steht beim Auswählen an der Stelle der Filter: Gruppe, Exportieren und Löschen für die Auswahl. */
export function SelectionBar({ picked, total, groups, onChooseAll, onMove, onNewGroup, onDelete, onDone }: {
  picked: Instance[];
  /** So viele lassen sich gerade auswählen. */
  total: number;
  groups: string[];
  onChooseAll: () => void;
  onMove: (ids: string[], group: string | null) => void;
  onNewGroup: (ids: string[]) => void;
  onDelete: () => void;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const exportMany = useExportMany();
  const bar = useRef<HTMLDivElement>(null);
  // „Auswählen“ ist mit den Filtern verschwunden, „Alle auswählen“ sperrt sich selbst: Der Fokus geht an den nächsten Knopf.
  useEffect(() => {
    const focused = document.activeElement;
    if (focused !== document.body && !focused?.matches(":disabled")) return;
    bar.current?.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
  }, [picked.length]);
  const ids = picked.map((instance) => instance.id);
  const none = !picked.length;
  const inOneGroup = new Set(picked.map((instance) => instance.group));
  const groupItems: MenuEntry[] = [
    ...groups.map((group): MenuEntry => ({ id: `group:${group}`, text: group, checked: inOneGroup.size === 1 && inOneGroup.has(group), onSelect: () => onMove(ids, group) })),
    ...(groups.length ? ["-" as const] : []),
    { id: "group-new", text: t("components.instance.newGroupTitle"), icon: "plus", onSelect: () => onNewGroup(ids) },
    ...(picked.some((instance) => instance.group)
      ? [{ id: "group-none", text: t("library.leaveGroup"), icon: "close" as const, onSelect: () => onMove(ids, null) }]
      : []),
  ];
  return (
    <div ref={bar} className="lib-bench" role="group" aria-label={t("pages.instances.selectionBar")}>
      <b className="lib-chosen">{none ? t("library.noneChosen") : t("detail.content.selectedCount", { n: picked.length })}</b>
      <Button look="bare" disabled={picked.length === total} onClick={onChooseAll}>{t("pages.instances.selectAll")}</Button>
      <span className="lib-push" />
      <Menu items={groupItems} trigger={<Button icon="folder" iconSize={18} disabled={none}>{t("components.instance.group")}</Button>} />
      <Button
        icon="upload" iconSize={18} disabled={none || !api.capabilities.exportInstance}
        title={api.capabilities.exportInstance ? undefined : t("components.export.appOnly")}
        onClick={() => void exportMany(picked).catch(toastError)}
      >
        {t("components.instance.export")}
      </Button>
      <Button bad icon="trash" iconSize={18} disabled={none} onClick={onDelete}>{t("common.delete")}</Button>
      <Button look="strong" onClick={onDone}>{t("common.done")}</Button>
    </div>
  );
}
