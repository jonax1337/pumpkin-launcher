import { useImperativeHandle, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Link, type LinkProps } from "react-router";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { Tip } from "./Tooltip";

/** `strong` ist die Hauptaktion (höchstens eine je Bildschirm), `bare` ohne Fläche. Das Orange gehört allein dem Spielen-Block. */
export type ButtonLook = { look?: "plain" | "strong" | "bare"; bad?: boolean; icon?: IconName; iconSize?: number };

const buttonClass = ({ look, bad }: ButtonLook, className?: string) =>
  cn("btn", look === "strong" && "strong", look === "bare" && "bare", bad && "bad", className);

/**
 * Grundlage aller Knöpfe. Sperrt sich ein Knopf, während er den Fokus hat (seine eigene Aktion läuft), bleibt er mit `aria-disabled`
 * erreichbar (`data-locked`: sieht gesperrt aus) und tut nur nichts mehr: Ein echtes `disabled` nähme ihm den Fokus, und die Tastatur begänne wieder am Seitenanfang.
 */
export function PlainButton({ disabled, type = "button", ref, onBlur, ...props }: ComponentProps<"button">) {
  const own = useRef<HTMLButtonElement>(null);
  const [focused, setFocused] = useState(false);
  // Mit fester Liste: Sonst riefe jedes Neuzeichnen einen Ref-Callback auf und die Versionsliste spränge zurück.
  useImperativeHandle(ref, () => own.current!, []);
  useLayoutEffect(() => {
    if (disabled && document.activeElement === own.current) setFocused(true);
  }, [disabled]);
  const waiting = disabled && focused;
  return (
    <button
      ref={own} type={type} disabled={disabled && !focused}
      onBlur={(e) => {
        // Verliert nur das Fenster den Fokus, bleibt der Knopf das aktive Element und darf sich nicht wirklich sperren.
        if (document.activeElement !== e.currentTarget) setFocused(false);
        onBlur?.(e);
      }}
      {...props}
      {...(waiting && { "aria-disabled": true, "data-locked": "", onClick: (e) => e.preventDefault(), onPointerDown: undefined, onKeyDown: undefined })}
    />
  );
}

export function Button({ look, bad, icon, iconSize, className, children, ...props }: ButtonLook & ComponentProps<"button">) {
  return (
    <PlainButton className={buttonClass({ look, bad }, className)} {...props}>
      {icon && <Icon name={icon} size={iconSize} />}
      {children}
    </PlainButton>
  );
}

/** Knopf, der auf eine andere Seite führt. */
export function ButtonLink({ look, bad, icon, iconSize, className, children, ...props }: ButtonLook & LinkProps) {
  return (
    <Link className={buttonClass({ look, bad }, className)} {...props}>
      {icon && <Icon name={icon} size={iconSize} />}
      {children}
    </Link>
  );
}

/** Quadratischer Knopf nur mit Symbol; `label` ist Name und Tooltip. */
export function IconButton({ icon, iconSize, label, look = "bare", bad, className, tip = true, ...props }: Omit<ButtonLook, "icon"> & { icon: IconName; label: string; tip?: boolean } & Omit<ComponentProps<"button">, "children">) {
  const button = (
    <PlainButton aria-label={label} className={buttonClass({ look, bad }, cn("square", className))} {...props}>
      <Icon name={icon} size={iconSize} />
    </PlainButton>
  );
  return tip ? <Tip label={label}>{button}</Tip> : button;
}

/** Unterstrichener Textknopf in einem Satz oder einer Faktenzeile. */
export function TextButton({ className, ...props }: ComponentProps<"button">) {
  return <PlainButton className={cn("link", className)} {...props} />;
}

/** Leiser kleiner Knopf am Ende einer Abschnittszeile. */
export function SlimButton({ icon, iconEnd, className, children, ...props }: { icon?: IconName; iconEnd?: IconName; children: ReactNode } & ComponentProps<"button">) {
  return (
    <PlainButton className={cn("slim", className)} {...props}>
      {icon && <Icon name={icon} size={16} />}
      {children}
      {iconEnd && <Icon name={iconEnd} size={16} />}
    </PlainButton>
  );
}
