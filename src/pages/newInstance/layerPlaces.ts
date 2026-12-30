import { CAMERA, CENTER, HALF, LIFT, LOOK_HEIGHT, MAX_THINGS_EDGE } from "../../stage/geometry.ts";
import { landscapeBlocks, type Block, type Landscape, type Layer } from "../../stage/landscapes.ts";

/*
 * Wo die Beschriftungen neben dem aufgeklappten Modell stehen. Die Bühne meldet die Ecke einer Schicht erst, wenn sie gezeichnet ist, und
 * eine fallende weit über ihrem Platz; die Beschriftung steht aber von Anfang an dort, wo die Schicht liegen wird. Deshalb rechnet
 * dieses Modul die Ruhelage aus den Blöcken, mit den Maßen aus stage/geometry.ts.
 */

/** Mitte und Kantenlänge des Modells in CSS-Pixeln. */
type ModelPlace = { x: number; y: number; size: number };

const LAYERS: readonly Layer[] = ["low", "mid", "top", "things"];
/** Höhe, auf die die Kamera beim aufgeklappten Modell zielt. */
const MIDDLE = LIFT.things / 2 + LOOK_HEIGHT;
const CAMERA_DISTANCE = Math.hypot(CAMERA.x, CAMERA.y, CAMERA.z);
const RISE = Math.hypot(CAMERA.x, CAMERA.z) / CAMERA_DISTANCE;
const DEPTH = CAMERA.y / CAMERA_DISTANCE;

/** Höhe des aufgeklappten Modells im Verhältnis zur Kantenlänge: 46,5 Blöcke vom Boden bis zur Spitze. */
const OPEN_HEIGHT = (46.5 * RISE) / (2 * HALF);
/** Breite des Modells im Verhältnis zur Kantenlänge. */
const OPEN_WIDTH = 0.76;
/** Breite der Beschriftungen samt Platz für die Linien. */
const LABELS_WIDTH = 188;
/** Freier Rand links, über und unter dem aufgeklappten Modell. */
const SPACE = { left: 12, top: 112, bottom: 12 };

/** Platz des aufgeklappten Modells: `free` ist die Breite neben dem Bogen, `floor` die Oberkante des Namens. */
export function openPlace(free: number, floor: number): ModelPlace {
  const high = floor - SPACE.top - SPACE.bottom;
  const wide = free - LABELS_WIDTH;
  return { x: SPACE.left + wide / 2, y: SPACE.top + high * 0.51, size: Math.min(wide / OPEN_WIDTH, high / OPEN_HEIGHT) };
}

/** Höhe der rechten Ecke einer Schicht über der Mitte des Modells, als Anteil der Kantenlänge. */
function cornerRise(blocks: readonly Block[], layer: Layer): number {
  const own = blocks.filter((block) => block.layer === layer);
  const top = Math.max(...own.map(({ y }) => y));
  const right = Math.max(...own.map(({ x }) => x)) - CENTER;
  const back = Math.min(...own.map(({ z }) => z)) - CENTER;
  const height = (layer === "things" ? Math.min(top, MAX_THINGS_EDGE) : top) + LIFT[layer] - MIDDLE;
  return (height * RISE - ((right + back) / Math.SQRT2) * DEPTH) / (2 * HALF);
}

const known = new Map<Landscape, number[]>();

/** Fensterhöhe der rechten Ecken von unten nach oben, sobald alle Schichten liegen. */
export function cornerHeights(landscape: Landscape, { y, size }: ModelPlace): number[] {
  let rises = known.get(landscape);
  if (!rises) {
    const blocks = landscapeBlocks(landscape);
    rises = LAYERS.map((layer) => cornerRise(blocks, layer));
    known.set(landscape, rises);
  }
  return rises.map((rise) => y - rise * size);
}

/**
 * Oberkanten der Beschriftungen (von unten nach oben) zu den gewünschten Mitten: jede auf Höhe ihrer Ecke, aber nie über dem Rand
 * und nie übereinander; die oberen haben Vorrang.
 */
export function labelTops(centers: readonly number[], height: number, gap: number): number[] {
  const tops = centers.map((center) => center - height / 2);
  for (let i = tops.length - 1; i >= 0; i--) tops[i] = Math.max(tops[i], i === tops.length - 1 ? 0 : tops[i + 1] + height + gap);
  return tops;
}
