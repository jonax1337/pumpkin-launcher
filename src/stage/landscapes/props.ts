import type { Builder, Material, Side } from "./builder.ts";
import { DARK_OAK, FLAME, IRON_BAR, LOG, OAK, PANE, STEM_GREEN, TIMBER } from "./materials.ts";

/** Bauteile, die in mehreren Landschaften stehen. `x` und `z` sind Blockspalten, gebaut wird auf ihrem Boden. */

type Leaves = readonly [light: Material, middle: Material, dark: Material];
export const leaves = (light: string, middle: string, dark: string): Leaves => [
  { color: light, pattern: "leaves" }, { color: middle, pattern: "leaves" }, { color: dark, pattern: "leaves" },
];

/** Krone aus Blättern: oben hell, unten dunkel. */
export function crown(b: Builder, x: number, y: number, z: number, rx: number, ry: number, rz: number, [light, middle, dark]: Leaves) {
  b.blob(x, y, z, rx, ry, rz, (_, height) => {
    const share = (height - y) / ry + (b.random() - 0.5) * 0.6;
    return share > 0.35 ? light : share < -0.3 ? dark : middle;
  });
}

export function broadleaf(b: Builder, x: number, z: number, colors: Leaves, { height = 4, radius = 2.9, trunk = LOG } = {}) {
  const y = b.surface(x, z) + 1;
  b.box(x, y, z, x, y + height, z, trunk);
  const root: Material = { color: trunk.color, pattern: "slats" };
  for (const side of ["+x", "-x", "+z", "-z"] as const) b.onWall(side, x, y, z, [0.2, 0, 0.8, 0.3 + b.random() * 0.4], 0.25, root);
  crown(b, x, y + height + 0.6, z, radius, radius * 0.82, radius, colors);
  const [a, c] = [b.random() < 0.5 ? 1 : -1, b.random() < 0.5 ? 1 : -1];
  crown(b, x + a * radius * 0.62, y + height - 0.4, z + c * radius * 0.35, radius * 0.62, radius * 0.5, radius * 0.62, colors);
  crown(b, x - a * radius * 0.4, y + height + 0.2, z - c * radius * 0.65, radius * 0.6, radius * 0.5, radius * 0.6, colors);
}

/** Nadelbaum aus Kränzen, die nach oben kleiner werden; mit `snow` liegt auf jedem Kranz Schnee. */
export function spruce(b: Builder, x: number, z: number, height: number, [light, middle, dark]: Leaves, snow?: Material) {
  const y = b.surface(x, z) + 1;
  b.box(x, y, z, x, y + 1, z, { color: "#5b3f2b", trim: "#a07a50", pattern: "log" });
  for (let k = 0; k < height; k++) {
    const left = height - k;
    const reach = left === 1 ? 0 : Math.min(3, left * 0.42) - (k % 2 ? 0.9 : 0);
    for (let a = -3; a <= 3; a++)
      for (let c = -3; c <= 3; c++) {
        if (Math.hypot(a, c) > reach + 0.35) continue;
        const outside = Math.hypot(a, c) > reach - 0.8;
        b.set(x + a, y + 1 + k, z + c, k % 2 ? middle : outside && b.random() < 0.4 ? light : k < 2 ? dark : middle);
        if (snow && outside && k % 2 === 0 && b.random() < 0.85) b.part(x + a, y + 2 + k, z + c, x + a + 1, y + 2.2 + k, z + c + 1, snow);
      }
  }
  b.post(x, y + height + 1, z, y + height + 1.7, 0.4, snow ?? light);
}

export function palm(b: Builder, x: number, z: number, height: number, lean: -1 | 0 | 1, [light, middle, dark]: Leaves) {
  const y = b.surface(x, z) + 1;
  const bark: Material = { color: "#a8814f", trim: "#d8b67e", pattern: "log" };
  let top = x;
  for (let k = 0; k < height; k++) {
    if (k === Math.ceil(height / 2)) top += lean;
    b.post(top, y + k, z, y + k + 1, k === 0 ? 1 : 0.76, bark);
  }
  const up = y + height;
  b.set(top, up, z, middle);
  for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    b.set(top + a, up, z + c, light);
    b.set(top + 2 * a, up, z + 2 * c, middle);
    b.part(top + 3 * a + 0.1, up - 0.5, z + 3 * c + 0.1, top + 3 * a + 0.9, up + 0.5, z + 3 * c + 0.9, dark);
  }
  for (const [a, c] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    b.part(top + a, up + 0.3, z + c, top + a + 1, up + 1, z + c + 1, light);
    b.part(top + 2 * a + 0.1, up - 0.3, z + 2 * c + 0.1, top + 2 * a + 0.9, up + 0.4, z + 2 * c + 0.9, middle);
  }
  const nut: Material = { color: "#6b4526" };
  b.part(top + 1.05, up - 0.5, z + 0.1, top + 1.5, up, z + 0.55, nut);
  b.part(top + 0.1, up - 0.5, z + 1.05, top + 0.55, up, z + 1.5, nut);
}

