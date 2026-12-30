import type { IconName } from "@/ui";
import type { Landscape } from "@/stage/landscapes";

/** Gruppen der Treffer in fester Reihenfolge: erst, was man spielt, dann, was man einrichtet. */
const GROUP_ORDER = ["instances", "worlds", "actions", "areas", "settings"] as const;
/** „search“ ist die Weiterleitung zu Entdecken; sie steht immer am Ende und wird nicht gefiltert. */
type PaletteGroup = (typeof GROUP_ORDER)[number] | "search";

/** Was Enter (`first`) oder Strg+Enter (`second`) mit einem Treffer tut. */
export interface PaletteAction {
  verb: string;
  run: () => void;
}

export interface PaletteItem {
  /** Stabil über Starts hinweg, denn danach merkt sich die Suche das zuletzt Benutzte. */
  id: string;
  group: PaletteGroup;
  name: string;
  /** Zweite Zeile; fehlt `first`, steht hier der Grund. */
  detail?: string;
  /** Suchbegriffe, die nicht zu lesen sind. */
  keywords?: string[];
  art: { landscape: Landscape } | { icon: IconName };
  first?: PaletteAction;
  second?: PaletteAction;
  /** Schon einmal gespielte Instanz: steht bei leerem Feld da. */
  played?: boolean;
  /** Serverzeile: statt `detail` steht der abgefragte Status da. */
  server?: { instanceId: string; address: string; place?: string };
}

/** „recent“ und „played“ gibt es nur bei leerem Suchfeld. */
type PaletteSectionId = PaletteGroup | "recent" | "played";
export interface PaletteSection {
  id: PaletteSectionId;
  items: PaletteItem[];
}

export type ActiveMove = "down" | "up" | "home" | "end";

/** So viele Treffer zeigt eine Gruppe, und so viele Instanzen stehen bei leerem Feld da. */
const PER_GROUP = 5;

// Güte eines Treffers, kleiner ist besser.
const NAME_START = 0;
const WORD_START = 1;
const IN_NAME = 2;
const ELSEWHERE = 3;
const ABBREVIATION = 4;
/** Kürzere Eingaben gelten nur für den Namen; sonst träfen zwei Buchstaben fast alles. */
const MIN_WIDE_QUERY = 3;

/** Ohne Groß-/Kleinschreibung und Akzente („Über“ → „uber“, „Café“ → „cafe“, „Straße“ → „strasse“). */
export const normalizeText = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ß/g, "ss");

const wordsOf = (query: string) => normalizeText(query).split(/\s+/).filter(Boolean);

/** Kommen die Buchstaben von `word` in dieser Reihenfolge in `text` vor? */
function isSubsequence(word: string, text: string) {
  let at = -1;
  return [...word].every((letter) => (at = text.indexOf(letter, at + 1)) >= 0);
}

/** „pfb“ für „Play Fabric“: nur im Namen und mit dessen erstem Buchstaben, sonst passt zu vieles. */
const abbreviates = (words: string[], name: string) => words[0].startsWith(name.charAt(0)) && words.every((word) => isSubsequence(word, name));

/**
 * Wie gut `item` zur Eingabe passt; null, wenn gar nicht. Jedes getippte Wort muss vorkommen, die Reihenfolge ist egal.
 * Zuletzt zählt die Abkürzung.
 */
export function matchRank(query: string, item: PaletteItem): number | null {
  const words = wordsOf(query);
  if (words.length === 0) return NAME_START;
  const name = normalizeText(item.name);
  const wide = words.join("").length >= MIN_WIDE_QUERY;
  const all = wide ? `${name} ${normalizeText([item.detail, ...(item.keywords ?? [])].join(" "))}` : name;
  if (!words.every((word) => all.includes(word))) {
    return wide && abbreviates(words, name) ? ABBREVIATION : null;
  }
  if (name.startsWith(words[0])) return NAME_START;
  if (name.split(/[\s-]+/).some((part) => part.startsWith(words[0]))) return WORD_START;
  return name.includes(words[0]) ? IN_NAME : ELSEWHERE;
}

const nonEmpty = (sections: PaletteSection[]) => sections.filter((section) => section.items.length > 0);

/** Leeres Suchfeld: zuletzt Benutztes, dann zuletzt Gespieltes; ohne beides die ersten Instanzen. */
function arrangeIdle(items: PaletteItem[], recentIds: readonly string[]): PaletteSection[] {
  const recent = recentIds.flatMap((id) => items.filter((item) => item.id === id));
  const instances = items.filter((item) => item.group === "instances" && !recent.includes(item));
  const known = nonEmpty([
    { id: "recent", items: recent },
    { id: "played", items: instances.filter((item) => item.played).slice(0, PER_GROUP) },
  ]);
  return known.length > 0 ? known : nonEmpty([{ id: "instances", items: instances.slice(0, PER_GROUP) }]);
}

/** Mit Eingabe: je Gruppe die besten Treffer; bei gleicher Güte gewinnt der zuletzt benutzte, dann die Reihenfolge der Quelle. */
function arrangeSearch(items: PaletteItem[], query: string, recentIds: readonly string[]): PaletteSection[] {
  // Unbenutzte hinter allen benutzten.
  const recency = (item: PaletteItem) => {
    const at = recentIds.indexOf(item.id);
    return at === -1 ? recentIds.length : at;
  };
  const hits = items.flatMap((item) => {
    const rank = matchRank(query, item);
    return rank === null ? [] : [{ item, rank }];
  });
  const direct = hits.filter((hit) => hit.rank < ABBREVIATION);
  const best = (direct.length > 0 ? direct : hits)
    .sort((a, b) => a.rank - b.rank || recency(a.item) - recency(b.item))
    .map((hit) => hit.item);
  return nonEmpty(GROUP_ORDER.map((id) => ({ id, items: best.filter((item) => item.group === id).slice(0, PER_GROUP) })));
}

/** Die Abschnitte für die Eingabe; `recentIds` sind die zuletzt benutzten Einträge, neueste zuerst. */
export function arrangeItems(items: PaletteItem[], query: string, recentIds: readonly string[]): PaletteSection[] {
  return wordsOf(query).length === 0 ? arrangeIdle(items, recentIds) : arrangeSearch(items, query, recentIds);
}

export const flattenSections = (sections: PaletteSection[]): PaletteItem[] => sections.flatMap(({ items }) => items);

/** Der erste Eintrag, den Enter ausführen kann; ohne einen den ersten überhaupt (0 bei leerer Liste). */
export function firstRunnableIndex(items: PaletteItem[]): number {
  return Math.max(items.findIndex((item) => item.first), 0);
}

/** Pfeil- und Pos1/Ende-Tasten: Auf und Ab laufen im Kreis, Pos1 und Ende springen an die Enden. */
export function moveActive(index: number, count: number, move: ActiveMove): number {
  if (count === 0) return 0;
  switch (move) {
    case "down":
      return (index + 1) % count;
    case "up":
      return (index - 1 + count) % count;
    case "home":
      return 0;
    case "end":
      return count - 1;
  }
}
