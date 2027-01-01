import { CAMERA, CENTER, FIGURE_SCALE, GRAIN, HALF, LOOK_HEIGHT } from "@/stage/geometry";
import type { Block } from "@/stage/landscapes";
import { LIGHTS, type LightSpec } from "@/stage/lights";
import { toGamma, toLinear } from "@/stage/rooms";

/*
 * Kleines Bild der Figur auf ihrem Sockel, auf eine 2D-Fläche gezeichnet: derselbe Blickwinkel, dasselbe Licht und dieselben
 * Blöcke wie auf der Bühne (stage/engine.ts), ohne für jede Kachel einen WebGL-Kontext zu brauchen.
 */

/** Ausschnitt um die Mitte der Figur als Anteile ihrer Kantenlänge. */
const CROP = { left: 0.262, right: 0.56, up: 0.77, down: 0.3 };
/** Anteil der echten Schattenlänge: Ganz liefe er aus seiner Kachel unter die Nachbarn und verschmölze mit ihren zu einem Band. */
const SHADOW_REACH = 0.45;
/** Breite zu Höhe des Bildes. */
export const PICTURE_RATIO = (CROP.left + CROP.right) / (CROP.up + CROP.down);

const CAMERA_DISTANCE = Math.hypot(CAMERA.x, CAMERA.y, CAMERA.z);
const ELEVATION = { sin: CAMERA.y / CAMERA_DISTANCE, cos: Math.hypot(CAMERA.x, CAMERA.z) / CAMERA_DISTANCE };

type Vec3 = readonly [x: number, y: number, z: number];
/** Die drei Flächen, die man von hier aus sieht: oben, rechts (+x) und links (+z), je mit ihren Ecken um die Blockmitte. */
const FACES: readonly { normal: Vec3; corners: readonly Vec3[] }[] = [
  { normal: [0, 1, 0], corners: [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]] },
  { normal: [1, 0, 0], corners: [[1, -1, -1], [1, -1, 1], [1, 1, 1], [1, 1, -1]] },
  { normal: [0, 0, 1], corners: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
];

/** Tag und Nacht haben denselben Sonnenstand. */
const SUN = LIGHTS.day.from;

const linearOf = (hex: string) => [1, 3, 5].map((at) => toLinear(parseInt(hex.slice(at, at + 2), 16) / 255));

/** Wie hell jede der drei Flächen je Farbkanal ist, in linearen Farbwerten. */
function faceLight({ sky, ground, ambient, sun, power }: LightSpec): number[][] {
  const [above, below, direct] = [sky, ground, sun].map(linearOf);
  return FACES.map(({ normal }) => {
    const towardsSun = Math.max(0, normal.reduce((sum, n, i) => sum + n * SUN[i], 0) / Math.hypot(...SUN));
    const skyShare = normal[1] / 2 + 0.5;
    return above.map((top, c) => (ambient * (below[c] + (top - below[c]) * skyShare) + power * towardsSun * direct[c]) / Math.PI);
  });
}

const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

/** Zeichnet `blocks` so groß, wie die Fläche hoch ist. `back`: von hinten, für den Umhang. */
export function drawFigure(context: CanvasRenderingContext2D, blocks: readonly Block[], { night, back }: { night: boolean; back: boolean }) {
  const { width, height } = context.canvas;
  const size = height / (CROP.up + CROP.down);
  const unit = size / (2 * HALF);
  const light = night ? LIGHTS.night : LIGHTS.day;
  const lights = faceLight(light);
  const turned = back ? blocks.map((block) => ({ ...block, x: 2 * CENTER - block.x, z: 2 * CENTER - block.z })) : blocks;

  /** Ein Punkt der Welt (Figur um die Hochachse zentriert) auf der Fläche. */
  const screen = ([x, y, z]: Vec3): [number, number] => [
    CROP.left * size + (x - z) * Math.SQRT1_2 * unit,
    CROP.up * size - ((y - LOOK_HEIGHT) * ELEVATION.cos - (x + z) * Math.SQRT1_2 * ELEVATION.sin) * unit,
  ];
  const world = (block: Block, [a, b, c]: Vec3): Vec3 => [
    (block.x + a / 2 - CENTER) * FIGURE_SCALE, (block.y + b / 2) * FIGURE_SCALE, (block.z + c / 2 - CENTER) * FIGURE_SCALE,
  ];
  const trace = (points: [number, number][]) => {
    context.moveTo(...points[0]);
    for (const point of points.slice(1)) context.lineTo(...point);
    context.closePath();
  };

  context.clearRect(0, 0, width, height);

  // Der Schatten auf dem Boden: die Deckfläche jedes Blocks entlang des Sonnenstrahls, als eine Fläche gefüllt.
  const floor = Math.min(...turned.map((block) => block.y)) * FIGURE_SCALE - 0.5;
  context.beginPath();
  for (const block of turned) {
    trace(FACES[0].corners.map((corner) => {
      const [x, y, z] = world(block, corner);
      const fall = ((y - floor) / SUN[1]) * SHADOW_REACH;
      return screen([x - SUN[0] * fall, floor, z - SUN[2] * fall]);
    }));
  }
  context.fillStyle = `rgb(0 0 0 / ${light.shadow})`;
  context.fill();

  const taken = new Set(turned.map(({ x, y, z }) => key(x, y, z)));
  context.lineWidth = 1;
  // Von hinten nach vorn: Bei dieser Blickrichtung verdeckt ein Block nur solche mit kleinerer Summe seiner Koordinaten.
  for (const block of [...turned].sort((a, b) => a.x + a.y + a.z - (b.x + b.y + b.z))) {
    const { x, y, z } = block;
    const grain = 1 + (((x * 73 + y * 37 + z * 19) % 11) / 11 - 0.5) * GRAIN;
    const color = linearOf(block.color);
    FACES.forEach(({ normal: [dx, dy, dz], corners }, face) => {
      if (taken.has(key(x + dx, y + dy, z + dz))) return;
      const [r, g, b] = color.map((channel, c) => Math.round(Math.min(1, toGamma(channel * grain * lights[face][c])) * 255));
      context.fillStyle = context.strokeStyle = `rgb(${r} ${g} ${b})`;
      context.beginPath();
      trace(corners.map((corner) => screen(world(block, corner))));
      context.fill();
      // Ohne Kontur blieben zwischen den Flächen helle Haarlinien.
      context.stroke();
    });
  }
}
