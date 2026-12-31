/** Merkt sich, wo ein Bedienelement stand, damit der Fokus nach dessen Verschwinden daneben weitergeht statt am Seitenanfang. */

const FOCUSABLE = ["a[href]", "button:not(:disabled)", "input:not(:disabled)", "textarea:not(:disabled)", "[tabindex]"].map((selector) => `${selector}:not([tabindex="-1"])`).join();
/** Weiter hinauf führt die Suche nicht: Nebenan läge schon etwas ganz anderes. */
const EDGES = "main, .top, [role=dialog], [role=alertdialog], [role=menu], [data-sonner-toaster]";

/** Die Nachbarn des Elements und die seiner Vorfahren, von innen nach außen. */
export type FocusPlace = { next: Element | null; previous: Element | null }[];

export function placeOf(element: Element): FocusPlace {
  const place: FocusPlace = [];
  for (let at: Element | null = element; at && at.parentElement !== document.body && !at.matches(EDGES); at = at.parentElement) {
    place.push({ next: at.nextElementSibling, previous: at.previousElementSibling });
  }
  return place;
}

const visible = (element: HTMLElement) => element.getClientRects().length > 0;

function focusableIn(element: Element | null) {
  if (!element?.isConnected) return undefined;
  const candidates = element.matches(FOCUSABLE) ? [element as HTMLElement] : [...element.querySelectorAll<HTMLElement>(FOCUSABLE)];
  return candidates.find(visible);
}

/** Fokus auf das nächste Bedienbare neben dem gemerkten Platz, erst dahinter, dann davor; false, wenn dort nichts mehr steht. */
export function focusNear(place: FocusPlace): boolean {
  for (const { next, previous } of place) {
    const target = focusableIn(next) ?? focusableIn(previous);
    if (!target) continue;
    target.focus({ preventScroll: true });
    return true;
  }
  return false;
}
