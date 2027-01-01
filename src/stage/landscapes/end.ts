import type { Builder, Material } from "./builder.ts";
import { IRON_BAR } from "./materials.ts";
import { boulder } from "./props.ts";

const STONE: Material = { color: "#dfe0a4", pattern: "rock" };
const SHADED: Material = { color: "#c5c58a", pattern: "rock" };
const DEEP: Material = { color: "#a5a472", pattern: "stone" };
const OBSIDIAN: Material = { color: "#2b2140", pattern: "rock" };
const PURPUR: Material = { color: "#a974a9", pattern: "masonry" };
const PILLAR: Material = { color: "#b583b5", pattern: "gills" };
const TILES: Material = { color: "#8f5b93", pattern: "shingle" };
const ENDER: Material = { color: "#3fc7b0", trim: "#c8fff0", pattern: "spots", glows: true };
const ROD: Material = { color: "#fff4df", glows: true };
const PANE: Material = { color: "#f2a9ff", trim: "#6d4370", pattern: "window", glows: true };

/** Stachelige Pflanze, die sich nach oben verzweigt. */
function chorus(b: Builder, x: number, y: number, z: number, height: number, spread = 1) {
  const stem: Material = { color: "#7a4d86", pattern: "gills" };
  b.post(x, y, z, y + height, 0.5, stem);
  for (const [a, c, at] of [[1, 0, 0.45], [0, 1, 0.7], [-1, 0, 0.85], [0, -1, 0.55]]) {
    const low = y + height * at;
    const tall = height * (1 - at) + 0.8 * spread;
    b.part(x + 0.3 + Math.min(0, a) * 0.8, low, z + 0.3 + Math.min(0, c) * 0.8, x + 0.7 + Math.max(0, a) * 0.8, low + 0.4, z + 0.7 + Math.max(0, c) * 0.8, stem);
    b.part(x + 0.3 + a * 0.8, low + 0.4, z + 0.3 + c * 0.8, x + 0.7 + a * 0.8, low + tall, z + 0.7 + c * 0.8, stem);
    b.part(x + 0.15 + a * 0.8, low + tall, z + 0.15 + c * 0.8, x + 0.85 + a * 0.8, low + tall + 0.6, z + 0.85 + c * 0.8, { color: "#e3b7ea", trim: "#ffffff", pattern: "spots" });
  }
  b.post(x, y + height, z, y + height + 0.7, 0.75, { color: "#e3b7ea", trim: "#ffffff", pattern: "spots" });
}

function crystalTower(b: Builder, x: number, z: number, height: number, caged: boolean) {
  const y = b.surface(x, z) + 1;
  for (let a = -1; a <= 2; a++) for (let c = -1; c <= 2; c++) if ((a > -1 && a < 2) || (c > -1 && c < 2)) b.box(x + a, y - 1, z + c, x + a, y + height - 1, z + c, OBSIDIAN);
  const top = y + height;
  b.part(x + 0.5, top, z + 0.5, x + 1.5, top + 0.3, z + 1.5, { color: "#6b6875", pattern: "stone" });
  b.part(x + 0.55, top + 0.6, z + 0.55, x + 1.45, top + 1.5, z + 1.45, { color: "#ff9df0", trim: "#ffffff", pattern: "ice", glows: true });
  b.part(x + 0.75, top + 0.4, z + 0.75, x + 1.25, top + 1.75, z + 1.25, { color: "#ffd9fa", glows: true });
  if (caged) {
    for (const [a, c] of [[-0.1, -0.1], [2, -0.1], [-0.1, 2], [2, 2], [0.95, -0.1], [-0.1, 0.95], [2, 0.95], [0.95, 2]]) b.part(x + a, top, z + c, x + a + 0.1, top + 2.3, z + c + 0.1, IRON_BAR);
    b.part(x - 0.1, top + 2.2, z - 0.1, x + 2.1, top + 2.32, z + 2.1, IRON_BAR);
  }
  b.lamp(x + 1, top + 1, z + 3.6);
}

