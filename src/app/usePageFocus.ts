import { useEffect, useRef, type RefObject } from "react";
import { instanceLeft } from "@/pages/instances/libraryModel";
import { dialogOpen } from "./dialogOpen";

/** So lange wartet der Fokus auf die Überschrift einer Seite, die noch lädt. */
const PAGE_FOCUS_WAIT_MS = 3000;

/**
 * Fokus auf die Überschrift der Seite in `main`, außer die Seite oder ein Dialog hat ihn schon; `false`, solange es keine gibt.
 * Kommt man aus der Instanz `from` in eine Liste zurück, die sie führt (`data-instance`), bekommt sie den Fokus. Auf dem Start
 * bekommt ihn die Instanz, die dort groß steht: Aus der Palette kann das inzwischen eine andere sein.
 */
function focusPage(main: HTMLElement, from: string | null) {
  const heading = main.querySelector<HTMLElement>("h1");
  if (!heading) return false;
  const focused = document.activeElement;
  const pageOwnsFocus = focused instanceof HTMLElement && focused !== main && main.contains(focused);
  if (!pageOwnsFocus && !dialogOpen()) {
    const opened = from && main.querySelector<HTMLElement>(main.querySelector(".recent") ? ".recent [aria-current]" : `[data-instance="${CSS.escape(from)}"] :is(a[href], button)`);
    if (opened) opened.scrollIntoView({ block: "nearest" });
    else if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
    (opened || heading).focus({ preventScroll: true });
  }
  return true;
}

/**
 * Nach einem Seitenwechsel (nicht beim ersten Laden) Fokus auf die Seitenüberschrift, damit Tastatur und
 * Screenreader auf der neuen Seite beginnen (zurück aus einer Instanz: auf sie). Die Seite kann später rendern (Laden), deshalb kurz auf das h1 warten.
 * Hat die Seite selbst schon fokussiert (Suchfeld, Dialog), bleibt es dabei.
 */
export function usePageFocus(pathname: string, view: RefObject<HTMLElement | null>) {
  // Vorige Adresse statt „erster Lauf“: StrictMode führt Effekte beim Laden doppelt aus.
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    const from = instanceLeft(previous.current, pathname);
    previous.current = pathname;
    const main = view.current;
    if (!main) return;
    if (focusPage(main, from)) return;
    const waiting = new MutationObserver(() => focusPage(main, from) && stopWaiting());
    const giveUp = setTimeout(() => stopWaiting(), PAGE_FOCUS_WAIT_MS);
    const stopWaiting = () => {
      waiting.disconnect();
      clearTimeout(giveUp);
    };
    waiting.observe(main, { childList: true, subtree: true });
    return stopWaiting;
  }, [pathname, view]);
}
