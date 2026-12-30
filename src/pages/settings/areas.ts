// Bereiche der Einstellungen und Textgrößen: gelesen von der Seite und von der Befehlspalette.
import type { TKey } from "@/i18n";
import type { IconName } from "@/ui";
import type { SettingsSection } from "@/lib/routes";
import type { TextSize } from "@/store/settings";

/** In der Reihenfolge der Spalte. */
export const SECTIONS: { id: SettingsSection; label: TKey; icon: IconName }[] = [
  { id: "accounts", label: "settings.area.accounts", icon: "user" },
  { id: "game", label: "settings.area.game", icon: "cube" },
  { id: "backups", label: "settings.area.backups", icon: "backup" },
  { id: "storage", label: "settings.area.storage", icon: "storage" },
  { id: "look", label: "settings.area.look", icon: "palette" },
  { id: "about", label: "settings.area.about", icon: "info" },
];

/** In der Reihenfolge der Auswahl; die Befehlspalette schaltet sie der Reihe nach weiter. */
export const TEXT_SIZES: { value: TextSize; label: TKey }[] = [
  { value: "m", label: "pages.settings.textSizeNormal" },
  { value: "l", label: "pages.settings.textSizeLarge" },
  { value: "xl", label: "pages.settings.textSizeLarger" },
];
