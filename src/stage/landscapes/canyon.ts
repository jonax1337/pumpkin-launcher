import type { Builder, Material } from "./builder.ts";
import { COAL, DARK_OAK, GOLD_ORE, IRON_BAR, LOG, OAK, STONE, scatter, waterOf } from "./materials.ts";
import { barrel, boulder, crate, hangingLantern, lanternPost, tuft } from "./props.ts";

/** Bänder des Gesteins, von unten nach oben. */
const BANDS = ["#8a4a3f", "#9c5442", "#b5613f", "#c9723f", "#a9553f", "#d98a4e", "#e6a868", "#c56a42", "#b5583f", "#dd9354", "#efc48a", "#cc7345", "#b25a40", "#e09a5a"];
const RED_SAND: Material = { color: "#dc8a4c", pattern: "sand" };
const WATER = waterOf("#3aa6c4", "#dff8ff");
const CACTUS: Material = { color: "#4f9a4e", pattern: "gills" };

const band = (y: number): Material => ({ color: BANDS[(y + 6) % BANDS.length], pattern: "rock" });

function cactus(b: Builder, x: number, z: number, height: number) {
  const y = b.surface(x, z) + 1;
  b.post(x, y, z, y + height, 0.66, CACTUS);
  b.post(x, y + height, z, y + height + 0.14, 0.3, { color: "#ff8fb0" });
  if (height < 2.5) return;
  b.part(x + 0.8, y + height * 0.42, z + 0.3, x + 1.35, y + height * 0.42 + 0.4, z + 0.7, CACTUS);
  b.part(x + 1, y + height * 0.42 + 0.4, z + 0.3, x + 1.35, y + height * 0.8, z + 0.7, CACTUS);
  b.part(x + 0.3, y + height * 0.25, z + 0.8, x + 0.7, y + height * 0.25 + 0.4, z + 1.3, CACTUS);
  b.part(x + 0.3, y + height * 0.25 + 0.4, z + 0.95, x + 0.7, y + height * 0.62, z + 1.3, CACTUS);
}

