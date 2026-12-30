/** Verhalten von Dialogen: Fokus-Rückgabe an den Auslöser und die Reihenfolge, in der ein Ziel für den Startfokus gesucht wird. */
import { useLayoutEffect, useRef } from "react";
import { recentMenuOrigin } from "./menuOrigin";

/**
 * Fokus zurück an den Auslöser. Dialoge öffnen kontrolliert ohne Radix-Trigger; Radix fiele dann auf body zurück.
 * Kommt der Dialog aus einem Menüeintrag, zählt der Auslöser des Menüs. Das Ergebnis gehört in onCloseAutoFocus.
 */
export function useReturnFocus(open: boolean) {
  const back = useRef<HTMLElement | null>(null);
  // Schon beim Öffnen merken, bevor der Inhalt (Portal, eine Runde später) per autoFocus ein Feld fokussiert.
  useLayoutEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    back.current = active instanceof HTMLElement && active !== document.body && !active.closest("[role=menu]") ? active : recentMenuOrigin();
  }, [open]);
  return (e: Event) => {
    e.preventDefault();
    const root = e.currentTarget as HTMLElement | null;
    const active = document.activeElement;
    // Hat der Nutzer den Fokus schon woanders hingesetzt, dort lassen.
    if (active && active !== document.body && !root?.contains(active)) return;
    const target = back.current?.isConnected ? back.current : document.querySelector<HTMLElement>("main");
    back.current = null;
    target?.focus({ preventScroll: true });
  };
}

/** Nach Priorität, nicht in Dokument-Reihenfolge: markiert → Eingabe → Hauptknopf im Fuß → erstes Bedienbare. */
const AUTOFOCUS = [
  "[data-autofocus], [autofocus]",
  ".body input:not([type=checkbox]):not([type=radio]):not([type=file]):not(:disabled), .body textarea:not(:disabled)",
  "footer .btn.strong:not(:disabled)",
  "button:not(:disabled), [href], input:not(:disabled), textarea:not(:disabled), [tabindex]",
];

export function autoFocusTarget(root: HTMLElement) {
  for (const selector of AUTOFOCUS) {
    const target = [...root.querySelectorAll<HTMLElement>(selector)].find((el) => el.tabIndex >= 0 && el.getClientRects().length > 0);
    if (target) return target;
  }
  return null;
}
