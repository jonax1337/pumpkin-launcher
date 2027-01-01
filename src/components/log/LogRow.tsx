import { Fragment, memo, type ReactNode } from "react";
import { useI18n } from "@/i18n";
import { Icon } from "@/ui";
import { cn } from "@/lib/utils";
import type { LogEntry } from "./logModel";

/** Klassennamen brechen an ihren Punkten und vor der Klammer. */
const BREAKS = /(?<=\.)(?=\w)|(?=\()/;
const breakable = (text: string): ReactNode => text.split(BREAKS).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>);
const whole = (text: string): ReactNode => text;

/** Text mit markierten Treffern; `render` setzt die Teile dazwischen. */
function marked(text: string, highlight: RegExp | null, render: (part: string) => ReactNode = whole): ReactNode {
  if (!highlight) return render(text);
  return text.split(highlight).map((part, i) => (i % 2 ? <mark key={i}>{render(part)}</mark> : <Fragment key={i}>{render(part)}</Fragment>));
}

type LogRowProps = { entry: LogEntry; highlight: RegExp | null; found: boolean };

/** Ein Eintrag wird aus seinen Zeilen neu gerechnet, ändert sich aber nur, wenn welche dazukommen. */
const unchanged = (a: LogRowProps, b: LogRowProps) =>
  a.entry.id === b.entry.id && a.entry.trace.length === b.entry.trace.length && a.highlight === b.highlight && a.found === b.found;

export const LogRow = memo(function LogRow({ entry, highlight, found }: LogRowProps) {
  const { t } = useI18n();
  return (
    <li data-id={entry.id} data-level={entry.level} className={cn(found && "found")}>
      <time>{entry.time}</time>
      <i>
        {entry.level !== "info" && (
          <span role="img" aria-label={t(entry.level === "warn" ? "log.warning" : "common.error")}><Icon name={entry.level} size={16} /></span>
        )}
      </i>
      <p>
        {marked(entry.text, highlight)}
        {entry.trace.map((line, i) => <span key={i}>{marked(line, highlight, breakable)}</span>)}
      </p>
    </li>
  );
}, unchanged);
