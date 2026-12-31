import { useEffect } from "react";

/** Hält am Wurzelelement fest (`data-input`), ob zuletzt der Zeiger oder die Tastatur bediente: Danach richten sich Fokusrahmen und Tooltips. */
export function useInputMode() {
  useEffect(() => {
    const listeners = new AbortController();
    const options = { capture: true, signal: listeners.signal };
    const root = document.documentElement;
    window.addEventListener("pointerdown", () => void (root.dataset.input = "pointer"), options);
    window.addEventListener("keydown", () => void (root.dataset.input = "keys"), options);
    return () => listeners.abort();
  }, []);
}
