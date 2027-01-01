import type { Builder, Material } from "./builder.ts";
import { FLAME, IRON_BAR } from "./materials.ts";
import { boulder, crown, leaves } from "./props.ts";

const RACK: Material = { color: "#8e3a38", pattern: "rock" };
const DEEP_RACK: Material = { color: "#6f2b2e", pattern: "rock" };
const NYLIUM: Material = { color: "#c2343f", trim: "#8e3a38", pattern: "turf" };
const BRICKS: Material = { color: "#4a2329", trim: "#2f151b", pattern: "brick" };
const PALE_BRICKS: Material = { color: "#5d2c32", pattern: "masonry" };
const BASALT: Material = { color: "#5a5761", pattern: "column" };
const BLACKSTONE: Material = { color: "#3b3640", pattern: "cobble" };
const GLOWSTONE: Material = { color: "#ffc861", trim: "#fff0b8", pattern: "spots", glows: true };
const LAVA: Material = { color: "#ff7a1f", trim: "#ffc23d", pattern: "melt", glows: true };
const OBSIDIAN: Material = { color: "#2c2140", pattern: "rock" };
const PORTAL: Material = { color: "#a04df0", trim: "#cf9bff", pattern: "melt", glows: true };
const CRIMSON = leaves("#d9404b", "#b32a38", "#8a1d2c");
const STALK: Material = { color: "#7b3152", trim: "#b4527d", pattern: "log" };

function fungus(b: Builder, x: number, z: number, height: number, radius: number) {
  const y = b.surface(x, z) + 1;
  b.box(x, y, z, x, y + height, z, STALK);
  crown(b, x, y + height, z, radius, 1.7, radius, CRIMSON);
  crown(b, x, y + height + 1.4, z, radius * 0.6, 1.2, radius * 0.6, CRIMSON);
  for (const [a, c] of [[1, 0], [0, 1], [-1, 1], [1, -1]]) {
    const [px, pz] = [x + a * Math.round(radius - 1), z + c * Math.round(radius - 1)];
    b.part(px + 0.2, y + height - 2.4 + b.random(), pz + 0.2, px + 0.8, y + height - 0.6, pz + 0.8, CRIMSON[2]);
  }
  b.part(x + 1.05, y + height - 1.2, z + 0.2, x + 1.75, y + height - 0.5, z + 0.9, GLOWSTONE);
}

