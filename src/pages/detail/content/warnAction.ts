import { t } from "@/i18n";
import type { Mod } from "@/lib/types";
import type { Warn } from "./types";
import type { Finding } from "./useWarnings";

/** Was ein Hinweis auslösen kann; der Aufbau kennt die Wege, der Hinweis selbst nicht. */
type WarnActions = {
  /** Sucht die fehlende Mod in Entdecken. */
  findMod: (name: string) => void;
  /** Fügt Iris hinzu oder schaltet sie ein. */
  bringIris: () => void;
  switchOff: () => void;
  pickVersion: () => void;
};

/**
 * Der Weg, einen Hinweis zu beheben. Fehlendes hinzufügen, Iris einschalten; eine doppelte oder für einen anderen Loader
 * gebaute Mod ausschalten; bei falscher Minecraft-Version eine andere Version wählen, wo es sie gibt, sonst ausschalten.
 * Reine Funktion, deshalb Modul-`t`.
 */
export function warnAction({ kind, missing = "" }: Finding, mod: Mod, actions: WarnActions): Pick<Warn, "actionLabel" | "fix"> {
  const switchOff = { actionLabel: t("detail.content.switchOff"), fix: actions.switchOff };
  switch (kind) {
    case "irisMissing":
      return { actionLabel: t("detail.content.addIris"), fix: actions.bringIris };
    case "irisOff":
      return { actionLabel: t("detail.content.turnIrisOn"), fix: actions.bringIris };
    case "missingDependency":
      return { actionLabel: t("detail.content.warnAdd"), fix: () => actions.findMod(missing) };
    case "wrongMinecraft":
      return mod.source.type === "modrinth" ? { actionLabel: t("detail.content.warnPickVersion"), fix: actions.pickVersion } : switchOff;
    case "duplicate":
    case "wrongLoader":
    case "shadersUnsupported":
      return switchOff;
  }
}
