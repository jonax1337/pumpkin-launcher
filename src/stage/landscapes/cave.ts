import type { Builder, Material } from "./builder.ts";
import { COAL, DARK_OAK, FLAME, GOLD_ORE, IRON, IRON_BAR, LOG, OAK, scatter, waterOf } from "./materials.ts";
import { barrel, boulder, crate, hangingLantern } from "./props.ts";

const STONE: Material = { color: "#7f8492", pattern: "stone" };
const DARK: Material = { color: "#5d6170", pattern: "rock" };
const MOSS: Material = { color: "#6fa04a", trim: "#7f8492", pattern: "turf" };
const WATER = waterOf("#2f9fd0", "#d8fbff");
const AMETHYST: Material = { color: "#b07bf2", pattern: "ice", glows: true };
const TEAL: Material = { color: "#5fe6d2", pattern: "ice", glows: true };

const ORES = [COAL, IRON, GOLD_ORE, { ...STONE, trim: "#64e3e8", pattern: "ore" }, { ...STONE, trim: "#5fd77a", pattern: "ore" }, { ...STONE, trim: "#e5484d", pattern: "ore" }] as const satisfies readonly Material[];

/** Büschel aus Kristallen, das in verschiedene Richtungen wächst. */
function cluster(b: Builder, x: number, y: number, z: number, size: number, material: Material) {
  const pale: Material = { ...material, color: material === TEAL ? "#b5fff2" : "#dcc2ff" };
  b.part(x + 0.25, y, z + 0.25, x + 0.85, y + size, z + 0.85, material);
  b.part(x + 0.4, y + size, z + 0.4, x + 0.7, y + size + 0.35, z + 0.7, pale);
  b.part(x + 0.8, y, z - 0.1, x + 1.25, y + size * 0.62, z + 0.35, pale);
  b.part(x - 0.2, y, z + 0.6, x + 0.25, y + size * 0.5, z + 1.05, pale);
  b.part(x + 0.7, y, z + 0.85, x + 1.1, y + size * 0.38, z + 1.25, material);
}

