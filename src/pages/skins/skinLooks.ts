import type { LibrarySkin, SkinVariant } from "../../lib/types.ts";

/** Ein Skin der Bibliothek mit seiner Textur und deren Pixel-Fingerabdruck, sobald beides gelesen ist. */
export type LibraryEntry = { skin: LibrarySkin; src?: string; signature?: string };

/** Was das Konto trägt, als Fingerabdruck seiner Textur samt Modell. */
export type WornSkin = { signature: string; variant: SkinVariant };

export const isWorn = ({ skin, signature }: LibraryEntry, worn: WornSkin | undefined) =>
  worn !== undefined && signature === worn.signature && skin.variant === worn.variant;

/** Der Eintrag zum getragenen Skin: gleiche Pixel, möglichst auch mit dem getragenen Modell. */
export function wornEntry(entries: LibraryEntry[], worn: WornSkin | undefined): LibraryEntry | undefined {
  if (!worn) return undefined;
  return entries.find((entry) => isWorn(entry, worn)) ?? entries.find((entry) => entry.signature === worn.signature);
}

/** Neueste zuerst; dahinter, in ihrer Reihenfolge, die selbst gesicherten aus `appended`. */
export const libraryOrder = (skins: LibrarySkin[], appended: readonly string[]) =>
  [...skins].sort((a, b) => appended.indexOf(a.id) - appended.indexOf(b.id) || b.addedAt - a.addedAt);

/**
 * Die Drehung (Bogenmaß) nach der Wahl eines Umhangs: mit Umhang von hinten, ohne von vorn. Die Bühne dreht nur auf eine neue
 * Vorgabe; wurde seit `asked` von Hand gedreht (`byHand`), ist sie deshalb auch für dieselbe Seite eine andere.
 */
export function capeFacing(asked: number, back: boolean, byHand: boolean): number {
  const side = back ? Math.PI : 0;
  const turns = Math.ceil((asked - side) / (2 * Math.PI) - 1e-9);
  const next = side + turns * 2 * Math.PI;
  return byHand && next === asked ? next + 2 * Math.PI : next;
}

/** Was beim Anziehen zu ändern ist. Fehlt ein Teil, bleibt er; `null` heißt Standardskin bzw. ohne Umhang. */
export type Outfit = { skin?: LibrarySkin | null; capeId?: string | null };

/**
 * Der Schritt zum gewünschten Aussehen und der Weg zurück. `wanted.skin` fehlt, wenn er schon getragen wird; `worn.skin` fehlt,
 * wenn sich der getragene Skin nicht wiederherstellen ließe: dann gibt es keinen Weg zurück.
 */
export function outfitChange(wanted: { skin?: LibrarySkin; capeId: string | null }, worn: { skin?: LibrarySkin | null; capeId: string | null }) {
  const capeChanges = wanted.capeId !== worn.capeId;
  const change: Outfit = { skin: wanted.skin, capeId: capeChanges ? wanted.capeId : undefined };
  if (wanted.skin && worn.skin === undefined) return { change, undo: undefined };
  const undo: Outfit = { skin: wanted.skin ? worn.skin : undefined, capeId: capeChanges ? worn.capeId : undefined };
  return { change, undo };
}
