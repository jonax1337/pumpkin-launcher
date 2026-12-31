import type { Builder, Material } from "./builder.ts";
import { COAL, COBBLE, DARK_OAK, FLAME, IRON, LOG, rockWith, STONE, TIMBER } from "./materials.ts";
import { boulder, crate, doorOn, fence, gable, lanternPost, leaves, spruce, windowOn } from "./props.ts";

const SNOW: Material = { color: "#f4f8ff", pattern: "snow" };
const CRUST: Material = { color: "#f4f8ff", trim: "#8a6a50", pattern: "snowcap" };
const ICE: Material = { color: "#9bd3f2", pattern: "ice" };
const LOGS: Material = { color: "#8d5f38", pattern: "boards" };
const NEEDLES = leaves("#4f8f6b", "#3b7a5a", "#2b6049");

export function snow(b: Builder) {
  // Ein Gipfel hinten, davor flaches Land
  const peak = (x: number, z: number) => 13.5 - Math.hypot(x - 17.5, (z - 2.5) * 1.05) * 1.7 + (b.noise(x, z, 2.4) - 0.5) * 3.4;
  const onHill = (x: number, z: number) => x < 12 && z < 11;
  b.ground(
    (x, z) => Math.max(onHill(x, z) ? 2 : 0, Math.min(12, Math.floor(peak(x, z))), !onHill(x, z) && Math.max(x - 11, z - 10) < 2 && x + z < 21 ? 1 : 0),
    (_, y) => (y > 3 ? SNOW : CRUST),
    { color: "#8a6a50", pattern: "soil" },
    rockWith(STONE, COAL, IRON, { ...STONE, trim: "#7fe3ee", pattern: "ore" }),
  );
  // Der Berg selbst ist Fels, auf seinen Absätzen liegt Schnee
  b.asGround(() => {
    for (const block of b.blocks.values()) {
      const { x, y, z } = block;
      if (y < 1 || y > 9 || peak(x, z) < 3) continue;
      if (!b.has(x, y + 1, z)) b.part(x, y + 1, z, x + 1, y + 1.3, z + 1, SNOW);
      Object.assign(block, { color: b.pick(["#76819a", "#828da5", "#6b768e"]), pattern: "rock" });
    }
  });

  // Zugefrorener See mit Loch zum Angeln
  for (let x = 10; x < 24; x++) for (let z = 12; z < 24; z++) {
    const off = Math.hypot((x - 17.5) * 0.85, z - 17.5) + (b.noise(x + 5, z, 3) - 0.5) * 2;
    if (off < 4.9) {
      b.flood(x, z, -1, -2, ICE, { color: "#5f87b5", pattern: "stone" });
      if (b.random() < 0.12) b.part(x + 0.1, 0, z + 0.2, x + 0.9, 0.12, z + 0.8, SNOW);
    }
  }
  b.asGround(() => { b.remove(18, -1, 18); b.set(18, -2, 18, { color: "#2f6ea8", trim: "#d9f4ff", pattern: "ripple" }); });
  crate(b, 19, 0, 17, 0.6);
  b.part(17.2, 0, 19.2, 17.34, 1.5, 19.34, DARK_OAK);
  b.part(17.24, 1.4, 18.4, 17.32, 1.48, 19.3, DARK_OAK);

  // Blockhütte
  b.box(2, 3, 2, 9, 3, 8, COBBLE);
  b.box(2, 4, 2, 9, 6, 8, LOGS);
  for (const x of [2, 9]) for (const z of [2, 8]) {
    b.box(x, 4, z, x, 6, z, LOG);
    b.part(x - 0.12, 3, z - 0.12, x + 1.12, 7, z + 1.12, { color: "#6d4527", trim: "#b98f59", pattern: "log" });
  }
  gable(b, [2, 2, 10, 9], 7, "x", { roof: { color: "#5a4a48", pattern: "shingle" }, edge: DARK_OAK, wall: LOGS, eave: 0.9, snow: SNOW });
  doorOn(b, "+z", 6, 4, 8, { color: "#b5432f", pattern: "slats" });
  b.part(5.4, 3, 9, 7.6, 4, 10, COBBLE);
  b.part(5.6, 3, 10, 7.4, 3.5, 10.7, COBBLE);
  windowOn(b, "+z", 4, 5, 8, { shutter: { color: "#b5432f", pattern: "slats" } });
  windowOn(b, "+z", 8, 5, 8);
  windowOn(b, "+x", 9, 5, 4);
  windowOn(b, "+x", 9, 5, 6);
  windowOn(b, "-x", 2, 5, 5);
  windowOn(b, "-z", 5, 5, 2);
  b.box(8, 7, 3, 8, 11, 3, COBBLE);
  b.part(7.85, 12, 2.85, 9.15, 12.25, 4.15, SNOW);
  // Kranz und Holzstapel
  b.part(6.25, 5.2, 9.12, 6.75, 5.7, 9.26, { color: "#3b7a5a", pattern: "leaves" });
  b.part(6.42, 5.1, 9.2, 6.58, 5.24, 9.3, { color: "#ff5f5f" });
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3 - i; k++) b.part(10, 3 + i * 0.42, 6 + k * 0.45 + i * 0.22, 11.2, 3.4 + i * 0.42, 6.4 + k * 0.45 + i * 0.22, { color: "#a5744a", trim: "#d9b178", pattern: "log" });
  b.lamp(7.2, 5.8, 11);
  b.lamp(11.4, 5.4, 5.6);

  // Weg, Laternen und Lagerfeuer
  for (const [x, z] of [[6, 11], [6, 12], [7, 13], [7, 14], [8, 15], [9, 16], [10, 16]]) b.pave(x, z, { color: "#c9b7a4", trim: "#8a6a50", pattern: "soil" });
  lanternPost(b, 4, 12);
  lanternPost(b, 9, 13, { lit: true });
  const fire = b.surface(6, 18) + 1;
  for (const [a, c] of [[-0.5, 0], [0.9, 0.3], [0, -0.6], [0.4, 0.9]]) b.part(6.2 + a, fire, 18.2 + c, 6.7 + a, fire + 0.3, 18.7 + c, COBBLE);
  b.part(5.9, fire, 18.35, 7.1, fire + 0.25, 18.65, TIMBER);
  b.part(6.2, fire + 0.2, 18.2, 6.8, fire + 0.75, 18.8, { color: "#ff8f3a", glows: true });
  b.part(6.36, fire + 0.75, 18.36, 6.64, fire + 1.15, 18.64, FLAME);
  b.lamp(6.5, fire + 1.4, 19.4);
  for (const [x0, z0, x1, z1] of [[4, 17.4, 4.6, 19.6], [5.4, 20.2, 7.8, 20.8]]) b.part(x0, fire, z0, x1, fire + 0.5, z1, LOG);

  // Schneemann
  const [sx, sz] = [11, 20];
  const foot = b.surface(sx, sz) + 1;
  b.post(sx, foot, sz, foot + 1, 1.15, SNOW);
  b.post(sx, foot + 1, sz, foot + 1.8, 0.9, SNOW);
  b.post(sx, foot + 1.8, sz, foot + 2.45, 0.66, SNOW);
  b.post(sx, foot + 1.72, sz, foot + 1.92, 0.78, { color: "#d9483b" });
  b.part(sx + 0.42, foot + 2.02, sz + 0.8, sx + 0.58, foot + 2.16, sz + 1.2, { color: "#f58a2b" });
  for (const a of [0.28, 0.6]) b.part(sx + a, foot + 2.2, sz + 0.82, sx + a + 0.12, foot + 2.32, sz + 0.87, { color: "#2b2d35" });
  b.post(sx, foot + 2.45, sz, foot + 2.55, 0.86, { color: "#2b2d35" });
  b.post(sx, foot + 2.55, sz, foot + 3.05, 0.54, { color: "#2b2d35" });
  for (const a of [-0.55, 0.95]) b.part(sx + a, foot + 1.35, sz + 0.45, sx + a + 0.6, foot + 1.47, sz + 0.55, DARK_OAK);

  spruce(b, 2, 14, 7, NEEDLES, SNOW);
  spruce(b, 22, 11, 6, NEEDLES, SNOW);
  spruce(b, 2, 21, 5, NEEDLES, SNOW);
  spruce(b, 12, 2, 6, NEEDLES, SNOW);
  fence(b, [0, 11], [3, 11], DARK_OAK);
  for (const [x, z] of [[13, 13], [9, 22], [21, 14]]) boulder(b, x, z, { color: "#98a0b0", pattern: "stone" }, 1.1);
  for (const [x, z, size] of [[10, 12, 1], [15, 22, 1], [4, 15, 1], [12, 23, 1], [23, 16, 1], [8, 20, 1], [0, 18, 1]]) {
    const y = b.surface(x, z) + 1;
    b.part(x + 0.1, y, z + 0.15, x + size, y + 0.3, z + 0.9, SNOW);
    b.part(x + 0.25, y + 0.3, z + 0.3, x + size - 0.2, y + 0.5, z + 0.7, SNOW);
  }
}
