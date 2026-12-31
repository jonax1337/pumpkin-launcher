// Sortierung und Suche der Inhaltsliste. Reine Funktionen ohne Abhängigkeit zur Oberfläche (Prüf-Skript: contentList.check.mjs).
import type { Mod } from "./types";

/** `urgent`: Hinweise, dann Updates, dahinter der Rest mit Abhängigkeiten hinter ihrem Nutzer. */
export type ContentSort = "urgent" | "name" | "added" | "off" | "size";

/** Das erste ist die Vorgabe. */
export const CONTENT_SORTS = ["urgent", "name", "added", "off", "size"] as const satisfies readonly ContentSort[];

interface SortContext {
  titleOf: (mod: Mod) => string;
  /** Dateigröße; Einträge ohne kommen ans Ende. */
  sizeOf: (mod: Mod) => number | undefined;
  /** Kleiner = dringender: Hinweis, Update, nichts zu tun. */
  urgencyOf: (mod: Mod) => number;
  isOn: (mod: Mod) => boolean;
  /** Platz in der Inhaltsliste; Neues hängt das Backend hinten an. */
  placeOf: (mod: Mod) => number;
  language: string;
}

/** Trifft der Name oder der Dateiname? Die Endung zählt nicht: jede Mod hieße sonst „jar“. `needle` ist kleingeschrieben. */
export const matchesSearch = (title: string, fileName: string, needle: string) =>
  `${title}\n${fileName.replace(/\.(jar|zip)$/i, "")}`.toLowerCase().includes(needle);

/** Ohne Groß- und Kleinschreibung, Zahlen als Zahlen („Mod 2“ vor „Mod 10“). */
const byName = (language: string) => new Intl.Collator(language, { numeric: true, sensitivity: "base" }).compare;

/** Zeilen nach `sort`; bei Gleichstand bleibt die Reihenfolge der Eingabe. */
export function sortRows<T extends { mod: Mod }>(rows: T[], sort: ContentSort, { titleOf, sizeOf, urgencyOf, isOn, placeOf, language }: SortContext): T[] {
  const name = byName(language);
  const compare: Record<ContentSort, (a: Mod, b: Mod) => number> = {
    urgent: (a, b) => urgencyOf(a) - urgencyOf(b),
    name: (a, b) => name(titleOf(a), titleOf(b)),
    added: (a, b) => placeOf(b) - placeOf(a),
    off: (a, b) => Number(isOn(a)) - Number(isOn(b)),
    size: (a, b) => (sizeOf(b) ?? -1) - (sizeOf(a) ?? -1),
  };
  return [...rows].sort((a, b) => compare[sort](a.mod, b.mod));
}
