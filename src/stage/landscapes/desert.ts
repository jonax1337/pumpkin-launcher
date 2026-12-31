import type { Builder, Material } from "./builder.ts";
import { DARK_OAK, FLAME, IRON_BAR, OAK, rockWith, STEM_GREEN, waterOf } from "./materials.ts";
import { barrel, boulder, bush, crate, hangingLantern, leaves, palm, tuft } from "./props.ts";

const SAND: Material = { color: "#f0cf86", pattern: "sand" };
const LIGHT_SAND: Material = { color: "#f6da98", pattern: "sand" };
const SANDSTONE: Material = { color: "#dcb873", pattern: "masonry" };
const SMOOTH: Material = { color: "#e9cb8c", pattern: "stone" };
const CARVED: Material = { color: "#dcb873", trim: "#c2894a", pattern: "crate" };
const GOLD: Material = { color: "#f7c843", pattern: "plate" };
const BLUE: Material = { color: "#2f8fb0", pattern: "masonry" };
const WATER = waterOf("#2fb3c4", "#e6fdff");
const FRONDS = leaves("#8fce57", "#62ae45", "#3f8b3c");
const CACTUS: Material = { color: "#569c4a", pattern: "gills" };

export function desert(b: Builder) {
  const pool = (x: number, z: number) => Math.hypot((x - 17.5) * 0.9, z - 17.5) + (b.noise(x, z, 3) - 0.5) * 2;
  b.ground(
    (x, z) => {
      if (x < 15 && z < 15) return 1;
      if (pool(x, z) < 5.6) return 0;
      return Math.max(0, Math.min(2, Math.floor(b.noise(x + 2, z * 1.6, 6) * 3.4 - 0.4)));
    },
    (x, _, z) => (pool(x, z) < 5.4 && b.random() < 0.8 ? { color: "#8fc05a", trim: "#dcb873", pattern: "turf" } : b.noise(x, z, 3) > 0.55 ? LIGHT_SAND : SAND),
    SAND,
    rockWith(SANDSTONE, { color: "#d3ab66", trim: "#f3ead2", pattern: "ore" }, { color: "#d3ab66", trim: "#5bc8c0", pattern: "ore" }),
  );
  for (let x = 0; x < 24; x++) for (let z = 0; z < 24; z++) if (pool(x, z) < 3.7) b.flood(x, z, -1, pool(x, z) < 1.8 ? -4 : -3, WATER, SAND);

  // Pyramide mit goldener Spitze, einzelne Steine herausgebrochen
  const [cx, cz] = [7, 7];
  for (let k = 0; k < 7; k++) {
    const reach = 7 - k;
    for (let x = cx - reach; x <= cx + reach; x++) for (let z = cz - reach; z <= cz + reach; z++) for (const y of [2 + k * 2, 3 + k * 2]) {
      const rim = Math.max(Math.abs(x - cx), Math.abs(z - cz)) === reach;
      if (!rim && y !== 3 + k * 2) continue;
      if (rim && y === 3 + k * 2 && b.random() < 0.05) { b.part(x, y, z, x + 1, y + 0.4, z + 1, SMOOTH); continue; }
      b.set(x, y, z, k === 6 ? GOLD : y === 3 + k * 2 ? SMOOTH : k === 2 && rim ? { color: "#dcb873", trim: "#2f8fb0", pattern: "crate" } : SANDSTONE);
    }
  }
  b.set(cx, 16, cz, GOLD);
  b.part(cx + 0.2, 17, cz + 0.2, cx + 0.8, 17.7, cz + 0.8, { color: "#ffe28a", glows: true });
  // Eingang mit Treppe
  b.box(cx - 2, 2, cz + 7, cx + 2, 5, cz + 8, SANDSTONE);
  b.clear(cx, 2, cz + 7, cx, 4, cz + 8);
  b.box(cx, 2, cz + 6, cx, 4, cz + 6, { color: "#3a2716" });
  b.part(cx - 2.3, 6, cz + 6.7, cx + 3.3, 6.5, cz + 9.3, SMOOTH);
  b.part(cx - 0.4, 5.1, cz + 9, cx + 1.4, 5.8, cz + 9.12, GOLD);
  b.part(cx + 0.2, 5.2, cz + 9.1, cx + 0.8, 5.7, cz + 9.2, BLUE);
  for (const x of [cx - 1, cx + 1]) {
    b.part(x + 0.4, 3, cz + 9, x + 0.6, 3.5, cz + 9.3, DARK_OAK);
    b.part(x + 0.32, 3.5, cz + 9.02, x + 0.68, 4, cz + 9.36, FLAME);
  }
  b.lamp(cx + 0.5, 4.2, cz + 10.8);

  // Weg mit Obelisken
  for (let z = 15; z < 22; z++) for (const x of [6, 7, 8]) if (b.random() < 0.85) b.pave(x, z, { color: "#d8b477", pattern: "masonry" });
  for (const [x, z] of [[4, 17], [10, 17]]) {
    const y = b.surface(x, z) + 1;
    b.post(x, y, z, y + 0.6, 1.4, SMOOTH);
    b.post(x, y + 0.6, z, y + 5.6, 0.86, CARVED);
    b.post(x, y + 5.6, z, y + 6.1, 0.66, GOLD);
    b.post(x, y + 6.1, z, y + 6.5, 0.34, GOLD);
  }
  // Ruine einer Säulenhalle
  for (const [x, z, tall] of [[18, 3, 5], [21, 3, 5], [18, 7, 5], [21, 7, 2.6]]) {
    const y = b.surface(x, z) + 1;
    b.post(x, y, z, y + 0.5, 1.2, SMOOTH);
    b.post(x, y + 0.5, z, y + tall, 0.8, { color: "#e3c07c", pattern: "gills" });
    if (tall > 3) b.post(x, y + tall, z, y + tall + 0.5, 1.2, SMOOTH);
  }
  const lintel = b.surface(18, 3) + 6.5;
  b.part(17.7, lintel, 2.8, 22.3, lintel + 0.8, 4.2, CARVED);
  b.part(17.8, lintel, 4.2, 19.2, lintel + 0.8, 8.2, CARVED);
  b.part(20, b.surface(20, 9) + 1, 9, 23, b.surface(20, 9) + 1.8, 9.8, { color: "#e3c07c", pattern: "gills" });

  // Händlerzelt
  const ty = b.surface(3, 21) + 1;
  for (const [x, z] of [[1, 19.4], [4.8, 19.4], [1, 22.6], [4.8, 22.6]]) b.part(x, ty, z, x + 0.2, ty + (z < 20 ? 3 : 2.4), z + 0.2, DARK_OAK);
  for (let i = 0; i < 9; i++) b.part(0.7 + i * 0.52, ty + 2.5, 19.2, 0.7 + (i + 1) * 0.52, ty + 2.7, 23, { color: i % 2 ? "#fff3dc" : "#c8472f" });
  for (let i = 0; i < 9; i++) b.part(0.7 + i * 0.52, ty + 2.15, 22.9, 0.7 + (i + 1) * 0.52, ty + 2.6, 23.02, { color: i % 2 ? "#fff3dc" : "#c8472f" });
  b.part(1.2, ty, 21.6, 4.6, ty + 0.9, 22.4, OAK);
  for (const [x, color] of [[1.4, "#e0483c"], [2.3, "#f5a524"], [3.2, "#5fae4a"], [3.95, "#8c5bd0"]] as const) b.part(x, ty + 0.9, 21.7, x + 0.55, ty + 1.2, 22.25, { color, pattern: "spots", trim: color });
  hangingLantern(b, 4, ty + 2.5, 22);
  b.lamp(4.8, ty + 1.8, 23.6);
  barrel(b, 6, 22);
  crate(b, 0, ty, 21);

  palm(b, 21, 14, 6, 0, FRONDS);
  palm(b, 13, 19, 5, -1, FRONDS);
  for (const [x, z] of [[14, 15], [19, 22], [22, 17]]) bush(b, x, z, FRONDS, "#ff7f6b");
  for (const [x, z] of [[14, 20], [15, 22], [21, 18], [13, 16], [17, 13], [20, 13], [23, 20]]) tuft(b, x, z, "#6fae4a", 1);
  for (const [x, z, tall] of [[16, 1, 2.6], [22, 11, 2.2], [11, 22, 1.6]]) {
    const y = b.surface(x, z) + 1;
    b.post(x, y, z, y + tall, 0.68, CACTUS);
    b.post(x, y + tall, z, y + tall + 0.16, 0.3, { color: "#ff86b0" });
  }
  for (const [x, z] of [[15, 11], [17, 10], [11, 15], [2, 16], [23, 1]]) boulder(b, x, z, SANDSTONE, 0.8 + b.random() * 0.6);
  // Seerosen und ein Brunnenrand
  for (const [x, z] of [[17, 16], [19, 18], [16, 19]]) b.part(x + 0.15, -0.14, z + 0.1, x + 0.9, -0.05, z + 0.85, STEM_GREEN);
  b.part(13.4, b.surface(13, 12) + 1, 12.3, 14.6, b.surface(13, 12) + 1.12, 13.6, IRON_BAR);
}
