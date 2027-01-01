import { t } from "@/i18n";
import type { MenuEntry } from "@/ui";
import type { ModUpdate } from "@/lib/content-types";
import { openPage, projectUrl } from "@/lib/links";
import type { Mod } from "@/lib/types";

/** Was das Menü eines Inhalts auslöst. */
type ContentMenuActions = {
  update: ModUpdate | undefined;
  /** Die Instanz lässt gerade keine Änderung zu. */
  locked: boolean;
  /** Es läuft schon ein Vorgang; ein zweiter kann nicht starten. */
  jobRunning: boolean;
  onUpdate: () => void;
  onPickVersion: () => void;
  onTogglePin: () => void;
  /** Fehlt, wo es keinen Dateimanager gibt. */
  onReveal: (() => void) | undefined;
  onDiscover: () => void;
  onIdentify: () => void;
  onRemove: () => void;
};

/** Update, Version wählen und Festhalten gibt es nur für Inhalte von Modrinth, den Abgleich nur für eigene Dateien. */
function versionEntries(mod: Mod, { update, locked, jobRunning, onUpdate, onPickVersion, onTogglePin, onIdentify }: ContentMenuActions): MenuEntry[] {
  const disabled = locked || jobRunning;
  if (mod.source.type === "local") return [{ id: "identify", text: t("detail.content.matchOnModrinth"), icon: "search", disabled, onSelect: onIdentify }];
  if (mod.source.type !== "modrinth") return [];
  return [
    ...(update ? [{ id: "up", text: t("detail.content.updateVersionTo", { version: update.versionNumber }), icon: "update" as const, disabled, onSelect: onUpdate }] : []),
    { id: "version", text: t("build.row.pickVersion"), icon: "backup", disabled, onSelect: onPickVersion },
    { id: "pin", text: t(mod.pinned ? "detail.content.unpin" : "build.row.pin"), icon: "pin", disabled: locked, onSelect: onTogglePin },
  ];
}

function placeEntries(mod: Mod, { onReveal, onDiscover }: ContentMenuActions): MenuEntry[] {
  const web = projectUrl(mod.source);
  return [
    ...(onReveal ? [{ id: "reveal", text: t("detail.content.revealInFolder"), icon: "folder" as const, onSelect: onReveal }] : []),
    ...(web
      ? [
          { id: "discover", text: t("build.row.discover"), icon: "discover" as const, onSelect: onDiscover },
          {
            id: "web", icon: "link" as const, onSelect: () => openPage(web),
            text: t(mod.source.type === "curseforge" ? "detail.content.viewOnCurseForge" : "detail.content.viewOnModrinth"),
          },
        ]
      : []),
  ];
}

/** Menü eines Inhalts, am Knopf der Zeile und per Rechtsklick. Reine Funktion, deshalb Modul-`t`. */
export function contentMenuEntries(mod: Mod, actions: ContentMenuActions): MenuEntry[] {
  const remove: MenuEntry = { id: "remove", text: t("common.remove"), icon: "trash", bad: true, disabled: actions.locked, onSelect: actions.onRemove };
  return [versionEntries(mod, actions), placeEntries(mod, actions), [remove]].filter((group) => group.length).flatMap((group, i) => (i ? ["-" as const, ...group] : group));
}
