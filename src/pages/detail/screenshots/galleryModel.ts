// Aufteilung der Bilderseite: nach Tagen, je Tag Reihen verschiedener Breite, alle bündig.
// Import mit Endung: Dieses Modul lädt auch das plain-node-Prüf-Skript.
import { currentLanguage, t } from "../../../i18n/core.ts";
import { dayStart } from "../../../lib/format.ts";
import { DAY } from "../../../lib/time.ts";

type RowKind = "one" | "two" | "three" | "side3" | "side4";
export type Row<T> = { kind: RowKind; shots: T[] };
/** Ein Abschnitt: ein Tag mit seinen Reihen oder zwei Tage mit je einem Bild nebeneinander. */
export type Part<T> = { days: number[]; rows: Row<T>[] };

/** Die erste Reihe nimmt, was sich nicht durch drei teilt: ein großes Bild mit zwei oder drei daneben oder zwei Hälften. */
function rowsOf<T>(shots: T[]): Row<T>[] {
  if (shots.length === 1) return [{ kind: "one", shots }];
  const first = [3, 4, 2][shots.length % 3];
  const rows: Row<T>[] = [{ kind: first === 2 ? "two" : first === 3 ? "side3" : "side4", shots: shots.slice(0, first) }];
  for (let i = first; i < shots.length; i += 3) rows.push({ kind: "three", shots: shots.slice(i, i + 3) });
  return rows;
}

/** Bilder je Kalendertag; die Liste kommt neueste zuerst, die Map behält diese Reihenfolge. */
function byDay<T extends { takenAt: number }>(shots: T[]) {
  const days = new Map<number, T[]>();
  for (const shot of shots) {
    const day = dayStart(shot.takenAt);
    const group = days.get(day);
    if (group) group.push(shot);
    else days.set(day, [shot]);
  }
  return [...days];
}

export function galleryParts<T extends { takenAt: number }>(shots: T[]): Part<T>[] {
  const days = byDay(shots);
  const parts: Part<T>[] = [];
  for (let i = 0; i < days.length; i++) {
    const [day, first] = days[i];
    const next = days[i + 1];
    if (first.length === 1 && next?.[1].length === 1) {
      parts.push({ days: [day, next[0]], rows: [{ kind: "two", shots: [...first, ...next[1]] }] });
      i++;
    } else parts.push({ days: [day], rows: rowsOf(first) });
  }
  return parts;
}

/** „Heute“, „Gestern“, sonst „27. Dezember“; das Jahr nur, wenn es nicht das laufende ist. */
export function dayName(day: number, now = Date.now()): string {
  // Gerundet, weil Tage mit Zeitumstellung 23 oder 25 Stunden haben.
  const ago = Math.round((dayStart(now) - dayStart(day)) / DAY);
  if (ago === 0) return t("format.today");
  if (ago === 1) return t("format.yesterday");
  const year = new Date(day).getFullYear() === new Date(now).getFullYear() ? undefined : "numeric";
  return new Intl.DateTimeFormat(currentLanguage(), { day: "numeric", month: "long", year }).format(day);
}

/**
 * Auswahl nach einem Klick auf `name`: an- oder abwählen; mit Umschalt kommt alles zwischen dem letzten Klick (`last`)
 * und diesem dazu. `names` ist die Reihenfolge auf der Seite.
 */
export function pickShot(picked: ReadonlySet<string>, names: string[], name: string, last: string | null, range: boolean): Set<string> {
  const next = new Set(picked);
  const from = last === null ? -1 : names.indexOf(last);
  const to = names.indexOf(name);
  if (range && from >= 0) for (const between of names.slice(Math.min(from, to), Math.max(from, to) + 1)) next.add(between);
  else if (!next.delete(name)) next.add(name);
  return next;
}
