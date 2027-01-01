import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PlainButton } from "./Button";
import { Icon } from "./Icon";
import { Tip } from "./Tooltip";
import type { IconName } from "./icons";
import { useRoving } from "./roving";

// `onClick` darf `onChange` nicht verdrängen: Ein umschließendes `Tip` reicht seines durch.

/** Schalter: wirkt sofort. Die sichtbare Beschriftung steht in der Zeile, `label` ist der Name für Vorleser. */
export function Switch({ checked, onChange, label, className, onClick, ...props }: { checked: boolean; onChange: (on: boolean) => void; label: string } & Omit<ComponentProps<"button">, "onChange">) {
  return <PlainButton role="switch" aria-checked={checked} aria-label={label} className={cn("switch", className)} {...props} onClick={(e) => { onClick?.(e); onChange(!checked); }} />;
}

/** Nur das Zeichen des Kästchens, wenn eine ganze Zeile (`role="checkbox"` oder `"radio"`) anklickbar ist. */
export function CheckMark() {
  return <span className="check"><Icon name="check" size={16} /></span>;
}

/** Ohne `label` steht nur das Symbol da; `ariaLabel` ist dann Name und Tooltip. */
type SegmentItem<V extends string> = { value: V; label?: ReactNode; icon?: IconName; disabled?: boolean; ariaLabel?: string };

/** Umschalter für zwei bis vier kurze Möglichkeiten. */
export function Segments<V extends string>({ value, onChange, items, label, className }: { value: V; onChange: (value: V) => void; items: SegmentItem<V>[]; label: string; className?: string }) {
  const onKeyDown = useRoving<HTMLDivElement>("xy");
  return (
    <div role="radiogroup" aria-label={label} className={cn("seg", className)} onKeyDown={onKeyDown}>
      {items.map((item) => (
        <Tip key={item.value} label={item.label ? null : item.ariaLabel}>
          <button
            type="button" role="radio" aria-checked={item.value === value} aria-label={item.ariaLabel}
            tabIndex={item.value === value ? 0 : -1} disabled={item.disabled} onClick={() => onChange(item.value)}
          >
            {item.icon && <Icon name={item.icon} size={18} />}
            {item.label}
          </button>
        </Tip>
      ))}
    </div>
  );
}

/** Gruppe einer Einfachauswahl; Pfeiltasten wandern und wählen zugleich. */
export function ChoiceGroup({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const onKeyDown = useRoving<HTMLDivElement>("xy");
  return <div role="radiogroup" aria-label={label} className={className} onKeyDown={onKeyDown}>{children}</div>;
}

/** Zeile einer Einfachauswahl: gewählt = Fläche und Haken rechts. `stop`: Tab-Halt der Gruppe, solange nichts gewählt ist. */
export function ChoiceRow({ checked, stop = checked, className, children, ...props }: { checked: boolean; stop?: boolean } & ComponentProps<"button">) {
  return (
    <PlainButton role="radio" aria-checked={checked} tabIndex={stop ? 0 : -1} className={cn("row choice", className)} {...props}>
      {children}
      <CheckMark />
    </PlainButton>
  );
}

/** Regler mit dem Wert daneben; `format` schreibt ihn aus („6 GB“). `onCommit` kommt einmal beim Loslassen. */
export function Slider({ value, onChange, onCommit, format, label, className, ...props }: {
  value: number; onChange: (value: number) => void; onCommit?: (value: number) => void; format: (value: number) => string; label: string;
} & Omit<ComponentProps<"input">, "value" | "onChange" | "type">) {
  const commit = onCommit && ((e: { currentTarget: HTMLInputElement }) => onCommit(Number(e.currentTarget.value)));
  return (
    <span className={cn("range", className)}>
      <input type="range" value={value} aria-label={label} aria-valuetext={format(value)} onChange={(e) => onChange(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} {...props} />
      <output>{format(value)}</output>
    </span>
  );
}
