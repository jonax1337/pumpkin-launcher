import type { Pattern } from "../tiles.ts";

export type Layer = "low" | "mid" | "top" | "things";
type Vec3 = readonly [x: number, y: number, z: number];

/** Woraus etwas besteht. `trim` ist die zweite Farbe des Musters. */
export interface Material {
  color: string;
  trim?: string;
  pattern?: Pattern;
  /** Leuchtet selbst, auch nachts. */
  glows?: boolean;
  /** Durchscheinend, mit etwas tieferer Oberfläche: Wasser. */
  clear?: boolean;
}
/** Ein ganzer Block; seine Mitte liegt auf ganzen Zahlen. */
export type Block = Material & { x: number; y: number; z: number; layer: Layer };
/** Ein Quader beliebiger Größe für alles, was feiner ist als ein Block. Ecken in Blöcken; der Block 0 reicht von 0 bis 1. */
export type Part = Material & { from: Vec3; to: Vec3; layer: Layer };

export type Paint = Material | ((x: number, y: number, z: number) => Material);
/** Seite eines Blocks, von der Mitte aus gesehen. */
export type Side = "+x" | "-x" | "+z" | "-z";

/** Kantenlänge der Grundfläche in Blöcken. */
export const SIDE = 24;
/** Unterste Blocklage des Bodens. */
export const FLOOR = -6;

/** Noch ohne Schicht: ob es zum Boden gehört und auf welcher Höhe dessen Oberseite liegt. */
type Unlayered<T extends { layer: Layer }> = Omit<T, "layer"> & { ground: boolean; level: number };

const at = (paint: Paint, x: number, y: number, z: number) => (typeof paint === "function" ? paint(x, y, z) : paint);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Baukasten einer Landschaft. Der Zufall ist fest gesät, dieselbe Landschaft entsteht immer gleich. */
export class Builder {
  readonly blocks = new Map<string, Unlayered<Block>>();
  readonly parts: Unlayered<Part>[] = [];
  readonly lamps: Vec3[] = [];
  private seed = 7;
  private layingGround = false;
  private level = 0;

  random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  pick<T>(choices: readonly T[]): T {
    return choices[Math.floor(this.random() * choices.length)];
  }

  /** Weiches Rauschen von 0 bis 1; `scale` ist die Größe eines Hügels in Blöcken. */
  noise(x: number, z: number, scale: number): number {
    const value = (i: number, k: number) => {
      const wave = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
      return wave - Math.floor(wave);
    };
    const [i, k] = [Math.floor(x / scale), Math.floor(z / scale)];
    const smooth = (t: number) => t * t * (3 - 2 * t);
    const [u, w] = [smooth(x / scale - i), smooth(z / scale - k)];
    return mix(mix(value(i, k), value(i + 1, k), u), mix(value(i, k + 1), value(i + 1, k + 1), u), w);
  }

  // ---------- Blöcke ----------

  set(x: number, y: number, z: number, paint: Paint) {
    this.blocks.set(`${x},${y},${z}`, { ...at(paint, x, y, z), x, y, z, ground: this.layingGround, level: this.level });
  }

  has(x: number, y: number, z: number) {
    return this.blocks.has(`${x},${y},${z}`);
  }

