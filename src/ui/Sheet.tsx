import { useLayoutEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { useRoving } from "./roving";

/** Der Bogen der Seite, die gerade gegangen ist, und wo er dabei stand; nur bis die neue Seite im selben Zug aufgebaut ist. */
let gone: { sheet: HTMLElement; left: number; width: number; scrolled: [HTMLElement, number][] } | null = null;

function remember(sheet: HTMLElement) {
  const { left, width } = sheet.getBoundingClientRect();
  const scrolled = [...sheet.querySelectorAll<HTMLElement>(".scroll")].map((el): [HTMLElement, number] => [el, el.scrollTop]);
  const last = { sheet, left, width, scrolled };
  gone = last;
  queueMicrotask(() => gone === last && (gone = null));
}

/** Schiebt einen Bogen zwischen `from` (Abstand zu seinem Platz in px) und dort: hinein (`enter`) oder ganz hinaus (`leave`). */
function slide(sheet: HTMLElement, way: "enter" | "leave", from: number) {
  sheet.style.setProperty("--from", `${from}px`);
  sheet.dataset[way] = "";
}

/** Der Bogen: die einzige Fläche eines Bildschirms. Er kommt von rechts herein; lag vorher schon einer, rückt er von dessen Kante an seine. */
export function Sheet({ className, ...props }: Omit<ComponentProps<"section">, "ref">) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const sheet = ref.current!;
    const from = (gone?.left ?? innerWidth) - sheet.getBoundingClientRect().left;
    gone = null;
    if (from !== 0) slide(sheet, "enter", from);
    return () => remember(sheet);
  }, []);
  // `ref` zuletzt: Das Kontextmenü um den Bogen reicht ein leeres mit herein.
  return <section className={cn("sheet", className)} {...props} ref={ref} />;
}

/** Auf Seiten ohne Bogen: Der der vorigen Seite gleitet mit seinem Inhalt hinaus, von da, wo er gerade stand. Zum Ansehen, nicht zum Bedienen. */
export function LeavingSheet() {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!gone) return;
    const { sheet, left, width, scrolled } = gone;
    // React hat das Element schon abgegeben; hier hängt es nur noch als Bild seiner selbst.
    sheet.style.width = `${width}px`;
    delete sheet.dataset.enter;
    slide(sheet, "leave", left - (innerWidth - width));
    host.current!.append(sheet);
    scrolled.forEach(([el, top]) => void (el.scrollTop = top));
    // Ohne Bewegung gibt es nichts zu zeigen.
    if (getComputedStyle(sheet).animationName === "none") return sheet.remove();
    sheet.addEventListener("animationend", (e) => e.target === sheet && sheet.remove());
    return () => {
      // Geht es weiter, bevor er draußen ist, übernimmt der nächste ab hier.
      if (sheet.isConnected) remember(sheet);
      sheet.remove();
    };
  }, []);
  return <div ref={host} className="leaving" aria-hidden inert />;
}

/** `onPoint`: jemand zeigt auf den Reiter; Gelegenheit, seinen Inhalt schon zu lesen. */
export type TabItem<V extends string> = { value: V; label: ReactNode; onPoint?: () => void };

