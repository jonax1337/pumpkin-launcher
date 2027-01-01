import { useEffect } from "react";
import { dialogOpen } from "@/app/dialogOpen";
import { nearestInDirection } from "./libraryModel";
import type { LibrarySelection } from "./librarySelection";

/** Die Instanz in Pfeilrichtung bekommt den Fokus; ohne Fokus im Regal die erste. */
function moveFocus(key: string) {
  const links = [...document.querySelectorAll<HTMLElement>(".lib-open")];
  const from = links.indexOf(document.activeElement?.closest("[data-instance]")?.querySelector<HTMLElement>(".lib-open") as HTMLElement);
  const center = (el: HTMLElement): [number, number] => {
    const box = el.getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2];
  };
  const next = from < 0 ? links[0] : links[nearestInDirection(links.map(center), from, key)];
  next?.focus();
}

/**
 * Tasten der Bibliothek: Pfeile wandern über das Regal, Strg+A wählt alles, Entf löscht die Auswahl (ohne Auswahl die
 * Instanz mit dem Fokus) und Escape beendet das Auswählen, bevor die Hülle die Taste als „Zurück“ nimmt. In Feldern, Menüs
 * und Dialogen gehören die Tasten dorthin.
 */
export function useLibraryKeys(selection: LibrarySelection, visibleIds: string[], onDelete: (ids: string[]) => void, dragging: boolean) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const focused = document.activeElement;
      if (e.defaultPrevented || dragging || dialogOpen() || focused?.closest("input, textarea, [role=menu], [role=listbox]")) return;
      const command = e.ctrlKey || e.metaKey;
      const at = focused?.closest<HTMLElement>("[data-instance]")?.dataset.instance;
      const doomed = selection.picked.length ? selection.picked : at ? [at] : [];
      const onShelf = focused === document.body || !!focused?.closest(".lib-shelf") || !!focused?.matches("main");
      if (command && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "a") selection.choose(visibleIds);
      else if (!command && e.key === "Delete" && doomed.length) onDelete(doomed);
      else if (!command && e.key === "Escape" && selection.choosing) selection.end();
      else if (!command && !e.altKey && e.key.startsWith("Arrow") && onShelf) moveFocus(e.key);
      else return;
      e.preventDefault();
    }
    // In der Erfassungsphase: vor den Kürzeln der Hülle, die auf dieselbe Taste hören.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });
}
