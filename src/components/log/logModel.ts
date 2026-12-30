// Rohzeilen des Spiels als Einträge: Zeit, Stufe, Meldung und darunter die Folgezeilen eines Stacktraces.
import type { LogLine } from "@/store/game";

export type LogLevel = "info" | "warn" | "error";
export type LogEntry = {
  /** Nummer der ersten Zeile. */
  id: number;
  time: string;
  level: LogLevel;
  /** „Render thread/WARN“, wenn die Zeile es nennt; steht nicht in der Meldung, die Stufe zeigt schon das Zeichen. */
  source: string | null;
  text: string;
  trace: string[];
};

/** „[12:34:56]“, „[6:22:12 PM]“, „[27Sep2026 12:34:56.123]“. */
const STAMP = /^\[(?:\d{1,2}[A-Za-z]{3}\d{4} )?(\d{1,2}:\d{2}:\d{2})(?:\.\d+)?( [AP]M)?\]\s*/;
const SOURCE = /^\[([^\]]*\/(?:TRACE|DEBUG|INFO|WARN|ERROR|FATAL))\]:?\s*/;
const EXCEPTION = /^(?:[\w$]+\.)+[\w$]*(?:Exception|Error|Throwable)\b/;
const INDENTED = /^(?:\s|Caused by:|Suppressed:)/;
const RANK: Record<LogLevel, number> = { info: 0, warn: 1, error: 2 };

function parseLine({ line, tone }: LogLine) {
  const stamp = STAMP.exec(line);
  let text = stamp ? line.slice(stamp[0].length) : line;
  const source = SOURCE.exec(text);
  if (source) text = text.slice(source[0].length);
  const level: LogLevel = tone === "normal" ? "info" : tone;
  return { time: stamp && stamp[1] + (stamp[2] ?? ""), source: source?.[1] ?? null, text, level };
}

/** Gehört die Zeile noch zum Eintrag davor? Nie mit eigener Zeit und nie, wenn sie schwerer wiegt als er. */
function continues(line: ReturnType<typeof parseLine>, entry: LogEntry) {
  if (line.time) return false;
  // Der Launcher setzt aus Mojangs XML auch vor die erste Zeile eines Stacktraces Thread und Stufe.
  if (line.source) return line.source === entry.source && EXCEPTION.test(line.text);
  return (INDENTED.test(line.text) || EXCEPTION.test(line.text)) && RANK[line.level] <= RANK[entry.level];
}

/** Live-Zeilen des Spiels tragen keine Zeit; dann zählt, wann sie ankamen. */
const clockOf = (at: number | undefined) => (at === undefined ? "" : new Date(at).toTimeString().slice(0, 8));

export function buildEntries(lines: LogLine[]): LogEntry[] {
  const entries: LogEntry[] = [];
  for (const raw of lines) {
    const line = parseLine(raw);
    if (!line.text.trim()) continue;
    const last = entries.at(-1);
    // Den ersten Einzug ersetzt die Darstellung; tiefere Ebenen (Mod-Listen) bleiben.
    if (last && continues(line, last)) last.trace.push(line.text.replace(/^\t/, ""));
    else entries.push({ id: raw.id, time: line.time ?? clockOf(raw.at), level: line.level, source: line.source, text: line.text, trace: [] });
  }
  return entries;
}

/** Der erste Eintrag, in dem einer der Auszüge aus dem Absturzbericht steht. */
export function findEntry(entries: LogEntry[], excerpts: string[]): LogEntry | undefined {
  const needles = excerpts.map((excerpt) => excerpt.trim()).filter(Boolean);
  return entries.find((entry) => needles.some((needle) => [entry.text, ...entry.trace].some((line) => line.includes(needle))));
}

/** Suchtext als Muster mit einer Gruppe: `split` liefert dann Text und Treffer im Wechsel. */
export const searchPattern = (query: string) =>
  query ? new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi") : null;