export function nether(b: Builder) {
  const lake = (x: number, z: number) => Math.hypot((x - 14) * 0.8, z - 16.5) + (b.noise(x, z, 3) - 0.5) * 2.6;
  const cliff = (x: number, z: number) => 12 - Math.min(x * 1.5, z * 1.5) * 1.6 - Math.abs(x - z) * 0.12 + (b.noise(x, z, 2.6) - 0.5) * 5;
  b.ground(
    (x, z) => Math.max(0, Math.min(11, Math.floor(cliff(x, z))), lake(x, z) > 7 && b.noise(x + 5, z + 1, 4) > 0.6 ? 1 : 0),
    (x, y) => (y > 3 ? RACK : b.random() < 0.72 && lake(x, 12) > 0 ? NYLIUM : RACK),
    (x, y, z) => ((x + y * 3 + z) % 13 === 0 ? { ...RACK, trim: "#f0e2d2", pattern: "ore" } : RACK),
    (x, y, z) => ((x * 5 + y * 3 + z * 7) % 23 === 0 ? { ...DEEP_RACK, trim: "#ffcf57", pattern: "ore" } : DEEP_RACK),
  );
  for (const block of b.blocks.values()) if (block.y > 0 && b.has(block.x, block.y + 1, block.z)) Object.assign(block, block.y % 5 === 4 ? BLACKSTONE : RACK);

  // Lavasee, dunkler Rand, Lavafall aus der Wand
  b.asGround(() => {
    for (let x = 0; x < 24; x++) for (let z = 0; z < 24; z++) {
      const off = lake(x, z);
      if (off < 4.9) {
        for (let y = b.surface(x, z); y >= 0; y--) b.remove(x, y, z);
        b.set(x, -1, z, LAVA);
        b.set(x, -2, z, LAVA);
      } else if (off < 6) b.set(x, b.surface(x, z), z, BLACKSTONE);
    }
  });
  const fall = 8;
  let wall = 0;
  while (wall < 10 && b.surface(fall, wall + 1) > 2) wall++;
  const lip = b.surface(fall, wall);
  b.part(fall + 0.05, 1, wall + 1, fall + 1.95, lip + 0.9, wall + 1.35, LAVA);
  b.part(fall + 0.05, lip + 0.9, wall - 1, fall + 1.95, lip + 1.1, wall + 1.35, LAVA);
  b.asGround(() => {
    for (let z = wall + 1; z < 14; z++) for (const x of [fall, fall + 1]) if (lake(x, z) >= 4.9) {
      for (let y = b.surface(x, z); y >= 0; y--) b.remove(x, y, z);
      b.set(x, 0, z, LAVA);
    }
  });
  b.lamp(fall + 1, 3, wall + 3.4);
  b.lamp(14.5, 1.4, 17);

  // Festungsbrücke auf Bögen
  const deck = 6;
  for (let x = 5; x < 24; x++) {
    for (const z of [8, 9, 10]) if (!b.has(x, deck, z)) b.set(x, deck, z, z === 9 ? PALE_BRICKS : BRICKS);
    for (const z of [8, 10]) {
      b.part(x, deck + 1, z + (z === 8 ? 0 : 0.6), x + 1, deck + 1.5, z + (z === 8 ? 0.4 : 1), BRICKS);
      if (x % 2) b.part(x + 0.2, deck + 1.5, z + (z === 8 ? 0 : 0.6), x + 0.8, deck + 2.1, z + (z === 8 ? 0.4 : 1), PALE_BRICKS);
    }
  }
  for (const x of [12, 19]) for (const z of [8, 10]) b.box(x, b.surface(x, z) + 1, z, x + 1, deck - 1, z, BRICKS);
  for (const x of [12, 19]) b.box(x, deck - 1, 9, x + 1, deck - 1, 9, BRICKS);
  for (const [x, drop] of [[11, 1], [14, 1], [18, 1], [21, 1]]) for (const z of [8, 10]) for (let k = 0; k < drop; k++) b.set(x, deck - 1 - k, z, BRICKS);
  for (const [x, z] of [[13, 8.1], [19, 8.1], [16, 10.6]]) {
    b.part(x + 0.4, deck + 1.5, z + 0.05, x + 0.6, deck + 2.6, z + 0.25, IRON_BAR);
    b.part(x + 0.28, deck + 2.6, z - 0.08, x + 0.72, deck + 3.1, z + 0.36, FLAME);
  }
  b.lamp(16.5, 8.6, 12.4);
  // Turm am rechten Ende
  b.box(20, deck + 1, 7, 23, deck + 5, 7, BRICKS);
  for (const x of [20, 23]) b.box(x, deck + 1, 7, x, deck + 5, 11, BRICKS);
  b.box(20, deck + 1, 11, 23, deck + 5, 11, BRICKS);
  b.clear(20, deck + 1, 9, 20, deck + 3, 9);
  for (const x of [21, 22]) b.box(x, deck + 2, 11, x, deck + 3, 11, { color: "#ff9a3c", trim: "#2f151b", pattern: "window", glows: true });
  b.box(23, deck + 2, 9, 23, deck + 3, 9, { color: "#ff9a3c", trim: "#2f151b", pattern: "window", glows: true });
  b.part(19.6, deck + 6, 6.6, 24.4, deck + 6.5, 12.4, PALE_BRICKS);
  for (let i = 0; i < 5; i++) for (const [x, z] of [[19.6 + i * 1.02, 6.6], [19.6 + i * 1.02, 11.7], [19.6, 6.6 + i * 1.27], [23.7, 6.6 + i * 1.27]]) b.part(x, deck + 6.5, z, x + 0.7, deck + 7.2, z + 0.7, BRICKS);
  for (const z of [7, 11]) for (const x of [20, 23]) b.box(x, b.surface(x, z) + 1, z, x, deck, z, BRICKS);
  b.box(20, deck, 7, 23, deck, 11, BRICKS);

  // Portal
  const [px, pz] = [2, 17];
  const py = b.surface(px, pz) + 1;
  b.asGround(() => { for (let x = 0; x < 7; x++) for (let z = 16; z < 20; z++) if (b.random() < 0.7) b.pave(x, z, BLACKSTONE); });
  b.box(px, py, pz, px + 3, py + 4, pz, OBSIDIAN);
  b.clear(px + 1, py + 1, pz, px + 2, py + 3, pz);
  b.part(px + 1, py + 1, pz + 0.35, px + 3, py + 4, pz + 0.65, PORTAL);
  b.remove(px + 3, py + 4, pz);
  b.part(px + 3.1, py + 4, pz + 0.1, px + 3.7, py + 4.4, pz + 0.7, { color: "#8f5fe0", glows: true });
  b.lamp(px + 2.4, py + 2.4, pz + 2.6);

  fungus(b, 4, 12, 6, 2.9);
  fungus(b, 21, 19, 5, 2.7);
  fungus(b, 8, 21, 3, 2);
  for (const [x, z, tall] of [[1, 22, 5], [2, 22, 3], [1, 23, 4], [2, 23, 6], [3, 23, 2], [0, 21, 2], [23, 14, 4], [22, 14, 2], [23, 15, 6], [23, 13, 3], [22, 15, 3]]) {
    const y = b.surface(x, z) + 1;
    b.box(x, y, z, x, y + tall - 1, z, BASALT);
  }
  for (const [x, z] of [[12, 21], [18, 21], [6, 19], [17, 13]]) boulder(b, x, z, BLACKSTONE, 1);
  // Kleine Gewächse und Glut
  for (const [x, z] of [[6, 15], [10, 22], [19, 22], [22, 17], [5, 21], [9, 13], [23, 21], [15, 23], [1, 14]]) {
    const y = b.surface(x, z) + 1;
    b.part(x + 0.42, y, z + 0.42, x + 0.58, y + 0.55, z + 0.58, { color: "#f0dcc8" });
    b.part(x + 0.22, y + 0.5, z + 0.22, x + 0.78, y + 0.85, z + 0.78, { color: "#e0453f", trim: "#ffd9b0", pattern: "spots" });
  }
  for (const [x, z] of [[5, 7], [2, 9], [10, 3]]) {
    const y = b.surface(x, z);
    b.set(x, y, z, GLOWSTONE);
  }
}
