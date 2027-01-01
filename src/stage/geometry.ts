import type { Block, Layer } from "./landscapes";

/*
 * Maße der Bühne. Ohne three, damit auch Seiten, die nur mit ihnen rechnen (Beschriftungen, gezeichnete Figuren), sie benutzen können.
 */

/** Um so viele Einheiten steigt eine Schicht beim Aufklappen. */
export const LIFT: Record<Layer, number> = { low: 0, mid: 5, top: 10.5, things: 16 };
/** Blöcke von der Mitte bis zum Rand der Kantenlänge `size`. */
export const HALF = 17;
/** Eine Figur liegt auf 0…17, eine Landschaft auf 0…23; dieser Versatz stellt die Mitte auf die Drehachse. */
export const CENTER = 8.5;
export const LANDSCAPE_CENTER = 11.5;
/** Kante eines Blocks einer Landschaft: ihre 24 Blöcke stehen auf derselben Fläche wie 18 ganze Einheiten. */
export const LANDSCAPE_SCALE = 18 / 24;
/** Höhe, auf die die Kamera bei einem geschlossenen Modell zielt, und ihr Stand von dort aus. */
export const LOOK_HEIGHT = 2.4;
export const CAMERA = { x: 40, y: 34, z: 40 };
/** Höchstens so hoch setzt die Beschriftung der Aufbauten an, auch neben einem Turm. */
export const MAX_THINGS_EDGE = 6;
export const FIGURE_SCALE = 0.86;
/** Streuung der Helligkeit von Block zu Block. */
export const GRAIN = 0.07;

/** Ausschnitt und Stand des Modells auf den gebackenen Bildern (scripts/bake-landscapes.mjs). */
const PICTURE = { width: 600, height: 560, x: 300, y: 270, size: 640 };

/** Wo das Modell auf einem Bild (`Thumb`) steht, das in den Rahmen `box` eingepasst ist: Von dort kann es auf die Bühne kommen. */
export function poseInPicture(box: { left: number; top: number; width: number; height: number }) {
  const scale = Math.min(box.width / PICTURE.width, box.height / PICTURE.height);
  const left = box.left + (box.width - PICTURE.width * scale) / 2;
  const top = box.top + (box.height - PICTURE.height * scale) / 2;
  return { x: left + PICTURE.x * scale, y: top + PICTURE.y * scale, size: PICTURE.size * scale };
}

/** Dauer eines Szenenwechsels: Modell, Bogen (`--slide`) und Raumfarbe (`--blend` in ui.css) kommen zusammen an. */
export const SCENE_MS = 320;

const LAYER_COUNT = 4;

/**
 * Wie viele Schichten bei diesem Fortschritt liegen; ohne laufende Arbeit steht das Modell fertig da. Immer ganze Schichten: Die unterste
 * liegt von Anfang an, jede weitere fällt auf ihren Platz, sobald ihr Viertel geschafft ist, statt minutenlang in der Luft zu hängen.
 */
export const buildAt = (percent: number | null) => (percent === null ? LAYER_COUNT : 1 + Math.min(LAYER_COUNT - 1, Math.floor((percent / 100) * LAYER_COUNT)));

/** Rechte Ecke einer Schicht aus `blocks`, an der ihre Beschriftung ansetzt. */
export function layerCorner(blocks: readonly Block[], layer: Layer, scale: number, center: number) {
  const top = Math.max(...blocks.map((block) => block.y)) * scale;
  return {
    x: (Math.max(...blocks.map((block) => block.x)) - center) * scale,
    y: layer === "things" ? Math.min(top, MAX_THINGS_EDGE) : top,
    z: (Math.min(...blocks.map((block) => block.z)) - center) * scale,
  };
}
