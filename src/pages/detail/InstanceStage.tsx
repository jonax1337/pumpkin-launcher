import { sheetWidth, TOP } from "@/app/Screen";
import { usePlayAction } from "@/components/play/usePlayAction";
import type { Instance } from "@/lib/types";
import { buildAt } from "@/stage/geometry";
import { useStage, type StageSpec } from "@/stage/StageProvider";
import { landscapeFor } from "@/store/look";

/** Platz links vom Bogen. */
export const freeWidth = (w: number) => w - sheetWidth(w);
/** Unterkante des Platzes für das Modell: darunter stehen Name und Spielen. */
export const stageFloor = (h: number) => h - 250;

/**
 * Das Modell der Instanz links vom Bogen. Der Rahmen stellt es für alle Reiter hin; ein Reiter, der mehr zeigt (Aufbau: aufgeklappt,
 * Welten: Licht der Welt), rendert es selbst noch einmal mit seinen Angaben, das innerste gewinnt.
 */
export function InstanceStage({ instance, ...spec }: { instance: Instance } & Partial<StageSpec>) {
  const action = usePlayAction(instance);
  useStage({
    model: landscapeFor(instance),
    x: (w) => freeWidth(w) / 2,
    y: (_w, h) => TOP + (stageFloor(h) - TOP) / 2,
    size: (w, h) => Math.min(freeWidth(w) * 1.02, (stageFloor(h) - TOP) * 1.02),
    build: buildAt(action.percent),
    ...spec,
  });
  return null;
}
