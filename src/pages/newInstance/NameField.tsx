import { useLayoutEffect, useRef } from "react";
import { NAME_MAX_LENGTH } from "@/components/instance";
import { useI18n } from "@/i18n";

/** Schriftstufen des Namens (`data-fit` in app/shell.css), die größte zuerst; „3“ (new.css) gibt es nur hier, weil ein Feld nicht umbricht. */
const STEPS = ["0", "1", "2", "3"];

/** Die größte Stufe, in der der Name in eine Zeile passt. */
function fit(field: HTMLInputElement) {
  for (const step of STEPS) {
    field.dataset.fit = step;
    if (field.scrollWidth <= field.clientWidth) return;
  }
}

/** Der Name an der Stelle und in der Schrift, in der ihn die fertige Instanz trägt. Leer gilt der Vorschlag. */
export function NameField({ value, suggestion, disabled, onChange, onLeave }: {
  value: string; suggestion: string; disabled: boolean; onChange: (name: string) => void; onLeave: () => void;
}) {
  const { t } = useI18n();
  const field = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    const refit = () => field.current && fit(field.current);
    refit();
    window.addEventListener("resize", refit);
    return () => window.removeEventListener("resize", refit);
  }, [value]);
  return (
    <div className="new-name">
      <input
        ref={field} type="text" className="name" value={value} placeholder={suggestion} maxLength={NAME_MAX_LENGTH} spellCheck={false} autoComplete="off"
        aria-label={t("components.instance.nameField")} disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={onLeave}
        // Der Klick, der den Fokus bringt, setzte sonst die Einfügemarke in den eben markierten Vorschlag.
        onMouseDown={(e) => {
          if (document.activeElement === e.currentTarget) return;
          e.preventDefault();
          e.currentTarget.focus();
        }}
      />
    </div>
  );
}
