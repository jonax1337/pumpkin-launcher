// Import mit Endung: Dieses Modul lädt auch das plain-node-Prüf-Skript.
import type { ContentVersion, SearchIndex } from "../../lib/content-types.ts";
import { modLoadersFor, ownerKey, undoUpdate } from "../../lib/mods.ts";
import type { Instance, Mod } from "../../lib/types.ts";

const RELEASE = /^\d+(\.\d+)+$/;

/** Ordnet Minecraft-Versionen, ältere zuerst. */
export function compareMc(a: string, b: string): number {
  const left = a.split(".").map(Number), right = b.split(".").map(Number);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference) return difference;
  }
  return 0;
}

/** Älteste und neueste Minecraft-Version einer Liste; Snapshots zählen nur, wenn es nichts anderes gibt. */
export function mcSpan(gameVersions: string[]): { from: string; to: string } | null {
  const releases = gameVersions.filter((version) => RELEASE.test(version)).sort(compareMc);
  const known = releases.length ? releases : gameVersions;
  return known.length ? { from: known[0], to: known[known.length - 1] } : null;
}

/** Warum ein Projekt nicht in eine Instanz passt. */
export type Misfit =
  | { type: "needsLoader" }
  | { type: "loaders"; loaders: string[] }
  | { type: "from" | "until" | "only" | "notFor"; version: string };

interface Wanted {
  mc: string;
  /** Loader, den die Version braucht; `null`: egal. */
  loader: string | null;
}

/** Der Grund nach allen Versionen des Projekts; `null`, wenn eine passt. */
export function misfitOf(versions: Pick<ContentVersion, "game_versions" | "loaders">[], { mc, loader }: Wanted): Misfit | null {
  if (loader === "vanilla") return { type: "needsLoader" };
  const running = loader ? versions.filter((version) => version.loaders.some((l) => modLoadersFor(loader).includes(l))) : versions;
  if (!running.length && loader) return { type: "loaders", loaders: [...new Set(versions.flatMap((version) => version.loaders))] };
  const games = running.flatMap((version) => version.game_versions);
  if (games.includes(mc)) return null;
  const span = mcSpan(games);
  if (!span) return { type: "notFor", version: mc };
  if (span.from === span.to) return { type: "only", version: span.to };
  if (compareMc(mc, span.from) < 0) return { type: "from", version: span.from };
  if (compareMc(mc, span.to) > 0) return { type: "until", version: span.to };
  return { type: "notFor", version: mc };
}

/**
 * Rückgängig nach dem Hinzufügen (`before` → `after`): Neues verschwindet samt Abhängigkeiten, Gewechseltes kommt zurück,
 * `woken` schaltet wieder aus. Was schon da war, gilt nicht länger als „gebraucht von“ etwas, das es nicht mehr gibt.
 */
export function undoAdd(current: Mod[], before: Mod[], after: Mod[], woken: readonly string[] = []): Mod[] {
  const known = new Set(before.map((mod) => mod.id));
  const gone = new Set(after.filter((mod) => !known.has(mod.id)).map(ownerKey));
  return undoUpdate(current, before, after).map((mod) => ({
    ...mod,
    enabled: mod.enabled && !woken.includes(mod.id),
    requiredBy: mod.requiredBy.filter((owner) => !gone.has(owner)),
  }));
}

/** Die Instanzliste mit dem neuen Stand dieser Instanz; eine neue kommt hinten an. */
export const withInstance = (list: Instance[], instance: Instance) =>
  list.some(({ id }) => id === instance.id) ? list.map((one) => (one.id === instance.id ? instance : one)) : [...list, instance];

/** Die Instanz, die aus dem Modpack `pack` neu entstanden ist; `had`: die IDs, die es vorher schon gab. */
export const newFromPack = (instances: Instance[], pack: string, had: readonly string[]) =>
  instances.find(({ id, modpack }) => !had.includes(id) && !!modpack && modpack.type !== "file" && String(modpack.projectId) === pack);

const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** Nach dem Namen folgen in Dateinamen Versionen und Loader, kein weiteres Namenswort. */
const VERSION_WORD = /^(v?\d.*|mc.*|minecraft|datapack|dp|data|fabric|forge|neoforge|quilt|release|beta|alpha)$/;

/** Steckt hinter der Datei im Ordner `datapacks` dieses Projekt? Minecraft merkt sich keine Herkunft, also entscheidet der Name. */
export function isPackFile(fileName: string, title: string): boolean {
  const file = wordsOf(fileName.replace(/\.zip$/i, "")), name = wordsOf(title);
  if (!name.length || !name.every((word, i) => file[i] === word)) return false;
  const next = file[name.length];
  return next === undefined || VERSION_WORD.test(next);
}

interface Ranked { project_id: string; source: string; downloads: number }

/** Schlüssel eines Treffers über alle Quellen. */
export const hitKey = ({ source, project_id }: Pick<Ranked, "source" | "project_id">) => `${source}:${project_id}`;

/**
 * Treffer mehrerer Suchen als eine Liste ohne Doppelte. Gemischt wird Seite für Seite: Was schon zu sehen ist, bleibt beim
 * Nachladen, wo es war.
 */
export function mergeSearches<T extends Ranked>(searches: T[][][], index: SearchIndex): T[] {
  const merged = new Map<string, T>();
  const pageCount = Math.max(0, ...searches.map((pages) => pages.length));
  for (let page = 0; page < pageCount; page++) {
    const lists = searches.map((pages) => pages[page] ?? []);
    const longest = Math.max(...lists.map((list) => list.length));
    const ranked = Array.from({ length: longest }, (_, rank) => lists.flatMap((list) => list.slice(rank, rank + 1))).flat();
    if (index === "downloads" && lists.length > 1) ranked.sort((a, b) => b.downloads - a.downloads);
    for (const hit of ranked) {
      if (!merged.has(hitKey(hit))) merged.set(hitKey(hit), hit);
    }
  }
  return [...merged.values()];
}
