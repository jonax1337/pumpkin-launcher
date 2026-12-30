// Reihenfolge der Ressourcenpakete in `options.txt`: das letzte Paket der Liste gewinnt. Reine Funktionen auf dieser Liste;
// Einträge, die nicht aus der Inhaltsliste stammen (`vanilla`, `fabric`), bleiben, wo sie sind.
import type { Mod } from "./types";

const FILE_PREFIX = "file/";

/** Eintrag eines Ressourcenpakets in `options.txt`. */
export const packId = (mod: Mod) => `${FILE_PREFIX}${mod.fileName}`;

/** Die gewählten Pakete der Inhaltsliste, wichtigstes zuerst (so zeigt auch das Spiel sie an). */
export function activePacks(selection: string[], packs: Mod[]): Mod[] {
  const byId = new Map(packs.map((mod) => [packId(mod), mod]));
  return [...selection].reverse().flatMap((id) => byId.get(id) ?? []);
}

/** Paket zuoberst einreihen; ist es schon gewählt, ändert sich nichts. */
export const activate = (selection: string[], id: string): string[] => (selection.includes(id) ? selection : [...selection, id]);

export const deactivate = (selection: string[], id: string): string[] => selection.filter((entry) => entry !== id);

/**
 * Paket in der Anzeige (wichtigstes zuerst) auf den Platz `place` setzen, 0 = oberstes; darüber hinaus gilt der Rand. Nur Pakete
 * aus `managed` tauschen die Plätze untereinander, alle anderen Einträge bleiben stehen.
 */
export function moveTo(selection: string[], id: string, place: number, managed: (id: string) => boolean): string[] {
  const shown = selection.filter(managed).reverse();
  const from = shown.indexOf(id);
  const to = Math.max(0, Math.min(shown.length - 1, place));
  if (from < 0 || from === to) return selection;
  shown.splice(to, 0, ...shown.splice(from, 1));
  return selection.map((entry) => (managed(entry) ? shown.pop()! : entry));
}
