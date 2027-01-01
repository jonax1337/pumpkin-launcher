// Rechenmodell der Bibliothek: Filter, Gruppen, Auswahlbereich und die Maße des Regals. Ohne React, damit node es prüfen kann.
import { LOADER_LABELS, type Instance, type ModLoader } from "../../lib/types.ts";

export type Sort = "recent" | "name" | "created" | "playtime";

/** Was Suche, Loader- und Versionsfilter der Bibliothek gerade vorgeben; „all“ = kein Filter. */
export type LibraryFilters = { query: string; loader: ModLoader | "all"; version: string };

export const NO_FILTERS: LibraryFilters = { query: "", loader: "all", version: "all" };

/** Ein Abschnitt der Bibliothek: Gruppe (`null` = ohne Gruppe) und ihre Instanzen. */
export type Section = [group: string | null, members: Instance[]];

/** Schränkt irgendein Filter die Liste ein? */
export const hasFilters = ({ query, loader, version }: LibraryFilters) => query.trim() !== "" || loader !== "all" || version !== "all";

/** Erfüllt die Instanz Loader, Version und jedes Wort der Suche (in Name, Loader, Version oder Gruppe)? */
export function matchesFilters(instance: Instance, { query, loader, version }: LibraryFilters): boolean {
  // Ohne Loader steht „Minecraft 1.21.4“ da (loaderLine), gesucht wird aber auch nach „Vanilla“.
  const loaderNames = instance.loader === "vanilla" ? "Vanilla Minecraft" : LOADER_LABELS[instance.loader];
  const text = `${instance.name} ${loaderNames} ${instance.minecraftVersion} ${instance.group ?? ""}`.toLowerCase();
  const matchesText = query.toLowerCase().split(/\s+/).every((word) => text.includes(word));
  return matchesText && (loader === "all" || instance.loader === loader) && (version === "all" || instance.minecraftVersion === version);
}

/** Minecraft-Versionen der Instanzen, die höchste zuerst. */
export function versionsOf(instances: Instance[]): string[] {
  return [...new Set(instances.map((i) => i.minecraftVersion))].sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
}

/** Gruppen in der gewählten Reihenfolge; Neue ohne Platz in `order` folgen in der Reihenfolge von `groups`. */
export function orderedGroups(groups: string[], order: string[]): string[] {
  const known = order.filter((group) => groups.includes(group));
  return [...known, ...groups.filter((group) => !known.includes(group))];
}

/** Abschnitte je Gruppe in der Reihenfolge von `groups`, Instanzen ohne Gruppe zuletzt; leere Abschnitte entfallen. */
export function sectionsOf(instances: Instance[], groups: string[]): Section[] {
  const sections = groups
    .map((group): Section => [group, instances.filter((i) => i.group === group)])
    .filter(([, members]) => members.length > 0);
  const withoutGroup = instances.filter((i) => !i.group);
  return withoutGroup.length ? [...sections, [null, withoutGroup]] : sections;
}

/** `groups` mit `group` um einen Platz verschoben (`step` -1 = nach vorn, 1 = nach hinten); am Rand unverändert. */
export function movedGroup(groups: string[], group: string, step: -1 | 1): string[] {
  const from = groups.indexOf(group);
  const to = from + step;
  if (from < 0 || to < 0 || to >= groups.length) return groups;
  const moved = [...groups];
  [moved[from], moved[to]] = [moved[to], moved[from]];
  return moved;
}

/** Die Ids von `from` bis `to` (beide eingeschlossen) in der Reihenfolge von `ids`; leer, wenn eine fehlt. */
export function rangeBetween(ids: string[], from: string, to: string): string[] {
  const start = ids.indexOf(from);
  const end = ids.indexOf(to);
  if (start < 0 || end < 0) return [];
  return ids.slice(Math.min(start, end), Math.max(start, end) + 1);
}

/** Maße des Regals in px, wie in library.css: Rand, Leiste, Abstände, Gruppenkopf, Bildunterschrift und Seitenverhältnis des Bildes. */
const SHELF = { edge: 48, bar: 68, end: 24, gap: 32, head: 48, caption: 54, between: 28, ratio: 0.86, min: 170, smallMin: 136, max: 400, scrollTile: 220 };

/** Bis zu so vielen Instanzen zählt mehr, dass alle im Blick sind, als die Größe der Bilder: Sie dürfen dann kleiner werden. */
const SMALL_LIBRARY = 8;

