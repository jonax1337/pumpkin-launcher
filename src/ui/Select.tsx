import type { ReactNode } from "react";
import { Select as S } from "radix-ui";
import { useI18n } from "@/i18n";
import { cn } from "@/lib/utils";
import { PlainButton } from "./Button";
import { Icon } from "./Icon";

export type SelectOption<V extends string = string> = { value: V; label: string; disabled?: boolean };

/**
 * Auswahl als Knopf mit Wert und Pfeil (Radix Select: Tastatur, Tippsuche). `label` steht leise vor dem Wert und fällt im schmalen
 * Bogen weg; `ariaLabel` allein, wenn die Zeile schon beschriftet ist.
 */
export function Select<V extends string>({ value, onChange, options, label, ariaLabel, placeholder, disabled, className }: {
  value: V; onChange: (value: V) => void; options: SelectOption<V>[]; label?: string; ariaLabel?: string; placeholder?: string; disabled?: boolean; className?: string;
}) {
  const { t } = useI18n();
  // Radix verbietet leere Werte: „“ gilt als „nichts gewählt“.
  const items = options.filter((o) => o.value !== "");
  return (
    <S.Root value={value} onValueChange={(next) => onChange(next as V)} disabled={disabled || !items.length}>
      <S.Trigger className={cn("pick", className)} aria-label={ariaLabel ?? label}>
        {label && <span>{label}</span>}
        <b className="ell font-semibold"><S.Value placeholder={placeholder ?? t("ui.select.placeholder")} /></b>
        <Icon name="down" size={18} className="ml-auto" />
      </S.Trigger>
      <S.Portal>
        <S.Content className="menu" position="popper" sideOffset={6} collisionPadding={8} align="end" style={{ minWidth: "max(var(--radix-select-trigger-width), 180px)" }}>
          <S.Viewport>
            {items.map((o) => (
              <S.Item key={o.value} value={o.value} disabled={o.disabled} className="menu-item">
                <S.ItemText>{o.label}</S.ItemText>
                <S.ItemIndicator className="ml-auto pl-3"><Icon name="check" size={18} /></S.ItemIndicator>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}

/** Aussehen der Auswahl als Auslöser eines Menüs oder einer eigenen Liste. */
export function PickButton({ label, value, className, ...props }: { label?: string; value: ReactNode } & Omit<React.ComponentProps<"button">, "value">) {
  return (
    <PlainButton className={cn("pick", className)} {...props}>
      {label && <span>{label}</span>}
      <b className="ell font-semibold">{value}</b>
      <Icon name="down" size={18} className="ml-auto" />
    </PlainButton>
  );
}
