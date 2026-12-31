import { useId, type ComponentProps, type ReactNode } from "react";
import { useI18n } from "@/i18n";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { IconButton } from "./Button";

type FieldFrame = { icon?: IconName; end?: ReactNode; className?: string };

/** Einzeiliges Feld. Braucht einen Namen: `aria-label` oder ein `LabeledField` darum. */
export function TextField({ icon, end, className, type = "text", ...props }: FieldFrame & ComponentProps<"input">) {
  return (
    <label className={cn("field", className)}>
      {icon && <Icon name={icon} />}
      <input type={type} spellCheck={false} autoComplete="off" {...props} />
      {end}
    </label>
  );
}

/** Suchfeld mit Löschknopf; Escape leert es, im leeren Feld gibt es den Fokus ab und die Taste gehört wieder der Seite („Zurück“). */
export function SearchField({ value, onChange, label, className, ...props }: { value: string; onChange: (value: string) => void; label: string } & Omit<ComponentProps<"input">, "value" | "onChange">) {
  const { t } = useI18n();
  return (
    <TextField
      icon="search" type="search" className={className} value={value} aria-label={label} placeholder={label}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        // Den Fokus ablegen, bevor das Fenster die Taste sieht: In einem Feld nähme es sie nicht.
        if (!value) return e.currentTarget.blur();
        e.preventDefault();
        e.stopPropagation();
        onChange("");
      }}
      end={value ? <IconButton icon="close" iconSize={18} label={t("ui.search.clear")} tip={false} className="-mr-3" onClick={() => onChange("")} /> : undefined}
      {...props}
    />
  );
}

export function TextArea({ className, rows = 4, ...props }: ComponentProps<"textarea">) {
  return <label className={cn("field", className)}><textarea rows={rows} {...props} /></label>;
}

/** Sichtbare Beschriftung über einem Feld, darunter Hinweis oder Fehler; `children` bekommt die Attribute des Felds. */
export function LabeledField({ label, hint, error, className, children }: {
  label: ReactNode; hint?: ReactNode; error?: ReactNode; className?: string;
  children: (field: { id: string; "aria-describedby"?: string; "aria-invalid"?: true }) => ReactNode;
}) {
  const id = useId();
  const noteId = id + "-note";
  const note = error || hint;
  return (
    <div className={className}>
      <label className="label" htmlFor={id}>{label}</label>
      {children({ id, "aria-describedby": note ? noteId : undefined, "aria-invalid": error ? true : undefined })}
      {error ? <p id={noteId} className="error" role="alert"><Icon name="error" size={16} />{error}</p> : hint ? <p id={noteId} className="sub mt-1.5">{hint}</p> : null}
    </div>
  );
}