const COLUMNS = { min: 3, max: 8 };
/** Passt nicht alles ins Fenster, stehen mindestens so viele nebeneinander: Sonst würden die Bilder mit der nächsten Instanz doppelt so groß. */
const SCROLL_COLUMNS = 4;

/** So viele Spalten nimmt eine Gruppe ein: mindestens zwei, damit ihr Name Platz hat, auch zugeklappt oder mit einem Treffer. */
export const groupSpan = (count: number, columns: number) => Math.min(Math.max(count, 2), columns);

/** Höhe eines Bildes, mit dem alle Gruppen bei `columns` Spalten in `height` passen; Gruppen stehen nebeneinander, solange sie Platz haben. */
function fittingPicture(counts: number[], columns: number, height: number) {
  let used = columns, lines = 0, rows = 0, deepest = 0;
  for (const count of counts) {
    const span = groupSpan(count, columns);
    if (used + span > columns) {
      used = 0;
      lines++;
      rows += deepest;
      deepest = 0;
    }
    used += span;
    deepest = Math.max(deepest, Math.ceil(count / columns));
  }
  rows += deepest;
  if (!rows) return SHELF.max;
  const { head, between, caption, ratio } = SHELF;
  return (height - lines * head - (lines - 1) * between - rows * caption - (rows - lines) * between) / rows / ratio;
}

/**
 * Je weniger Instanzen, desto größer die Modelle: das größte Bild, mit dem alles ins Fenster passt, sonst eine feste Größe zum Scrollen.
 * `counts`: Instanzen je Gruppe. Zugeklappte zählen mit, damit die übrigen Modelle beim Zuklappen nicht die Größe wechseln.
 */
export function shelfSize(counts: number[], windowWidth: number, windowHeight: number, top: number) {
  const { edge, bar, end, gap, max, scrollTile } = SHELF;
  const min = counts.reduce((sum, count) => sum + count, 0) <= SMALL_LIBRARY ? SHELF.smallMin : SHELF.min;
  const width = windowWidth - 2 * edge;
  const height = windowHeight - top - bar - end;
  const widest = (columns: number) => (width - gap * (columns - 1)) / columns;
  let best = { columns: Math.max(SCROLL_COLUMNS, Math.floor((width + gap) / (scrollTile + gap))), picture: 0 };
  for (let columns = COLUMNS.min; columns <= COLUMNS.max; columns++) {
    const picture = Math.floor(Math.min(max, widest(columns), fittingPicture(counts, columns, height)));
    if (picture >= min && picture > best.picture) best = { columns, picture };
  }
  return best.picture ? best : { ...best, picture: Math.floor(widest(best.columns)) };
}

/** Aus welcher Instanz man kommt; `null`, wenn der Wechsel nicht aus einer heraus führt. */
export function instanceLeft(previous: string, next: string): string | null {
  const id = /^\/instances\/([^/]+)/.exec(previous)?.[1];
  return id && id !== "new" && !next.startsWith(`/instances/${id}`) ? id : null;
}

const DIRECTIONS: Record<string, { sideways: boolean; sign: 1 | -1 }> = {
  ArrowLeft: { sideways: true, sign: -1 },
  ArrowRight: { sideways: true, sign: 1 },
  ArrowUp: { sideways: false, sign: -1 },
  ArrowDown: { sideways: false, sign: 1 },
};
/** Mindestabstand in Pfeilrichtung, damit ein Nachbar in derselben Reihe nicht als „darunter“ gilt. */
const AHEAD_PX = 8;
/** Seitliche Abweichung zählt mehr als der Weg nach vorn. */
const ACROSS_WEIGHT = 3;

/** Index der Mitte, die von `from` aus in Pfeilrichtung `key` am nächsten liegt; -1, wenn dort nichts mehr ist. */
export function nearestInDirection(centers: [x: number, y: number][], from: number, key: string): number {
  const direction = DIRECTIONS[key];
  if (!direction) return -1;
  const [x, y] = centers[from];
  let best = -1, cheapest = Infinity;
  centers.forEach(([a, b], index) => {
    const along = (direction.sideways ? a - x : b - y) * direction.sign;
    const cost = along + Math.abs(direction.sideways ? b - y : a - x) * ACROSS_WEIGHT;
    if (along > AHEAD_PX && cost < cheapest) [best, cheapest] = [index, cost];
  });
  return best;
}