/** Reiter am oberen Rand des Bogens. Der Inhalt darunter ist ein `TabPanel` mit demselben `id`. */
export function SheetTabs<V extends string>({ id, value, onChange, items, label }: { id: string; value: V; onChange: (value: V) => void; items: TabItem<V>[]; label: string }) {
  const onKeyDown = useRoving<HTMLDivElement>("x");
  return (
    <div role="tablist" aria-label={label} className="tabs" onKeyDown={onKeyDown}>
      {items.map((item) => (
        <button
          key={item.value} type="button" role="tab" id={`${id}-tab-${item.value}`} aria-controls={`${id}-panel`}
          aria-selected={item.value === value} tabIndex={item.value === value ? 0 : -1} onPointerEnter={item.onPoint} onClick={() => onChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function TabPanel({ id, value, className, ...props }: { id: string; value: string } & ComponentProps<"div">) {
  return <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${value}`} className={cn("flex min-h-0 flex-1 flex-col", className)} {...props} />;
}

/** Werkzeugzeile: Suche, Filter, Aktion. Wörter mit Klasse `word` fallen im schmalen Bogen weg. */
export const SheetHead = ({ className, ...props }: ComponentProps<"div">) => <div className={cn("head", className)} {...props} />;

/** Scrollender Inhalt; `dense` für Zeilen mit 44 statt 54 px. */
export const SheetScroll = ({ dense, className, ...props }: { dense?: boolean } & ComponentProps<"div">) => <div className={cn("scroll", dense && "dense", className)} {...props} />;

export const SheetFoot = ({ className, ...props }: ComponentProps<"div">) => <div className={cn("foot", className)} {...props} />;

/** Hinweiszeile über dem Inhalt: was los ist und was hilft, Aktionen rechts. `picture` steht anstelle des Symbols. */
export function Note({ tone, icon, picture, className, children, actions, ...props }: { tone?: "warn" | "bad"; icon?: IconName; picture?: ReactNode; actions?: ReactNode } & ComponentProps<"div">) {
  return (
    <div className={cn("note", className)} data-tone={tone} {...props}>
      {picture ?? <Icon name={icon ?? (tone === "bad" ? "error" : tone === "warn" ? "warn" : "info")} />}
      <p>{children}</p>
      {actions}
    </div>
  );
}

/** Zwischenüberschrift mit Anzahl und leisen Knöpfen am Ende der Zeile. */
export function Part({ title, count, end, id }: { title: ReactNode; count?: ReactNode; end?: ReactNode; id?: string }) {
  return (
    <div className="part">
      <h2 id={id}>{title}</h2>
      {count !== undefined && <span className="count">{count}</span>}
      {end && <div className="end">{end}</div>}
    </div>
  );
}

/** Zeile einer Liste. `off`: ausgeschaltet, tritt zurück. Text gehört in `RowText`. */
export const Row = ({ off, className, ...props }: { off?: boolean } & ComponentProps<"div">) => <div className={cn("row", className)} data-off={off ? "" : undefined} {...props} />;

/** Name und leise zweite Zeile; füllt den freien Platz der Zeile. */
export function RowText({ title, sub, className }: { title: ReactNode; sub?: ReactNode; className?: string }) {
  return <div className={cn("main", className)}><b>{title}</b>{sub != null && sub !== false && sub !== "" && <small>{sub}</small>}</div>;
}

/** Einstellungszeile: links Name und, nur wenn nötig, ein Hinweis, rechts das Bedienelement. */
export function Option({ label, hint, className, children, ...props }: { label: ReactNode; hint?: ReactNode } & ComponentProps<"div">) {
  return (
    <div className={cn("opt", className)} {...props}>
      <div className="min-w-0"><b>{label}</b>{hint && <small>{hint}</small>}</div>
      <div className="control">{children}</div>
    </div>
  );
}

/** Leerer Zustand: was hier hingehört und der erste Schritt. */
export function Empty({ title, children, action, className }: { title: ReactNode; children?: ReactNode; action?: ReactNode; className?: string }) {
  return <div className={cn("empty", className)}><h2>{title}</h2>{children && <p>{children}</p>}{action}</div>;
}

/** Zustand in Wort und Symbol, nie nur in Farbe. */
export function Flag({ tone, icon, children, className }: { tone?: "warn" | "bad"; icon?: IconName; children: ReactNode; className?: string }) {
  return <span className={cn("flag", className)} data-tone={tone}>{icon && <Icon name={icon} size={16} />}{children}</span>;
}

/** Fortschritt in Prozent; ohne `value` ist die Dauer unbekannt. */
export function Progress({ value, label, className }: { value?: number; label: string; className?: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className={cn("progress", className)} data-open={value === undefined ? "" : undefined}>
      <i style={value === undefined ? undefined : { width: `${value}%` }} />
    </div>
  );
}

/** Platzhalter beim Laden; Maße per `className`. */
export const Skel = ({ className }: { className?: string }) => <span aria-hidden="true" className={cn("skel block", className)} />;

/** Schmale Spalte im Raum für die Aufteilung `wide` (Einstellungen, Entdecken). */
export const Column = ({ className, ...props }: ComponentProps<"div">) => <div className={cn("column", className)} {...props} />;