// ---------- Kleine Pflanzen ----------

export function flower(b: Builder, x: number, z: number, color: string, eye = "#ffe08a") {
  const y = b.surface(x, z) + 1;
  const [dx, dz] = [(b.random() - 0.5) * 0.4, (b.random() - 0.5) * 0.4];
  b.part(x + dx + 0.44, y, z + dz + 0.44, x + dx + 0.56, y + 0.45, z + dz + 0.56, STEM_GREEN);
  b.part(x + dx + 0.3, y + 0.42, z + dz + 0.3, x + dx + 0.7, y + 0.66, z + dz + 0.7, { color });
  b.part(x + dx + 0.42, y + 0.66, z + dz + 0.42, x + dx + 0.58, y + 0.74, z + dz + 0.58, { color: eye });
}

export function tuft(b: Builder, x: number, z: number, color: string, height = 0.6) {
  const y = b.surface(x, z) + 1;
  for (const [dx, dz, share] of [[0.18, 0.3, 0.7], [0.45, 0.62, 1], [0.7, 0.22, 0.85], [0.62, 0.45, 0.55]])
    b.part(x + dx, y, z + dz, x + dx + 0.14, y + height * share, z + dz + 0.14, { color });
}

export function bush(b: Builder, x: number, z: number, [light, middle]: Leaves, berries?: string) {
  const y = b.surface(x, z) + 1;
  b.part(x + 0.05, y, z + 0.05, x + 0.95, y + 0.7, z + 0.95, middle);
  b.part(x + 0.2, y + 0.7, z + 0.2, x + 0.8, y + 0.95, z + 0.8, light);
  if (!berries) return;
  for (const [a, c] of [[0.95, 0.25], [0.95, 0.65], [0.3, 0.95], [0.7, 0.95]]) b.part(x + a - 0.06, y + 0.35, z + c - 0.06, x + a + 0.08, y + 0.5, z + c + 0.08, { color: berries });
}

export function boulder(b: Builder, x: number, z: number, material: Material, size = 1) {
  const y = b.surface(x, z) + 1;
  b.part(x + 0.05, y, z + 0.1, x + size - 0.05, y + size * 0.6, z + size - 0.1, material);
  b.part(x + size * 0.25, y, z + size * 0.55, x + size * 1.1, y + size * 0.38, z + size * 1.15, material);
}

/** Kürbis mit Rippen und Stiel, wie im Zeichen des Launchers. */
export function pumpkin(b: Builder, x: number, z: number, size = 0.86) {
  const y = b.surface(x, z) + 1;
  b.post(x, y, z, y + size * 0.94, size, { color: "#f5851b", trim: "#c4600e", pattern: "pumpkin" });
  b.post(x, y + size * 0.94, z, y + size * 0.94 + 0.24, 0.2, { color: "#6d9741" });
}

// ---------- Holz ----------

/** Zaun von einer Spalte zur anderen, entlang einer Achse. */
export function fence(b: Builder, [x0, z0]: readonly [number, number], [x1, z1]: readonly [number, number], wood: Material = OAK) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
  const alongX = x0 !== x1;
  for (let i = 0; i <= steps; i++) {
    const [x, z] = [Math.min(x0, x1) + (alongX ? i : 0), Math.min(z0, z1) + (alongX ? 0 : i)];
    const y = b.surface(x, z) + 1;
    b.post(x, y, z, y + 1, 0.26, wood);
    if (i === steps) return;
    for (const rail of [0.38, 0.72])
      if (alongX) b.part(x + 0.5, y + rail, z + 0.43, x + 1.5, y + rail + 0.14, z + 0.57, wood);
      else b.part(x + 0.43, y + rail, z + 0.5, x + 0.57, y + rail + 0.14, z + 1.5, wood);
  }
}

/** Hängende Laterne; `y` ist ihre Oberkante. */
export function hangingLantern(b: Builder, x: number, y: number, z: number, light: Material = FLAME) {
  b.part(x + 0.46, y - 0.25, z + 0.46, x + 0.54, y, z + 0.54, IRON_BAR);
  b.part(x + 0.3, y - 0.35, z + 0.3, x + 0.7, y - 0.25, z + 0.7, IRON_BAR);
  b.part(x + 0.34, y - 0.75, z + 0.34, x + 0.66, y - 0.35, z + 0.66, light);
  b.part(x + 0.3, y - 0.83, z + 0.3, x + 0.7, y - 0.75, z + 0.7, IRON_BAR);
}