export function canyon(b: Builder) {
  const river = (t: number) => 12.5 + Math.sin(t * 0.3 + 0.6) * 2.2;
  /** Abstand vom Fluss, der von hinten links nach vorn rechts läuft. */
  const away = (x: number, z: number) => x - z * 0.15 - river(z) + 1.6;
  const height = (x: number, z: number) => {
    const off = away(x, z);
    const rough = (b.noise(x, z, 3.2) - 0.5) * 2.6;
    if (off < 0) {
      const wall = -off + rough;
      const tall = Math.max(0, 10.5 - Math.max(0, z - 9) * 1.05);
      return Math.max(0, Math.min(Math.round(tall), Math.floor((wall - 2.4) / 0.9) * 2));
    }
    const tall = Math.max(0, 7.5 - Math.max(0, z - 5) * 1.1);
    return Math.max(0, Math.min(Math.round(tall), Math.floor((off + rough - 3) / 0.9) * 2));
  };
  b.ground(height, (_, y) => (y < 1 || b.random() < 0.12 ? RED_SAND : { ...band(y), pattern: "sand" }), (_, y) => band(y), (x, y, z) => {
    const chance = scatter(x, y, z);
    return chance < 0.03 ? { ...GOLD_ORE, color: BANDS[y + 6] } : chance < 0.05 ? { ...COAL, color: BANDS[y + 6] } : band(y);
  });
  // Bänder auch in den Wänden über der Erde
  for (const block of b.blocks.values()) if (block.y > 0 && b.has(block.x, block.y + 1, block.z)) Object.assign(block, band(block.y));

  for (let z = 0; z < 24; z++) for (let x = 0; x < 24; x++) {
    const off = Math.abs(away(x, z));
    if (off < 1.9) b.flood(x, z, -1, off < 0.9 ? -4 : -3, WATER, { color: "#c98a55", pattern: "sand" });
  }

  // Eisenbahnbrücke auf Böcken quer über die Schlucht
  const [deck, track] = [7, 7];
  for (let x = 0; x < 24; x++) {
    const free = !b.has(x, deck, track) || !b.has(x, deck, track + 1);
    if (free) b.part(x, deck - 0.3, track, x + 1, deck, track + 2, OAK);
    else for (const z of [track, track + 1]) for (let y = deck; y < 13; y++) if (y < deck + 3 || x < 1) b.remove(x, y, z);
    b.part(x + 0.1, deck, track + 0.1, x + 0.38, deck + 0.1, track + 1.9, DARK_OAK);
    b.part(x + 0.6, deck, track + 0.1, x + 0.88, deck + 0.1, track + 1.9, DARK_OAK);
    for (const z of [track + 0.4, track + 1.45]) b.part(x, deck + 0.1, z, x + 1, deck + 0.24, z + 0.14, IRON_BAR);
  }
  for (const x of [8, 11, 14, 17]) {
    const foot = Math.min(b.surface(x, track), b.surface(x, track + 1));
    if (foot >= deck - 1) continue;
    for (const z of [track - 0.1, track + 1.8]) b.part(x + 0.35, foot, z, x + 0.65, deck - 0.3, z + 0.3, LOG);
    for (let y = foot + 1.4; y < deck - 0.4; y += 1.8) b.part(x + 0.38, y, track, x + 0.62, y + 0.24, track + 2, DARK_OAK);
  }
  for (const y of [3.4, 5.4]) b.part(8.4, y, track + 1.9, 17.6, y + 0.22, track + 2.1, DARK_OAK);
  // Dampflok mit Tender
  const engine: Material = { color: "#3f5a63", pattern: "plate" };
  b.part(10.2, deck + 0.5, track + 0.3, 14.4, deck + 0.8, track + 1.7, IRON_BAR);
  b.part(12, deck + 0.8, track + 0.45, 14.5, deck + 1.75, track + 1.55, engine);
  b.part(10.2, deck + 0.8, track + 0.25, 12, deck + 2.3, track + 1.75, { color: "#b5432f", pattern: "slats" });
  b.part(9.9, deck + 2.3, track + 0.05, 12.2, deck + 2.5, track + 1.95, IRON_BAR);
  b.part(10.7, deck + 1.4, track + 1.75, 11.5, deck + 2, track + 1.8, { color: "#ffd873", glows: true });
  b.part(13.7, deck + 1.75, track + 0.8, 14.1, deck + 2.6, track + 1.2, IRON_BAR);
  b.part(13.6, deck + 2.6, track + 0.7, 14.2, deck + 2.8, track + 1.3, { color: "#e0a93f" });
  b.part(12.8, deck + 1.75, track + 0.75, 13.2, deck + 2.05, track + 1.25, { color: "#e0a93f" });
  b.part(14.5, deck + 1.1, track + 0.75, 14.65, deck + 1.5, track + 1.25, { color: "#ffe9a8", glows: true });
  b.part(7.2, deck + 0.55, track + 0.3, 9.8, deck + 1.6, track + 1.7, engine);
  b.part(7.4, deck + 1.6, track + 0.5, 9.6, deck + 1.85, track + 1.5, { color: "#2f3036", pattern: "rock" });
  for (const x of [7.5, 8.9, 10.4, 11.4, 12.6, 13.6]) b.part(x, deck + 0.24, track + 0.25, x + 0.7, deck + 0.85, track + 1.75, { color: "#23252b" });
  b.lamp(15.6, 8.6, 8.6);

  // Stollen in der linken Wand
  const mz = 14;
  let mx = 0;
  while (mx < 10 && b.surface(mx + 1, mz) > 2) mx++;
  b.clear(Math.max(0, mx - 1), 1, mz - 1, mx + 1, 3, mz + 1);
  for (const z of [mz - 1, mz + 1.75]) b.part(mx + 0.9, 1, z, mx + 1.2, 4, z + 0.25, LOG);
  b.part(mx + 0.85, 3.8, mz - 1.2, mx + 1.25, 4.15, mz + 2.2, LOG);
  hangingLantern(b, mx + 1, 3.8, mz);
  b.lamp(mx + 2.4, 3, mz + 0.8);
  for (let x = mx - 1; x < mx + 3; x++) for (const z of [mz + 0.1, mz + 0.8]) b.part(x, 1, z, x + 1, 1.12, z + 0.12, IRON_BAR);

  // Lager am Ufer
  const camp: Material = { color: "#f1dfba", pattern: "slats" };
  for (let i = 0; i < 5; i++) for (const side of [-1, 1]) b.part(18.5 + (side < 0 ? i * 0.4 : 3.6 - i * 0.4), 1 + i * 0.5, 17, 18.9 + (side < 0 ? i * 0.4 : 3.6 - i * 0.4), 1.5 + i * 0.5, 20.6, camp);
  b.part(20.3, 3.4, 16.9, 20.7, 3.6, 20.7, LOG);
  barrel(b, 17, 20);
  crate(b, 18, 1, 21);
  lanternPost(b, 17, 15, { lit: true });
  b.part(16, 1, 18, 16.9, 1.2, 18.25, LOG);
  b.part(16.3, 1, 17.7, 16.55, 1.2, 18.6, LOG);
  b.part(16.3, 1.15, 18, 16.65, 1.7, 18.3, { color: "#ff9a3c", glows: true });
  b.lamp(16.8, 2.2, 19.4);

  for (const [x, z, tall] of [[3, 20, 3.4], [22, 14, 3], [7, 22, 2], [22, 22, 1.6], [1, 17, 1.8]]) cactus(b, x, z, tall);
  for (const [x, z] of [[8, 18], [5, 18], [15, 21], [21, 11], [10, 22]]) boulder(b, x, z, { color: "#b5613f", pattern: "rock" }, 0.8 + b.random() * 0.6);
  for (const [x, z] of [[6, 20], [4, 22], [19, 23], [23, 18], [20, 14], [2, 23], [9, 20]]) tuft(b, x, z, "#a9843f", 0.55);
  boulder(b, 18, 13, STONE, 0.8);
}
