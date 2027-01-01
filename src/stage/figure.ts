import type { Block } from "./landscapes";

/*
 * Die Spielfigur aus einer echten Skin-Textur: ein Block je Skin-Pixel, die zweite Ebene (Hut, Jacke, Ärmel, Hosen) eine Lage weiter
 * außen. Sie blickt nach +z und steht mit den Füßen auf y = 1; ihre linke Seite liegt bei +x. Die Ausschnitte folgen dem Skin-Layout
 * von Minecraft (rechts | vorn | links | hinten unter der Oberseite). Die Unterseiten fehlen: von unten ist die Figur nie zu sehen.
 */

/** Ausmaße einer Figur mit Hut als Anteile ihrer Kantenlänge auf der Bühne: Höhe und wie weit sie unter die Mitte reicht. */
export const FIGURE_SIZE = { height: 1.05, down: 0.295 };

type Vec3 = readonly [x: number, y: number, z: number];
type Point = readonly [u: number, v: number];

/** Körperteil: untere hintere Ecke, Maße (Breite, Höhe, Tiefe), Ursprung beider Ebenen in der Textur und das Vorbild im alten Format. */
interface Part {
  at: Vec3;
  size: Vec3;
  base: Point;
  layer: Point;
  /** Das alte Format (64×32) kennt keine linken Gliedmaßen: Minecraft spiegelt die rechten. */
  legacy?: Point;
}

const ATLAS_WIDTH = 64;
const LEGACY_ROWS = 32;
/** Ab diesem Alphawert gilt ein Pixel der zweiten Ebene als da, wie im Spiel. */
const OPAQUE_ALPHA = 128;
/** Der Umhang hängt mit einem Block Abstand hinter dem Rücken, damit die Jacke dazwischen passt. */
const CAPE = { at: [4, 8, 5], size: [10, 16, 1], source: [1, 1] } as const;

function partsOf(slim: boolean): Part[] {
  const arm = slim ? 3 : 4;
  return [
    { at: [5, 25, 5], size: [8, 8, 8], base: [0, 0], layer: [32, 0] },
    { at: [5, 13, 7], size: [8, 12, 4], base: [16, 16], layer: [16, 32] },
    { at: [5 - arm, 13, 7], size: [arm, 12, 4], base: [40, 16], layer: [40, 32] },
    { at: [13, 13, 7], size: [arm, 12, 4], base: [32, 48], layer: [48, 48], legacy: [40, 16] },
    { at: [5, 1, 7], size: [4, 12, 4], base: [0, 16], layer: [0, 32] },
    { at: [9, 1, 7], size: [4, 12, 4], base: [16, 48], layer: [0, 48], legacy: [0, 16] },
  ];
}

/** Liest eine Textur in Texturpixeln, auch wenn sie höher aufgelöst ist (HD-Skins). */
class Sheet {
  /** Höhe in Texturpixeln: 64, bei alten Skins und Umhängen 32. */
  readonly rows: number;
  private readonly unit: number;
  private readonly image: ImageData;
  constructor(image: ImageData) {
    this.image = image;
    this.unit = image.width / ATLAS_WIDTH;
    this.rows = image.height / this.unit;
  }
  private offset([u, v]: Point) {
    return (Math.floor((v + 0.5) * this.unit) * this.image.width + Math.floor((u + 0.5) * this.unit)) * 4;
  }
  color(pixel: Point): string {
    const at = this.offset(pixel);
    return `#${Array.from(this.image.data.subarray(at, at + 3), (channel) => channel.toString(16).padStart(2, "0")).join("")}`;
  }
  has(pixel: Point): boolean {
    return this.image.data[this.offset(pixel) + 3] >= OPAQUE_ALPHA;
  }
}

/** Ein Texturpixel auf dem Körperteil: seine Zelle, die Richtung nach außen und seine Stelle in der Textur. */
interface Texel {
  cell: Vec3;
  out: Vec3;
  pixel: Point;
}

