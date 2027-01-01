import { useEffect, useEffectEvent } from "react";
import { dialogOpen } from "@/app/dialogOpen";

/** Wo die Pfeiltasten selbst gebraucht werden. */
const OWN_ARROWS = "input, textarea, [role=menu]";

/**
 * Pfeiltasten blättern durch eine Auswahl, auch wenn der Fokus nicht darin steht. `step` sagt, ob es weiterging (nur dann
 * scrollt nichts mit); in `keep` behalten die Tasten ihre Wirkung.
 */
export function useStepKeys(keys: Record<string, 1 | -1>, step: (by: 1 | -1) => boolean, keep?: string) {
  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    const by = keys[e.key];
    if (!by || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || dialogOpen()) return;
    if (document.activeElement?.closest(keep ? `${OWN_ARROWS}, ${keep}` : OWN_ARROWS)) return;
    if (step(by)) e.preventDefault();
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKeyDown(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}