export function end(b: Builder) {
  const paint = (x: number, _: number, z: number) => (b.noise(x, z, 2.5) > 0.62 ? SHADED : STONE);
  b.island(11, 0, 11.5, 11.4, 9, paint, STONE, (x, y, z) => ((x + y * 2 + z * 3) % 7 === 0 ? { ...DEEP, trim: "#8f8e60", pattern: "ore" } : DEEP));
  b.island(21, 3, 20.5, 2.8, 4, paint, STONE, DEEP);
  b.asGround(() => {
    for (let x = 0; x < 24; x++) for (let z = 0; z < 24; z++) {
      if (!b.has(x, 0, z)) continue;
      const rise = 5.6 - Math.hypot(x - 6.5, z - 6) + (b.noise(x, z, 2) - 0.5) * 1.4;
      for (let y = 1; y <= Math.min(2, Math.floor(rise)); y++) b.set(x, y, z, paint(x, y, z));
    }
  });

  // Purpurturm mit Seitenflügel
  const [tx, tz] = [4, 3];
  const y = 3;
  b.box(tx, y, tz, tx + 5, y + 4, tz + 5, PURPUR);
  for (const x of [tx, tx + 5]) for (const z of [tz, tz + 5]) b.box(x, y, z, x, y + 4, z, PILLAR);
  b.part(tx - 0.4, y + 5, tz - 0.4, tx + 6.4, y + 5.5, tz + 6.4, TILES);
  b.box(tx + 1, y + 5, tz + 1, tx + 4, y + 9, tz + 4, PURPUR);
  for (const x of [tx + 1, tx + 4]) for (const z of [tz + 1, tz + 4]) b.box(x, y + 5, z, x, y + 9, z, PILLAR);
  b.part(tx + 0.4, y + 10, tz + 0.4, tx + 5.6, y + 10.5, tz + 5.6, TILES);
  b.part(tx + 1, y + 10.5, tz + 1, tx + 5, y + 11.1, tz + 5, TILES);
  b.part(tx + 1.7, y + 11.1, tz + 1.7, tx + 4.3, y + 11.8, tz + 4.3, TILES);
  b.part(tx + 2.85, y + 11.8, tz + 2.85, tx + 3.15, y + 13.8, tz + 3.15, ROD);
  b.part(tx + 2.7, y + 11.8, tz + 2.7, tx + 3.3, y + 12, tz + 3.3, PURPUR);
  for (const [a, c] of [[-0.4, -0.4], [6, -0.4], [-0.4, 6], [6, 6]]) b.part(tx + a, y + 5.5, tz + c, tx + a + 0.4, y + 6.7, tz + c + 0.4, PILLAR);
  for (const x of [tx + 2, tx + 3]) { b.set(x, y + 7, tz + 4, PANE); b.set(x, y + 3, tz + 5, PANE); }
  for (const z of [tz + 2, tz + 3]) { b.set(tx + 4, y + 7, z, PANE); b.set(tx + 5, y + 3, z, PANE); }
  b.set(tx, y + 3, tz + 2, PANE);
  b.set(tx + 2, y + 3, tz, PANE);
  b.onWall("+z", tx + 2, y, tz + 5, [0.2, 0, 1.8, 2.1], 0.12, { color: "#3a2546" });
  for (const x of [tx + 1.6, tx + 4.1]) b.part(x, y + 0.6, tz + 6, x + 0.24, y + 1.9, tz + 6.24, ROD);
  for (let i = 0; i < 3; i++) b.part(tx + 1.8, y - i, tz + 6 + i, tx + 4.2, y + 0.4 - i * 0.99, tz + 7 + i, PURPUR);
  // Fahnen
  for (const x of [tx + 0.1, tx + 5.1]) { b.part(x, y + 1.6, tz + 6, x + 0.8, y + 4.6, tz + 6.1, { color: "#3fae9d", trim: "#e8fff8", pattern: "weave" }); }
  b.lamp(tx + 3, y + 2.4, tz + 8);
  // Schwebendes Schiff neben dem Turm
  const [sx, sy, sz] = [15, 10, 2];
  b.part(sx, sy, sz + 0.6, sx + 6.4, sy + 1, sz + 2.4, PURPUR);
  b.part(sx + 0.6, sy - 0.7, sz + 1, sx + 5.4, sy, sz + 2, TILES);
  b.part(sx - 0.4, sy + 1, sz + 0.3, sx + 7, sy + 1.3, sz + 2.7, PILLAR);
  b.part(sx - 0.2, sy + 1.3, sz + 0.4, sx + 1.8, sy + 2.5, sz + 2.6, PURPUR);
  b.part(sx + 1.8, sy + 1.55, sz + 1, sx + 1.86, sy + 2.2, sz + 2, PANE);
  b.part(sx + 0.3, sy + 1.6, sz + 2.6, sx + 1.3, sy + 2.2, sz + 2.66, PANE);
  b.part(sx + 7, sy + 1, sz + 1.2, sx + 8, sy + 1.9, sz + 1.8, OBSIDIAN);
  b.part(sx + 3.8, sy + 1.3, sz + 1.35, sx + 4.1, sy + 6.2, sz + 1.65, PILLAR);
  for (let i = 0; i < 7; i++) b.part(sx + 3.9, sy + 1.9 + i * 0.55, sz + 1.4 - (2.1 - Math.abs(i - 2) * 0.35), sx + 4, sy + 2.45 + i * 0.55, sz + 1.6 + (2.1 - Math.abs(i - 2) * 0.35), { color: "#e9c3ef", pattern: "boards" });

  crystalTower(b, 17, 9, 8, true);
  crystalTower(b, 4, 16, 5, false);

  // Brunnen mit Ei
  const [ex, ez] = [12, 15];
  b.asGround(() => {
    for (let x = ex - 3; x <= ex + 3; x++) for (let z = ez - 3; z <= ez + 3; z++) {
      const distance = Math.hypot(x - ex, z - ez);
      if (distance < 2.5) b.set(x, 0, z, { color: "#18142a", trim: "#7fe8dc", pattern: "ore", glows: true });
      else if (distance < 3.5) b.set(x, 0, z, { color: "#8e8c98", pattern: "masonry" });
    }
  });
  for (let x = ex - 3; x <= ex + 3; x++) for (let z = ez - 3; z <= ez + 3; z++) {
    const distance = Math.hypot(x - ex, z - ez);
    if (distance >= 2.5 && distance < 3.5) b.part(x, 1, z, x + 1, 1.5, z + 1, { color: "#76737f", pattern: "stone" });
  }
  b.post(ex, 1, ez, 4, 0.8, { color: "#76737f", pattern: "stone" });
  for (const [width, low, high] of [[0.62, 4, 4.2], [0.8, 4.2, 4.7], [0.62, 4.7, 5], [0.36, 5, 5.25]]) b.post(ex, low, ez, high, width, { color: "#2a1a3d", trim: "#a04df0", pattern: "ore" });
  for (const [a, c] of [[0.95, 0.4], [-0.15, 0.4], [0.4, 0.95], [0.4, -0.15]]) b.part(ex + a, 2.6, ez + c, ex + a + 0.2, 3.1, ez + c + 0.2, ROD);

  chorus(b, 9, 1, 19, 4);
  chorus(b, 18, 1, 16, 3.4);
  chorus(b, 2, 1, 12, 3);
  chorus(b, 21, 4, 20, 3.2);
  chorus(b, 13, 1, 9, 2.4, 0.7);
  for (const [x, z] of [[15, 19], [7, 14], [14, 5], [8, 21], [19, 13]]) if (b.has(x, 0, z)) boulder(b, x, z, SHADED, 0.9 + b.random() * 0.4);
  for (const [x, z] of [[10, 11], [16, 17], [6, 20]]) if (b.has(x, 0, z)) b.post(x, 1, z, 1.35, 0.35, ENDER);
}