  remove(x: number, y: number, z: number) {
    this.blocks.delete(`${x},${y},${z}`);
  }

  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, paint: Paint) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.set(x, y, z, paint);
  }

  clear(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.remove(x, y, z);
  }

  /** Kreisfläche; über die Grundfläche hinaus wird nichts gesetzt. */
  disc(cx: number, y: number, cz: number, radius: number, paint: Paint) {
    for (let x = 0; x < SIDE; x++) for (let z = 0; z < SIDE; z++) if (Math.hypot(x - cx, z - cz) < radius) this.set(x, y, z, paint);
  }

  /** Ausgefranste Kugel oder Linse aus Blöcken, die nichts Vorhandenes ersetzt. */
  blob(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, paint: Paint, rough = 0.25) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
        for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) {
          const distance = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2;
          if (distance <= 1 - this.random() * rough && !this.has(x, y, z)) this.set(x, y, z, paint);
        }
  }

  // ---------- Boden ----------

  /** Was `build` setzt, gehört zum Boden und bleibt beim Aufklappen in dessen Schicht. */
  asGround(build: () => void) {
    this.layingGround = true;
    build();
    this.layingGround = false;
  }

  ground(height: (x: number, z: number) => number, top: Paint, soil: Paint, rock: Paint) {
    this.asGround(() => {
      for (let x = 0; x < SIDE; x++)
        for (let z = 0; z < SIDE; z++) {
          const h = height(x, z);
          for (let y = FLOOR; y < h; y++) this.set(x, y, z, y > Math.min(h, 1) - 4 ? soil : rock);
          this.set(x, h, z, top);
        }
    });
  }

  /** Schwebender Boden: runde Oberseite auf Höhe `y`, nach unten spitz zulaufend. Aufgeklappt teilt er sich wie der übrige Boden. */
  island(cx: number, y: number, cz: number, radius: number, depth: number, top: Paint, soil: Paint, rock: Paint) {
    this.level = y;
    this.asGround(() => {
      for (let x = 0; x < SIDE; x++)
        for (let z = 0; z < SIDE; z++) {
          const distance = Math.hypot(x - cx, z - cz) + (this.noise(x + 40, z + 40, 2.5) - 0.5) * 2.2;
          if (distance >= radius) continue;
          const deep = Math.round(depth * (1 - distance / radius) ** 0.7 + this.random() * 1.2);
          for (let k = 1; k <= deep; k++) this.set(x, y - k, z, k < 3 ? soil : rock);
          this.set(x, y, z, top);
        }
    });
    this.level = 0;
  }

  /** Höhe des obersten Bodenblocks einer Spalte; `from` sucht erst unterhalb einer Decke. */
  surface(x: number, z: number, from = 16): number {
    for (let y = from; y >= FLOOR; y--) if (this.blocks.get(`${x},${y},${z}`)?.ground) return y;
    return FLOOR;
  }

  /** Neuer Belag auf dem Boden, etwa ein Weg. */
  pave(x: number, z: number, paint: Paint) {
    this.asGround(() => this.set(x, this.surface(x, z), z, paint));
  }

  /** Gräbt eine Spalte bis `bed` ab und füllt sie bis `level` mit Wasser. */
  flood(x: number, z: number, level: number, bed: number, water: Paint, floor: Paint) {
    this.asGround(() => {
      for (let y = Math.max(level, this.surface(x, z)); y > bed; y--) this.remove(x, y, z);
      this.set(x, bed, z, floor);
      for (let y = bed + 1; y <= level; y++) this.set(x, y, z, water);
    });
  }

  // ---------- Feine Teile ----------

  part(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, material: Material) {
    this.parts.push({ ...material, from: [x0, y0, z0], to: [x1, y1, z1], ground: this.layingGround, level: this.level });
  }

  /** Ein Teil in der Mitte einer Blockspalte, `width` breit, von Höhe `y0` bis `y1`. */
  post(x: number, y0: number, z: number, y1: number, width: number, material: Material) {
    const edge = (1 - width) / 2;
    this.part(x + edge, y0, z + edge, x + 1 - edge, y1, z + 1 - edge, material);
  }

  /** Etwas auf der Außenseite eines Blocks: `a` läuft an der Wand entlang, `b` nach oben, `depth` steht hervor. */
  onWall(side: Side, x: number, y: number, z: number, [a0, b0, a1, b1]: readonly [number, number, number, number], depth: number, material: Material, gap = 0) {
    const [near, far] = [gap, gap + depth];
    if (side === "+x") this.part(x + 1 + near, y + b0, z + a0, x + 1 + far, y + b1, z + a1, material);
    else if (side === "-x") this.part(x - far, y + b0, z + a0, x - near, y + b1, z + a1, material);
    else if (side === "+z") this.part(x + a0, y + b0, z + 1 + near, x + a1, y + b1, z + 1 + far, material);
    else this.part(x + a0, y + b0, z - far, x + a1, y + b1, z - near, material);
  }

  /** Stelle, von der nachts Licht ausgeht; höchstens `LAMPS` davon wirken. */
  lamp(x: number, y: number, z: number) {
    this.lamps.push([x, y, z]);
  }
}
