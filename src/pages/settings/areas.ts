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

/** Schritt je Taste zusammen mit der Befehlstaste; "=" und "_" teilen sich auf vielen Tastaturen die Taste mit "+" und "-". */
const TEXT_SIZE_STEPS: Partial<Record<string, number>> = { "+": 1, "=": 1, "-": -1, "_": -1 };

/**
 * Die Textgröße nach „Befehlstaste + `key`“, wie beim Zoomen: eine Stufe größer oder kleiner, mit "0" normal. Die Enden bleiben
 * stehen. `null`: Die Taste hat mit der Textgröße nichts zu tun.
 */
export function textSizeForKey(current: TextSize, key: string): TextSize | null {
  if (key === "0") return "m";
  const step = TEXT_SIZE_STEPS[key];
  if (!step) return null;
  const at = TEXT_SIZES.findIndex((size) => size.value === current) + step;
  return TEXT_SIZES[Math.max(0, Math.min(TEXT_SIZES.length - 1, at))].value;
}

/** Was nach so einer Taste zu sagen ist; an den Enden auch, dass es nicht weitergeht, sonst wirkte die Taste tot. */
export function textSizeNotice(current: TextSize, next: TextSize, key: string): TKey {
  if (key === "0" || next !== current) return "pages.settings.textSizeNow";
  return TEXT_SIZE_STEPS[key]! > 0 ? "pages.settings.textSizeMax" : "pages.settings.textSizeMin";
}
