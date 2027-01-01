// Sprache kommt aus dem i18n-Modul; Intl-Formatierer und Wörter wie „Heute“ hängen an sie.
// Import mit Endung: Dieses Modul lädt auch das plain-node-Prüf-Skript (kein Bundler, der Auflösung macht).
import { currentLanguage, t, type TKey } from "../i18n/core.ts";
import type { Language } from "../i18n/types.ts";
import { DAY, HOUR, MINUTE } from "./time.ts";

/** Ab so vielen Tagen Abstand zeigt `relativeTime` das Datum statt „vor 12 Tagen“. */
const RELATIVE_TIME_MAX_DAYS = 30;
export const MB_PER_GB = 1024;

/** Letzter Teil eines Windows- oder Unix-Pfads. */
export const fileName = (path: string) => path.split(/[\\/]/).pop()!;

/** Ab Laufwerk oder führendem „/“ gehören Leerzeichen zum Ordnernamen („Max Mustermann“), außer hinter einer Dateiendung: Dort geht der Satz weiter. */
const ABSOLUTE_PATH = /(?<!\w)(?:[a-z]:|(?<![^\s„“"'(]))[\\/](?:(?![^\\/]*\.[a-z]\w{1,4}\s)[^\\/:„“"'<>|]*[^\\/:„“"'<>|\s]([\\/])){2,}(?=[^\s\\/])/gi;
const LONG_PATH = /(?:[^\s\\/„“"'(]*([\\/])){3,}(?=[^\s\\/])/g;
/** Kürzt lange Pfade in einer Meldung auf ihren letzten Teil, damit der Grund dahinter noch Platz hat: „…/brigadier-1.3.10.jar (HTTP 404)“. */
export const shortPaths = (message: string) => message.replace(ABSOLUTE_PATH, "…$1").replace(LONG_PATH, "…$1");

const TIME_OPTIONS: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };
const DATE_OPTIONS: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" };
/** Kurzes Datum für knappe Plätze (Kartenunterzeilen): Jahr nur, wenn es nicht das laufende ist. */
const DAY_MONTH_OPTIONS: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short" };

/** Intl-Formatierer sind teuer und hängen an der Sprache: je Sprache einmal bauen und behalten. */
const cache = new Map<Language, {
  date: Intl.DateTimeFormat; dayMonth: Intl.DateTimeFormat; dateTime: Intl.DateTimeFormat;
  time: Intl.DateTimeFormat; relative: Intl.RelativeTimeFormat; relativeShort: Intl.RelativeTimeFormat;
}>();

function formatters() {
  const lang = currentLanguage();
  let f = cache.get(lang);
  if (!f) {
    f = {
      date: new Intl.DateTimeFormat(lang, DATE_OPTIONS),
      dayMonth: new Intl.DateTimeFormat(lang, DAY_MONTH_OPTIONS),
      dateTime: new Intl.DateTimeFormat(lang, { ...DATE_OPTIONS, ...TIME_OPTIONS }),
      time: new Intl.DateTimeFormat(lang, TIME_OPTIONS),
      relative: new Intl.RelativeTimeFormat(lang, { numeric: "auto" }),
      relativeShort: new Intl.RelativeTimeFormat(lang, { numeric: "auto", style: "short" }),
    };
    cache.set(lang, f);
  }
  return f;
}

/** „gerade eben“ unter einer Minute, „vor 2 Stunden“, ab 30 Tagen das Datum; `compact` kürzt beides („vor 2 Std.“, „09. Sept.“) für knappe Plätze. */
export function relativeTime(ms: number | null, compact = false): string {
  if (ms == null) return t("format.neverPlayed");
  const diff = ms - Date.now();
  const abs = Math.abs(diff);
  if (abs < MINUTE) return t("format.justNow");
  const f = formatters();
  const relative = compact ? f.relativeShort : f.relative;
  if (abs < HOUR) return relative.format(Math.round(diff / MINUTE), "minute");
  if (abs < DAY) return relative.format(Math.round(diff / HOUR), "hour");
  if (abs < RELATIVE_TIME_MAX_DAYS * DAY) return relative.format(Math.round(diff / DAY), "day");
  return compact && new Date(ms).getFullYear() === new Date().getFullYear() ? f.dayMonth.format(ms) : formatDate(ms);
}

export function formatDate(ms: number): string {
  return formatters().date.format(ms);
}

/** Datum mit Uhrzeit, z. B. für mehrere Sicherungen am selben Tag. */
export function formatDateTime(ms: number): string {
  return formatters().dateTime.format(ms);
}

/** Uhrzeit eines Zeitpunkts (`ms` seit 1970), z. B. „09:05“; eine Dauer schreibt `formatClock`. */
export function formatTime(ms: number): string {
  return formatters().time.format(ms);
}

/** Beginn des (lokalen) Kalendertags, in dem `ms` liegt. */
export const dayStart = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);

/** „Heute“, „Gestern“, sonst das Datum von `day` (ein Tagesbeginn). Gerundet, weil Tage mit Zeitumstellung 23 oder 25 Stunden haben. */
export function dayLabel(day: number, now = Date.now()): string {
  const ago = Math.round((dayStart(now) - day) / DAY);
  return ago === 0 ? t("format.today") : ago === 1 ? t("format.yesterday") : formatDate(day);
}

/** Spielzeit als „12:04“ oder „1:02:09“. */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s % 60).padStart(2, "0")}`;
}

/** Gesamte Spielzeit kompakt: „unter 1 Min.“, „45 Min.“, „3,5 Std.“, ab 10 Stunden ganze Stunden („37 Std.“). */
export function formatPlaytime(secs: number): string {
  if (secs < 60) return t("format.underAMinute");
  if (secs < 3600) return t("format.minutes", { n: Math.floor(secs / 60) });
  const hours = secs / 3600;
  return t("format.hours", { n: hours.toLocaleString(currentLanguage(), { maximumFractionDigits: hours < 10 ? 1 : 0 }) });
}

const SIZE_UNITS = ["bytes", "kb", "mb", "gb", "tb"] as const;
const BYTES_PER_UNIT = 1024;

/** Dateigröße mit Basis 1024: „850 KB“, „12,4 MB“, „1,2 GB“. */
export function formatSize(bytes: number): string {
  let n = bytes, unit = 0;
  for (; n >= BYTES_PER_UNIT && unit < SIZE_UNITS.length - 1; unit++) n /= BYTES_PER_UNIT;
  const digits = unit && n < 100 ? 1 : 0;
  return `${n.toLocaleString(currentLanguage(), { maximumFractionDigits: digits })} ${t(`format.size.${SIZE_UNITS[unit]}`)}`;
}

/** Tausender mit schmalem Leerzeichen („3 480“), wie im Mockup; das englische Komma bleibt. */
export const formatCount = (n: number) => {
  const lang = currentLanguage();
  const s = n.toLocaleString(lang);
  return lang === "de" ? s.replace(/\./g, " ") : s;
};

/** Downloadzahl kompakt („1,2 Mio.“). */
export const formatDownloads = (n: number) => new Intl.NumberFormat(currentLanguage(), { notation: "compact" }).format(n);

/** Anzahl der Updates: „1 Update“, „3 Updates“. */
export const updatesLabel = (n: number) => t(n === 1 ? "common.updates.one" : "common.updates.other", { n });

/** Was sich geändert hat, als kurze Aufzählung: „1 neu, 6 aktualisiert“; leere Posten fallen weg. */
export const countsLine = (counts: [count: number, key: TKey][]) => counts.filter(([n]) => n > 0).map(([n, key]) => t(key, { n })).join(", ");

export function formatMemory(mb: number | null): string {
  if (mb == null) return t("format.memoryDefault");
  return `${(mb / MB_PER_GB).toLocaleString(currentLanguage(), { maximumFractionDigits: 1 })} GB`;
}

/** Untergrenze des Arbeitsspeichers für Standard und Regler. */
const MEMORY_MIN_MB = 2048;
/** Der automatische Standard wächst auch auf großen PCs nicht über diese Grenze. */
const MEMORY_AUTO_MAX_MB = 8192;
/** Schrittweite, auf die Standard und Obergrenze des Reglers gerundet werden. */
const MEMORY_STEP_MB = 512;
/** So viel bleibt dem System und anderen Programmen, wenn der Regler an seine Obergrenze geht. */
const MEMORY_SYSTEM_RESERVE_MB = 2048;
/** Anteil des PCs, ab dem eine Wahl zu hoch ist: Das System wird knapp. */
const MEMORY_WARN_SHARE = 0.75;
/** Standard, solange der Arbeitsspeicher des PCs unbekannt ist (Abfrage offen oder fehlgeschlagen). */
export const MEMORY_FALLBACK_MB = 4096;
/** Obergrenze des Reglers, solange der Arbeitsspeicher des PCs unbekannt ist. */
export const MEMORY_FALLBACK_MAX_MB = 16384;

const floorToStep = (mb: number) => Math.floor(mb / MEMORY_STEP_MB) * MEMORY_STEP_MB;

/** Standard-Arbeitsspeicher: Hälfte des PCs, auf 512 MB gerundet, zwischen 2 und 8 GB. */
export const autoMemoryMb = (totalMb: number) =>
  Math.min(MEMORY_AUTO_MAX_MB, Math.max(MEMORY_MIN_MB, Math.round(totalMb / MB_PER_GB) * MEMORY_STEP_MB));

/** Obergrenze für den Regler: 2 GB bleiben für das System und andere Programme. */
export const maxMemoryMb = (totalMb: number) => Math.max(MEMORY_MIN_MB, floorToStep(totalMb - MEMORY_SYSTEM_RESERVE_MB));

/** Mehr als drei Viertel des PCs: Das System wird knapp. */
export const memoryTooHigh = (mb: number, totalMb: number) => mb > totalMb * MEMORY_WARN_SHARE;

/** Ab so vielen Mods brauchen Instanzen oft mehr als den Standard. */
const MANY_MODS = 150;
/** Bis so viele Mods nutzt ein großer Heap nichts mehr. */
const FEW_MODS = 30;
/** Darüber bringt Heap bei wenigen Mods nichts. */
const FEW_MODS_USEFUL_GB = 8;

/**
 * Einordnung der Wahl für eine Instanz: `manyMods` (große Packs brauchen oft 8 GB und mehr) oder `fewMods`
 * (mit wenigen Mods bringt mehr als 8 GB selten etwas); sonst keine. Ohne Mod-Anzahl (Standard für alle) kein Urteil.
 */
export function memoryAdvice(gb: number, modCount: number | undefined): "manyMods" | "fewMods" | null {
  if (modCount === undefined) return null;
  if (modCount > MANY_MODS) return "manyMods";
  return modCount <= FEW_MODS && gb > FEW_MODS_USEFUL_GB ? "fewMods" : null;
}
