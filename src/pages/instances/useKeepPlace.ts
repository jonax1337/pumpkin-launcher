import { useEffect } from "react";

/**
 * Verschwindet die Instanz, auf der man zuletzt stand (gelöscht), geben Dialoge und Menüs den Fokus an die Seite zurück:
 * Er geht dann an die Nachbarin, die jetzt an ihrem Platz steht.
 */
export function useKeepPlace() {
  useEffect(() => {
    let last: { card: Element; index: number } | null = null;
    function onFocus({ target }: FocusEvent) {
      if (!(target instanceof Element)) return;
      const card = target.closest(".lib [data-instance]");
      if (card) {
        last = { card, index: [...document.querySelectorAll(".lib [data-instance]")].indexOf(card) };
      } else if (target.matches("main") && last && !last.card.isConnected) {
        const links = document.querySelectorAll<HTMLElement>(".lib-open");
        const next = links[Math.min(last.index, links.length - 1)];
        last = null;
        next?.focus();
      }
    }
    window.addEventListener("focusin", onFocus);
    return () => window.removeEventListener("focusin", onFocus);
  }, []);
}