export function cave(b: Builder) {
  const lake = (x: number, z: number) => Math.hypot((x - 15.5) * 0.85, z - 17) + (b.noise(x, z, 3) - 0.5) * 2.4;
  /** Die beiden Rückwände, nach oben hin überhängend. */
  const wall = (x: number, z: number) => Math.min(x, z) + (b.noise(x * 0.9, z * 0.9, 2.4) - 0.5) * 2.4;
  const rockAt = (x: number, y: number, z: number): Material => {
    const chance = scatter(x, y, z);
    if (chance < 0.07) return ORES[Math.floor(chance * 85)] ?? STONE;
    return b.noise(x + y * 1.7, z + y * 1.3, 2.8) > 0.58 ? DARK : STONE;
  };
  b.ground(
    (x, z) => {
      const near = wall(x, z);
      if (near < 2.2) return 13 - Math.floor(b.noise(x + 2, z + 8, 3) * 3);
      if (near < 3.6) return 3;
      return near < 5 && b.noise(x, z, 3) > 0.4 ? 1 : 0;
    },
    (x, y, z) => (y < 4 && b.noise(x + 11, z + 4, 3) > 0.5 ? MOSS : y > 9 ? { color: "#7cc24a", trim: "#7f8492", pattern: "turf" } : rockAt(x, y, z)),
    rockAt,
    (x, y, z) => (y < -4 ? { ...DARK, color: "#4b4e5c" } : rockAt(x, y, z)),
  );
  // Überhang der Decke mit Tropfsteinen
  b.asGround(() => {
    for (let x = 0; x < 24; x++) for (let z = 0; z < 24; z++) {
      const near = wall(x, z);
      if (near < 2.2 || near > 5.4 - Math.abs(x - z) * 0.05 || b.surface(x, z) > 5) continue;
      const low = 10 + Math.floor((near - 2) * 0.5);
      for (let y = low; y <= 12; y++) b.set(x, y, z, y === 12 ? { color: "#7cc24a", trim: "#7f8492", pattern: "turf" } : rockAt(x, y, z));
    }
  });
  const hang = (x: number, z: number, length: number) => {
    let y = 12;
    while (y > 5 && b.has(x, y, z)) y--;
    if (y < 7) return;
    b.post(x, y + 1 - length * 0.45, z, y + 1, 0.8, STONE);
    b.post(x, y + 1 - length * 0.8, z, y + 1 - length * 0.45, 0.5, STONE);
    b.post(x, y + 1 - length, z, y + 1 - length * 0.8, 0.24, DARK);
  };
  for (const [x, z, length] of [[4, 4, 3.4], [7, 3, 2.4], [11, 4, 3], [15, 3, 2], [3, 8, 2.8], [4, 12, 2.2], [3, 16, 3], [18, 4, 2.6], [5, 6, 1.8], [9, 4, 1.6], [21, 3, 2.2], [4, 19, 2]]) hang(x, z, length);

  // See, von unten beleuchtet
  for (let x = 0; x < 24; x++) for (let z = 0; z < 24; z++) {
    const off = lake(x, z);
    if (off < 4.8) b.flood(x, z, -1, off < 2.6 ? -4 : -3, WATER, scatter(x, 1, z) < 0.16 ? { ...TEAL, pattern: "spots", trim: "#c9fff6" } : DARK);
  }
  // Wasserfall aus der rechten Wand
  const fx = 15;
  let wz = 0;
  while (wz < 8 && b.surface(fx, wz + 1) > 5) wz++;
  b.part(fx + 0.1, 0.6, wz + 1, fx + 1.9, 8.2, wz + 1.3, { color: "#6cc9ee", trim: "#e6fbff", pattern: "gills", clear: true });
  for (let z = wz + 1; z < 14; z++) for (const x of [fx, fx + 1]) if (lake(x, z) >= 4.8) b.flood(x, z, 0, -1, WATER, DARK);

  // Schienen auf einem Damm mit Stützbalken
  for (let z = 5; z < 24; z++) {
    const y = Math.max(0, b.surface(7, z), b.surface(8, z)) + 1;
    b.part(6.9, y, z + 0.1, 9.1, y + 0.1, z + 0.38, DARK_OAK);
    b.part(6.9, y, z + 0.6, 9.1, y + 0.1, z + 0.88, DARK_OAK);
    for (const x of [7.3, 8.55]) b.part(x, y + 0.1, z, x + 0.14, y + 0.24, z + 1, IRON_BAR);
  }
  for (const z of [6, 12, 19]) {
    const y = Math.max(b.surface(6, z), b.surface(9, z)) + 1;
    for (const x of [6.1, 9.6]) b.part(x, y - 1, z + 0.35, x + 0.35, y + 4, z + 0.7, LOG);
    b.part(5.8, y + 4, z + 0.3, 10.25, y + 4.4, z + 0.75, LOG);
    hangingLantern(b, 7.5, y + 4, z);
  }
  b.lamp(8, 4, 14.4);
  const cart = b.surface(7, 15) + 1;
  b.part(7, cart + 0.4, 14.6, 9, cart + 1.4, 17, { color: "#8a8f9b", pattern: "plate" });
  b.part(7.15, cart + 1.4, 14.75, 8.85, cart + 1.6, 16.85, { ...STONE, trim: "#ffd34d", pattern: "ore" });
  b.part(7.5, cart + 1.6, 15.2, 8.4, cart + 1.95, 16.2, { ...STONE, trim: "#64e3e8", pattern: "ore" });
  for (const z of [14.9, 16.2]) b.part(6.95, cart + 0.2, z, 9.05, cart + 0.55, z + 0.45, IRON_BAR);

  // Lager der Bergleute
  crate(b, 11, b.surface(11, 21) + 1, 21);
  crate(b, 11, b.surface(11, 22) + 1, 22, 0.75);
  barrel(b, 10, 22);
  const table = b.surface(5, 20, 8) + 1;
  b.part(4.4, table, 20, 6.2, table + 0.7, 21, OAK);
  b.part(4.7, table + 0.7, 20.3, 5.2, table + 1.15, 20.8, FLAME);

  // Kristalle
  for (const [x, z, size, kind] of [[12, 6, 3, AMETHYST], [14, 7, 1.6, AMETHYST], [21, 6, 3.4, TEAL], [22, 8, 1.8, TEAL], [4, 10, 2.6, AMETHYST], [19, 5, 1.8, AMETHYST], [21, 21, 2.2, TEAL], [4, 17, 1.8, TEAL], [12, 12, 1.4, TEAL], [22, 14, 1.6, AMETHYST]] as const) cluster(b, x, b.surface(x, z, 8) + 1, z, size, kind);
  for (const [x, z, y] of [[2, 14, 6], [2, 6, 7]]) if (b.has(x, y, z)) b.set(x, y, z, { color: "#b07bf2", trim: "#efe0ff", pattern: "spots", glows: true });
  b.lamp(13.4, 3.4, 8.6);
  b.lamp(21, 3.4, 9);
  b.lamp(16, 1, 17);

  // Leuchtpilze und Tropfsteine am Boden
  for (const [x, z, color] of [[5, 13, "#7ff0df"], [6, 22, "#7ff0df"], [10, 10, "#ffb36b"], [18, 10, "#7ff0df"], [5, 18, "#ffb36b"], [20, 11, "#ffb36b"], [13, 23, "#7ff0df"], [23, 18, "#ffb36b"], [5, 9, "#ffb36b"]] as const) {
    const y = b.surface(x, z, 8) + 1;
    b.part(x + 0.42, y, z + 0.42, x + 0.58, y + 0.7, z + 0.58, { color: "#ece4d2" });
    b.part(x + 0.18, y + 0.62, z + 0.18, x + 0.82, y + 0.92, z + 0.82, { color, glows: true });
    b.part(x + 0.8, y, z + 0.75, x + 0.9, y + 0.35, z + 0.85, { color: "#ece4d2" });
    b.part(x + 0.68, y + 0.3, z + 0.63, x + 1.02, y + 0.48, z + 0.97, { color, glows: true });
  }
  for (const [x, z, tall] of [[11, 8, 1.8], [23, 11, 2.2], [6, 10, 1.6], [23, 22, 1.4], [16, 7, 1.2]]) {
    const y = b.surface(x, z, 8) + 1;
    b.post(x, y, z, y + tall * 0.5, 0.8, STONE);
    b.post(x, y + tall * 0.5, z, y + tall, 0.42, STONE);
  }
  for (const [x, z] of [[18, 22], [10, 17], [22, 17], [6, 23], [12, 15]]) boulder(b, x, z, DARK, 0.9 + b.random() * 0.5);
}
