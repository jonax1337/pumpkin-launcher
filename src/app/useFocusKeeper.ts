import { useEffect } from "react";
import { focusNear, placeOf, type FocusPlace } from "@/ui/focusPlace";

/** So lange hat eine Seite Zeit, den Fokus selbst weiterzugeben. */
const OWN_TARGET_MS = 50;

/**
 * Entfernt eine Aktion ihren eigenen Knopf (Suche leeren, Eintrag löschen), fiele der Fokus auf die Seite zurück und die nächste
 * Tabulatortaste begönne ganz oben. Stattdessen geht es direkt daneben weiter. Nach einem Seitenwechsel übernimmt usePageFocus.
 */
export function useFocusKeeper() {
  useEffect(() => {
    let held: { element: Element; place: FocusPlace; path: string } | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const listeners = new AbortController();

    function remember({ target }: FocusEvent) {
      if (target instanceof Element) held = { element: target, place: placeOf(target), path: location.pathname };
    }
    // Wer woanders hinklickt, hat den Fokus selbst abgelegt. Chrome meldet auch das Entfernen: Dann ist das Element danach fort.
    function release({ target }: FocusEvent) {
      queueMicrotask(() => {
        if (held?.element === target && held?.element.isConnected) held = null;
      });
    }
    function passOn() {
      if (!held || held.element.isConnected) return;
      const { place, path } = held;
      held = null;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (document.activeElement === document.body && location.pathname === path) focusNear(place);
      }, OWN_TARGET_MS);
    }

    const removals = new MutationObserver(passOn);
    removals.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("focusin", remember, { signal: listeners.signal });
    window.addEventListener("focusout", release, { signal: listeners.signal });
    return () => {
      removals.disconnect();
      clearTimeout(timer);
      listeners.abort();
    };
  }, []);
}