/** Alle Texturpixel eines Körperteils. Kanten gehören mehreren Flächen: vorn kommt zuerst, damit das Gesicht vollständig bleibt. */
function* texelsOf({ at: [x, y, z], size: [w, h, d] }: Part, [u, v]: Point): Generator<Texel> {
  const texel = (i: number, j: number, k: number, out: Vec3, pixel: Point): Texel => ({ cell: [x + i, y + j, z + k], out, pixel });
  for (let row = 0; row < h; row++) {
    const j = h - 1 - row;
    const line = v + d + row;
    for (let i = 0; i < w; i++) yield texel(i, j, d - 1, [0, 0, 1], [u + d + i, line]);
    for (let i = 0; i < w; i++) yield texel(i, j, 0, [0, 0, -1], [u + 2 * d + 2 * w - 1 - i, line]);
    for (let k = 0; k < d; k++) yield texel(0, j, k, [-1, 0, 0], [u + k, line]);
    for (let k = 0; k < d; k++) yield texel(w - 1, j, k, [1, 0, 0], [u + 2 * d + w - 1 - k, line]);
  }
  for (let i = 0; i < w; i++) for (let k = 0; k < d; k++) yield texel(i, h - 1, k, [0, 1, 0], [u + d + i, v + k]);
}

/** Dieselbe Zelle auf der anderen Seite des Körperteils. */
const mirrored = ({ at: [x], size: [w] }: Part, [cx, cy, cz]: Vec3): Vec3 => [2 * x + w - 1 - cx, cy, cz];

/** Viele alte Skins füllen die Hutschicht einfarbig: ohne einen durchsichtigen Pixel gilt sie wie im Spiel als leer. */
function hatIsFilled(sheet: Sheet): boolean {
  for (let u = 32; u < 64; u++) for (let v = 0; v < 16; v++) if (!sheet.has([u, v])) return false;
  return true;
}

export function figureBlocks(skin: ImageData, slim: boolean, cape?: ImageData): Block[] {
  const sheet = new Sheet(skin);
  const old = sheet.rows === LEGACY_ROWS;
  const blocks = new Map<string, Block>();
  const put = ([x, y, z]: Vec3, color: string) => {
    const key = `${x},${y},${z}`;
    if (!blocks.has(key)) blocks.set(key, { x, y, z, color, glows: false, layer: "things" });
  };

  const parts = partsOf(slim);
  for (const part of parts) {
    const legacy = old ? part.legacy : undefined;
    // Die Grundschicht zeichnet Minecraft immer deckend.
    for (const { cell, pixel } of texelsOf(part, legacy ?? part.base)) put(legacy ? mirrored(part, cell) : cell, sheet.color(pixel));
  }

  const dressed = old ? parts.slice(0, hatIsFilled(sheet) ? 0 : 1) : parts;
  for (const part of dressed) {
    for (const { cell, out, pixel } of texelsOf(part, part.layer)) {
      if (sheet.has(pixel)) put([cell[0] + out[0], cell[1] + out[1], cell[2] + out[2]], sheet.color(pixel));
    }
  }

  if (cape) putCape(new Sheet(cape), put);
  return [...blocks.values()];
}

/** Die Außenseite des Umhangs, von hinten gesehen: ihre linke Spalte hängt an der linken Seite der Figur. */
function putCape(sheet: Sheet, put: (cell: Vec3, color: string) => void) {
  const { at: [x, y, z], size: [w, h], source: [u, v] } = CAPE;
  for (let i = 0; i < w; i++) {
    for (let row = 0; row < h; row++) {
      const pixel: Point = [u + w - 1 - i, v + row];
      if (sheet.has(pixel)) put([x + i, y + h - 1 - row, z], sheet.color(pixel));
    }
  }
}

/** Der kleine Sockel unter der Figur, mit denselben drei Bodenschichten wie eine Landschaft. */
export function plinthBlocks(): Block[] {
  const blocks: Block[] = [];
  const slab = (layer: Block["layer"], y0: number, y1: number, color: (x: number, z: number) => string) => {
    for (let x = 0; x < 14; x++)
      for (let y = y0; y <= y1; y++)
        for (let z = 0; z < 14; z++) blocks.push({ x: x + 2, y, z: z + 2, color: color(x, z), glows: false, layer });
  };
  slab("top", 0, 0, (x, z) => ((x * 3 + z) % 5 ? "#7cc24a" : "#8ed058"));
  slab("mid", -2, -1, () => "#a06a3c");
  slab("low", -4, -3, () => "#8c8f9a");
  return blocks;
}
