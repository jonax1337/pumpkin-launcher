import { useLayoutEffect } from "react";
import { create } from "zustand";
import { landscapeOf, type Landscape } from "@/stage/landscapes";
import { roomColors } from "@/stage/rooms";
import { useInstances } from "@/hooks/useInstances";
import { useCurrentInstance } from "@/store/current";
import { landscapeFor } from "@/store/look";
import { useNight } from "./theme";

/** Landschaft, solange es keine Instanz gibt. */
const FIRST_LANDSCAPE: Landscape = "village";

/** Landschaft der gezeigten Seite, wenn sie nicht die der aktuellen Instanz ist; `Screen` setzt sie. */
export const useRoomOverride = create<{ landscape: Landscape | null }>(() => ({ landscape: null }));

/** Unter diesen Namen merkt sich der Launcher den letzten Raum: public/first-color.js färbt mit der Farbe das Fenster, bevor die App lädt. */
const LAST_ROOM_KEY = "launcher-room";
const LAST_LANDSCAPE_KEY = "launcher-landscape";

/** Der Raum vom letzten Mal: Bis die Instanzen gelesen sind, bleibt es seiner, sonst blitzte bei jedem Start eine fremde Farbe auf. */
const LAST_LANDSCAPE = landscapeOf(localStorage.getItem(LAST_LANDSCAPE_KEY) ?? undefined) ?? FIRST_LANDSCAPE;

/** Landschaft, in deren Farben die Oberfläche gerade steht. */
function useRoomLandscape(): Landscape {
  const override = useRoomOverride((s) => s.landscape);
  const current = useCurrentInstance();
  const { isPending } = useInstances();
  if (override) return override;
  if (current) return landscapeFor(current);
  return isPending ? LAST_LANDSCAPE : FIRST_LANDSCAPE;
}

/** Färbt den Raum; alle anderen Farben leitet ui.css von diesen dreien ab. Einmal im Layout, gibt die Raumfarbe für die Bühne zurück. */
export function useRoomColors() {
  const landscape = useRoomLandscape();
  const night = useNight();
  const { room, ink, sheet } = roomColors(landscape, night);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const theme = night ? "night" : "day";
    root.toggleAttribute("data-blend", root.dataset.theme === theme);
    root.dataset.theme = theme;
    root.style.setProperty("--room", room);
    root.style.setProperty("--ink", ink);
    root.style.setProperty("--sheet", sheet);
    localStorage.setItem(LAST_ROOM_KEY, room);
    localStorage.setItem(LAST_LANDSCAPE_KEY, landscape);
  }, [room, ink, sheet, night, landscape]);
  return { room, night };
}
