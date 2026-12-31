import { useLayoutEffect, useRef } from "react";
import { NAME_MAX_LENGTH } from "@/components/instance";
import { useI18n } from "@/i18n";

/** Die Stufen des Namens wie in `InstanceName` (PlayBlock.tsx): eine Zeile groß, sonst zwei Zeilen mittel, sonst klein. */
const STEPS = [{ step: "0", lines: 1 }, { step: "1", lines: 2 }, { step: "2", lines: 2 }];
/** Mehr zeigt ein Name auch auf seiner Instanz nicht; der Rest rollt beim Tippen mit. */
const MOST_LINES = 2;

/** Die größte Stufe ab `from`, in der der Name Platz hat; das Feld wird so hoch wie er. */
function fit(field: HTMLTextAreaElement, from?: string) {
  // Beim Messen bricht kein Wort: Ein zu langes Wort soll kleiner werden, nicht geteilt.
  field.style.overflowWrap = "normal";
  field.style.height = "0";
  for (const { step, lines } of STEPS.slice(Math.max(0, STEPS.findIndex((other) => other.step === from)))) {
    field.dataset.fit = step;
    const height = field.scrollHeight / parseFloat(getComputedStyle(field).lineHeight);
    if (Math.round(height) <= lines && field.scrollWidth <= field.clientWidth) break;
  }
  field.style.overflowWrap = "";
  const style = getComputedStyle(field);
  const most = MOST_LINES * parseFloat(style.lineHeight) + parseFloat(style.paddingBottom);
  field.style.height = `${Math.min(field.scrollHeight, most)}px`;
  const box = field.parentElement!;
  box.dataset.fit = field.dataset.fit;
  box.toggleAttribute("data-clipped", field.scrollHeight > Math.ceil(most) + 1);
}

/** Der Name an der Stelle und in der Schrift, in der ihn die fertige Instanz trägt. Leer gilt der Vorschlag. */
export function NameField({ value, suggestion, disabled, onChange, onLeave }: {
  value: string; suggestion: string; disabled: boolean; onChange: (name: string) => void; onLeave: () => void;
}) {
  const { t } = useI18n();
  const field = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const area = field.current;
    if (!area) return;
    // Beim Tippen wird die Schrift nur kleiner: Sonst spränge sie mit jedem Löschen und Schreiben hin und her.
    fit(area, document.activeElement === area ? area.dataset.fit : undefined);
    const refit = () => fit(area);
    window.addEventListener("resize", refit);
    return () => window.removeEventListener("resize", refit);
  }, [value, suggestion]);
  return (
    <div className="new-name">
      <textarea
        ref={field} rows={1} className="name" value={value} placeholder={suggestion} maxLength={NAME_MAX_LENGTH} spellCheck={false} autoComplete="off"
        aria-label={t("components.instance.nameField")} disabled={disabled}
        // Ein Name hat keine Zeilen, auch nicht aus der Zwischenablage.
        onChange={(e) => onChange(e.target.value.replace(/[\r\n]+/g, " "))}
        onFocus={(e) => e.target.select()}
        onKeyDown={(e) => {
          // Enter schließt die Eingabe ab, ebenso Escape; erst das nächste Escape geht einen Schritt zurück.
          if ((e.key !== "Enter" && e.key !== "Escape") || e.nativeEvent.isComposing) return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
        onBlur={(e) => {
          fit(e.target);
          e.target.scrollTop = 0;
          onLeave();
        }}
        // Der Klick, der den Fokus bringt, setzte sonst die Einfügemarke in den eben markierten Vorschlag.
        onMouseDown={(e) => {
          if (document.activeElement === e.currentTarget) return;
          e.preventDefault();
          e.currentTarget.focus();
        }}
      />
      {/* Ein Feld kürzt nicht mit „…“: Ruht es und passt der Name nicht, steht er so darüber wie auf seiner Instanz. */}
      <div className="name" aria-hidden="true">{value}</div>
    </div>
  );
}
