import { useEffect } from "react";
import { dialogOpen } from "@/app/dialogOpen";

/** Ein Tastendruck dreht um so viel (Bogenmaß). */
const STEP = Math.PI / 8;
/** Hier gehören die Pfeiltasten dem Element selbst. */
const OWN_ARROWS = "input, textarea, [role=menu], [role=radiogroup], [role=tablist]";

/** Pfeil links und rechts drehen die Figur auf der Bühne; die selbst ist nicht fokussierbar. */
export function useTurnKeys(turn: (by: number) => void) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || dialogOpen()) return;
      const by = { ArrowRight: STEP, ArrowLeft: -STEP }[e.key];
      if (!by || document.activeElement?.closest(OWN_ARROWS)) return;
      e.preventDefault();
      turn(by);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
}
