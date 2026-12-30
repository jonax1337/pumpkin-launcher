import { useLayoutEffect } from "react";
import { create } from "zustand";
import type { Landscape } from "@/stage/landscapes";
import { roomColors } from "@/stage/rooms";
import { useCurrentInstance } from "@/store/current";
import { landscapeFor } from "@/store/look";
import { useNight } from "./theme";

/** Landschaft, solange es keine Instanz gibt. */
const FIRST_LANDSCAPE: Landscape = "village";

/** Landschaft der gezeigten Seite, wenn sie nicht die der aktuellen Instanz ist; `Screen` setzt sie. */
export const useRoomOverride = create<{ landscape: Landscape | null }>(() => ({ landscape: null }));

/** Landschaft, in deren Farben die Oberfläche gerade steht. */
function useRoomLandscape(): Landscape {
  const override = useRoomOverride((s) => s.landscape);
  const current = useCurrentInstance();
  return override ?? (current ? landscapeFor(current) : FIRST_LANDSCAPE);
}

/** Färbt den Raum; alle anderen Farben leitet ui.css von diesen dreien ab. Einmal im Layout, gibt die Raumfarbe für die Bühne zurück. */
export function useRoomColors() {
  const landscape = useRoomLandscape();
  const night = useNight();
  const { room, ink, sheet } = roomColors(landscape, night);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = night ? "night" : "day";
    root.style.setProperty("--room", room);
    root.style.setProperty("--ink", ink);
    root.style.setProperty("--sheet", sheet);
  }, [room, ink, sheet, night]);
  return { room, night };
}
