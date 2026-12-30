import type { ComponentProps, ReactNode } from "react";
import { Link, type LinkProps } from "react-router";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";
import type { IconName } from "./icons";
import { Tip } from "./Tooltip";

/** `strong` ist die Hauptaktion (höchstens eine je Bildschirm), `bare` ohne Fläche. Das Orange gehört allein dem Spielen-Block. */
export type ButtonLook = { look?: "plain" | "strong" | "bare"; bad?: boolean; icon?: IconName; iconSize?: number };

const buttonClass = ({ look, bad }: ButtonLook, className?: string) =>
  cn("btn", look === "strong" && "strong", look === "bare" && "bare", bad && "bad", className);

export function Button({ look, bad, icon, iconSize, className, children, type = "button", ...props }: ButtonLook & ComponentProps<"button">) {
  return (
    <button type={type} className={buttonClass({ look, bad }, className)} {...props}>
      {icon && <Icon name={icon} size={iconSize} />}
      {children}
    </button>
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
    <button type="button" aria-label={label} className={buttonClass({ look, bad }, cn("square", className))} {...props}>
      <Icon name={icon} size={iconSize} />
    </button>
  );
  return tip ? <Tip label={label}>{button}</Tip> : button;
}

/** Unterstrichener Textknopf in einem Satz oder einer Faktenzeile. */
export function TextButton({ className, type = "button", ...props }: ComponentProps<"button">) {
  return <button type={type} className={cn("link", className)} {...props} />;
}

/** Leiser kleiner Knopf am Ende einer Abschnittszeile. */
export function SlimButton({ icon, iconEnd, className, children, type = "button", ...props }: { icon?: IconName; iconEnd?: IconName; children: ReactNode } & ComponentProps<"button">) {
  return (
    <button type={type} className={cn("slim", className)} {...props}>
      {icon && <Icon name={icon} size={16} />}
      {children}
      {iconEnd && <Icon name={iconEnd} size={16} />}
    </button>
  );
}