/** Laternenpfahl; mit `lit` erhellt er nachts seine Umgebung. */
export function lanternPost(b: Builder, x: number, z: number, { height = 3, wood = DARK_OAK, lit = false, light = FLAME } = {}) {
  const y = b.surface(x, z) + 1;
  b.post(x, y, z, y + height, 0.3, wood);
  b.part(x + 0.35, y + height - 0.3, z + 0.4, x + 0.65, y + height - 0.05, z + 1.75, wood);
  hangingLantern(b, x, y + height - 0.3, z + 1, light);
  if (lit) b.lamp(x + 0.9, y + height - 0.6, z + 1.9);
}

export function crate(b: Builder, x: number, y: number, z: number, size = 0.9) {
  b.post(x, y, z, y + size, size, { color: "#b98a52", trim: "#7d5530", pattern: "crate" });
}

export function barrel(b: Builder, x: number, z: number, y = b.surface(x, z) + 1) {
  b.post(x, y, z, y + 0.95, 0.78, { color: "#9a6a3b", pattern: "slats" });
  for (const band of [0.18, 0.66]) b.post(x, y + band, z, y + band + 0.12, 0.84, IRON_BAR);
}

export function hay(b: Builder, x: number, y: number, z: number) {
  b.set(x, y, z, { color: "#e2b83c", trim: "#b5532f", pattern: "straw" });
}

// ---------- Häuser ----------

export function windowOn(b: Builder, side: Side, x: number, y: number, z: number, { pane = PANE, shutter = undefined as Material | undefined, box = undefined as string | undefined } = {}) {
  b.set(x, y, z, pane);
  b.onWall(side, x, y, z, [-0.08, -0.12, 1.08, 0.04], 0.22, TIMBER);
  b.onWall(side, x, y, z, [-0.04, 0.96, 1.04, 1.1], 0.14, TIMBER);
  if (shutter) for (const a of [-0.46, 1.04]) b.onWall(side, x, y, z, [a, 0.02, a + 0.42, 0.98], 0.1, shutter);
  if (!box) return;
  b.onWall(side, x, y, z, [0, -0.36, 1, -0.1], 0.34, OAK);
  for (const a of [0.08, 0.4, 0.72]) b.onWall(side, x, y, z, [a, -0.1, a + 0.22, 0.14], 0.24, { color: box }, 0.06);
}

export function doorOn(b: Builder, side: Side, x: number, y: number, z: number, wood: Material = { color: "#8a5830", pattern: "slats" }) {
  b.onWall(side, x, y, z, [-0.06, 0, 1.06, 2.08], 0.06, TIMBER);
  b.onWall(side, x, y, z, [0.06, 0, 0.94, 1.96], 0.12, wood);
  b.onWall(side, x, y, z, [0.72, 0.9, 0.84, 1.02], 0.2, { color: "#f1c453" });
}

/**
 * Satteldach aus halben Stufen über der Grundfläche in Blockkanten; der First läuft entlang `along`. Die Giebel darunter
 * füllt `wall`, `eave` ist der Überstand.
 */
export function gable(
  b: Builder,
  [x0, z0, x1, z1]: readonly [number, number, number, number],
  y: number,
  along: "x" | "z",
  { roof, edge, wall, eave = 0.8, snow }: { roof: Material; edge: Material; wall: Material; eave?: number; snow?: Material },
) {
  const [length0, length1, span0, span1] = along === "x" ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
  const put = (from: number, to: number, low: number, high: number, near: number, far: number, material: Material) =>
    along === "x" ? b.part(from, low, near, to, high, far, material) : b.part(near, low, from, far, high, to, material);
  const [near, far] = [span0 - eave, span1 + eave];
  const rows = Math.ceil(far - near);
  for (let i = 0; i < rows; i++) {
    const [low, inset] = [y - eave * 0.5 + i * 0.5, i * 0.5];
    const [a, c] = [near + inset, far - inset];
    if (c - a < 0.2) break;
    const courses = c - a <= 2 ? [[a, c]] : [[a, a + 1], [c - 1, c]];
    for (const [from, to] of courses) {
      put(length0 - eave, length1 + eave, low, low + 0.5, from, to, roof);
      if (snow) put(length0 - eave - 0.05, length1 + eave + 0.05, low + 0.5, low + 0.68, from - 0.05, to + 0.05, snow);
      for (const end of [length0 - eave - 0.12, length1 + eave - 0.12]) put(end, end + 0.24, low - 0.12, low + 0.56, from, to, edge);
    }
    if (c - a <= 2) break;
    if (low + 0.5 > y) for (const end of [length0, length1 - 1]) put(end, end + 1, Math.max(low, y), low + 0.5, a + 0.9, c - 0.9, wall);
  }
}
