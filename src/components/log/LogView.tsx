import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "@/i18n";
import { Button, SheetScroll } from "@/ui";
import type { LogEntry } from "./logModel";
import { LogRow } from "./LogRow";

/** So nah am unteren Rand (px) gilt die Ansicht als „unten“ und läuft mit neuen Zeilen mit. */
const FOLLOW_TOLERANCE_PX = 24;

/** Nummer des aktuellen Treffers, wenn man über die Enden hinaus blättert. */
export const hitIndex = (hit: number, count: number) => (count ? ((hit % count) + count) % count : 0);

/** Nur Zeilen mit Treffer bekommen das Muster: sonst rendert jeder Tastendruck tausende Zeilen neu. */
const hasHit = (entry: LogEntry, highlight: RegExp) => [entry.text, ...entry.trace].some((text) => text.search(highlight) >= 0);

type LogViewProps = {
  label: string;
  entries: LogEntry[];
  highlight: RegExp | null;
  /** Gewählter Treffer der Suche; er zählt über die Enden weiter. */
  hit: number;
  /** Zählt jedes Blättern: dann rückt der Treffer in die Mitte. */
  jump: number;
  onHits: (count: number) => void;
  /** Eintrag, zu dem gesprungen wurde; ein neues Objekt springt erneut. */
  found: { id: number } | null;
  /** Steht anstelle der Zeilen, solange es keine gibt. */
  empty: ReactNode;
};

/** Die Ausgabe selbst: läuft mit, solange man unten ist. */
export function LogView({ label, entries, highlight, hit, jump, onHits, found, empty }: LogViewProps) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [follow, setFollow] = useState(true);
  const following = useRef(follow);
  following.current = follow;
  const toEnd = () => void (box.current!.scrollTop = box.current!.scrollHeight);

  useLayoutEffect(() => {
    if (follow) toEnd();
  }, [entries, follow]);
  // Auch wenn darüber etwas erscheint (Befunde eines Absturzes) oder Zeilen erst im Bild ihre wahre Höhe bekommen, bleibt das Ende im Bild.
  const filled = entries.length > 0;
  useEffect(() => {
    const observer = new ResizeObserver(() => following.current && toEnd());
    observer.observe(box.current!);
    if (filled) observer.observe(box.current!.firstElementChild!);
    return () => observer.disconnect();
  }, [filled]);

  // Die Treffer zählt und hebt das Gerenderte hervor; die Zeilen selbst rendern dafür nicht neu.
  useLayoutEffect(() => {
    const marks = box.current!.querySelectorAll("mark");
    marks.forEach((mark, i) => mark.classList.toggle("now", i === hitIndex(hit, marks.length)));
    onHits(marks.length);
  }, [entries, highlight, hit]);
  // Nach dem Mitlaufen, damit der Sprung gewinnt.
  useLayoutEffect(() => {
    if (jump) box.current!.querySelector("mark.now")?.scrollIntoView({ block: "center" });
  }, [jump]);
  useLayoutEffect(() => {
    if (found) box.current!.querySelector(`[data-id="${found.id}"]`)?.scrollIntoView();
  }, [found]);

  return (
    <div className="log-view">
      <SheetScroll
        ref={box}
        className="log-lines"
        tabIndex={0}
        role="log"
        aria-live="off"
        aria-label={label}
        onScroll={(e) => {
          const el = e.currentTarget;
          setFollow(el.scrollHeight - el.scrollTop - el.clientHeight < FOLLOW_TOLERANCE_PX);
        }}
      >
        {entries.length ? (
          <ol>{entries.map((entry) => (
            <LogRow key={entry.id} entry={entry} highlight={highlight && hasHit(entry, highlight) ? highlight : null} found={entry.id === found?.id} />
          ))}</ol>
        ) : empty}
      </SheetScroll>
      {!follow && (
        <Button
          look="strong"
          icon="down"
          className="log-to-end"
          onClick={() => {
            setFollow(true);
            box.current!.focus({ preventScroll: true });
          }}
        >
          {t("components.log.scrollDown")}
        </Button>
      )}
    </div>
  );
}
