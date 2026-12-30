import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { useRoving } from "./roving";

/** Der Bogen: die einzige Fläche eines Bildschirms. `enter`: schiebt sich beim ersten Erscheinen herein. */
export function Sheet({ enter = true, className, ...props }: { enter?: boolean } & ComponentProps<"section">) {
  return <section className={cn("sheet", className)} data-enter={enter ? "" : undefined} {...props} />;
}

export type TabItem<V extends string> = { value: V; label: ReactNode };

/** Reiter am oberen Rand des Bogens. Der Inhalt darunter ist ein `TabPanel` mit demselben `id`. */
export function SheetTabs<V extends string>({ id, value, onChange, items, label }: { id: string; value: V; onChange: (value: V) => void; items: TabItem<V>[]; label: string }) {
  const onKeyDown = useRoving<HTMLDivElement>("x");
  return (
    <div role="tablist" aria-label={label} className="tabs" onKeyDown={onKeyDown}>
      {items.map((item) => (
        <button
          key={item.value} type="button" role="tab" id={`${id}-tab-${item.value}`} aria-controls={`${id}-panel`}
          aria-selected={item.value === value} tabIndex={item.value === value ? 0 : -1} onClick={() => onChange(item.value)}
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

/** Hinweiszeile über dem Inhalt: was los ist und was hilft, Aktionen rechts. */
export function Note({ tone, icon, className, children, actions, ...props }: { tone?: "warn" | "bad"; icon?: IconName; actions?: ReactNode } & ComponentProps<"div">) {
  return (
    <div className={cn("note", className)} data-tone={tone} {...props}>
      <Icon name={icon ?? (tone === "bad" ? "error" : tone === "warn" ? "warn" : "info")} />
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
