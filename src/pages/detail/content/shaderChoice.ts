// Welcher Shader an ist und was Schalten daraus macht. Rein, das Prüf-Skript contentList.check.mjs lädt es.
import type { Mod } from "../../../lib/types";

/** Ein Shader ist nur an, wenn seine Datei eingeschaltet ist und Iris genau ihn lädt. */
export const isShaderOn = (mod: Mod, chosenFile: string | null) => mod.enabled && mod.fileName === chosenFile;

/**
 * Was Ein- oder Ausschalten von `shaders` an der Wahl ändert: der neue Shader, `null` = ohne, `undefined` = nichts. Iris lädt
 * nur einen: Beim Einschalten mehrerer bleibt der gewählte, sonst gewinnt der erste.
 */
export function shaderAfterSwitch(shaders: Mod[], on: boolean, chosenFile: string | null): Mod | null | undefined {
  const chosen = shaders.find((mod) => mod.fileName === chosenFile);
  if (!on) return chosen ? null : undefined;
  const next = chosen ?? shaders[0];
  return next && !isShaderOn(next, chosenFile) ? next : undefined;
}
