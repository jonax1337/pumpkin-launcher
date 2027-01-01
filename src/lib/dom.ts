import type { KeyboardEvent } from "react";

/** Für `onKeyDown` von Textfeldern, die erst beim Verlassen speichern: Enter verlässt das Feld. */
export function blurOnEnter(e: KeyboardEvent<HTMLElement>) {
  if (e.key === "Enter") e.currentTarget.blur();
}

/** Bewegt jemand den Zeiger? Rückt nur die Seite unter ihm weiter, meldet der Browser auch das, aber niemand hat auf etwas gezeigt. */
export const isMoving = (e: { movementX: number; movementY: number }) => e.movementX !== 0 || e.movementY !== 0;
