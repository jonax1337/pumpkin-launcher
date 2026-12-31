import type { Builder, Material } from "./builder.ts";
import { DARK_OAK, FLAME, OAK, rockWith, turf, waterOf } from "./materials.ts";
import { boulder, doorOn, fence, flower, lanternPost, leaves, bush, tuft, windowOn } from "./props.ts";

const MYCEL = [turf("#a58fb8", "#85594a"), turf("#b09bc2", "#85594a"), turf("#9a84ae", "#85594a")];
const SOIL: Material = { color: "#85594a", pattern: "soil" };
const ROCK: Material = { color: "#7d7891", pattern: "stone" };
const STALK: Material = { color: "#f2e6d0", pattern: "gills" };
const GILLS: Material = { color: "#e9cfae", pattern: "gills" };
const WATER = waterOf("#4a9fe2", "#e6f6ff");
const VIOLET = leaves("#cba7ee", "#a981d8", "#8660b8");

/** Riesenpilz aus runden Scheiben, die nach oben kleiner werden; darunter hell mit Lamellen. */
function giant(b: Builder, x: number, z: number, height: number, radii: readonly number[], cap: string, dots: string) {
  const y = b.surface(x, z) + 1;
  b.disc(x, y, z, 1.6, STALK);
  for (let k = 1; k < height; k++) b.disc(x, y + k, z, k < height * 0.3 ? 1.5 : 1.1, STALK);
  b.disc(x, y + height, z, radii[0] - 1, GILLS);
  // Flecken sitzen rundum auf dem Hut
  const flecks = Array.from({ length: Math.round(radii[0] * 2) }, (_, i) => {
    const [turn, k] = [i * 2.4, i % radii.length];
    return [x + Math.cos(turn) * (radii[k] - 0.6), y + height + k, z + Math.sin(turn) * (radii[k] - 0.6)];
  });
  const fleck = (a: number, level: number, c: number) => flecks.some(([fx, fy, fz]) => level === fy && Math.hypot(a - fx, c - fz) < 1.05);
  radii.forEach((radius, k) => {
    const level = y + height + k;
    for (let a = 0; a < 24; a++) for (let c = 0; c < 24; c++) {
      const distance = Math.hypot(a - x, c - z);
      if (distance >= radius || (k === 0 && distance < radius - 1.4)) continue;
      b.set(a, level, c, { color: fleck(a, level, c) ? dots : cap });
    }
  });
  // Ring am Stiel
  b.part(x - 1.2, y + height * 0.58, z - 1.2, x + 2.2, y + height * 0.58 + 0.3, z + 2.2, GILLS);
}

function toadstool(b: Builder, x: number, z: number, height: number, cap: string, glows = false) {
  const y = b.surface(x, z) + 1;
  b.post(x, y, z, y + height, 0.26, STALK);
  b.post(x, y + height - 0.05, z, y + height + 0.32, 0.86, { color: cap, trim: "#fff3e4", pattern: glows ? "plain" : "spots", glows });
  b.post(x, y + height + 0.32, z, y + height + 0.56, 0.54, { color: cap, glows });
}

export function mushroom(b: Builder) {
  const bay = (x: number, z: number) => Math.hypot(x - 22, z - 21.5) + (b.noise(x, z, 3) - 0.5) * 2.6;
  b.ground(
    (x, z) => (x + z < 13 ? 2 : x + z < 18 || (x < 9 && z > 10 && z < 21) ? 1 : 0) + (b.noise(x + 6, z, 4) > 0.74 && bay(x, z) > 9 ? 1 : 0),
    (x, _, z) => (bay(x, z) < 8.4 ? { color: "#e6d2b4", trim: "#85594a", pattern: "sand" } : b.pick(MYCEL)),
    SOIL,
    rockWith(ROCK, { ...ROCK, trim: "#ff8fb4", pattern: "ore" }, { ...ROCK, trim: "#c9a2ff", pattern: "ore" }),
  );
  for (let x = 0; x < 24; x++) for (let z = 0; z < 24; z++) if (bay(x, z) < 7.2) b.flood(x, z, -1, bay(x, z) < 4.6 ? -4 : -3, WATER, { color: "#d8c0a6", pattern: "sand" });

  giant(b, 7, 6, 8, [5.6, 5.6, 4.7, 3.2], "#dc3f3b", "#fff3e4");
  giant(b, 18, 5, 6, [4.2, 3.6, 2.2], "#c98d58", "#e2b585");
  giant(b, 14, 1, 3, [2.6, 1.8], "#8f6fd6", "#d9c6ff");

  // Pilzhaus
  const [hx, hz] = [5, 15];
  const y = b.surface(hx, hz) + 1;
  for (let k = 0; k < 4; k++) b.disc(hx, y + k, hz, 3.1, { color: "#f7ecd8", pattern: "sand" });
  b.asGround(() => b.disc(hx, y - 1, hz, 4, { color: "#b99d86", pattern: "cobble" }));
  b.disc(hx, y + 4, hz, 3.4, GILLS);
  const roof = ["#f0913a", "#f0913a", "#f5a04a", "#f7b260"];
  [4.6, 4.3, 3.2, 1.8].forEach((radius, k) => {
    for (let a = 0; a < 24; a++) for (let c = 0; c < 24; c++) {
      const distance = Math.hypot(a - hx, c - hz);
      if (distance < radius && (k > 0 || distance > 2.6)) b.set(a, y + 4 + k, c, { color: roof[k], trim: "#fff1dc", pattern: b.random() < 0.3 ? "spots" : "plain" });
    }
  });
  doorOn(b, "+z", hx, y, hz + 3, { color: "#a4553a", pattern: "slats" });
  windowOn(b, "+x", hx + 3, y + 2, hz, { box: "#ff7fae" });
  windowOn(b, "-x", hx - 3, y + 2, hz);
  windowOn(b, "-z", hx, y + 2, hz - 3);
  b.part(hx + 1.6, y + 7, hz - 1.4, hx + 2.6, y + 9, hz - 0.4, { color: "#b0705c", trim: "#e0c4ae", pattern: "brick" });
  b.part(hx + 1.45, y + 9, hz - 1.55, hx + 2.75, y + 9.25, hz - 0.25, ROCK);
  b.lamp(hx + 1.4, y + 2.6, hz + 5.4);
  b.lamp(hx + 5.4, y + 2.6, hz + 1);

  // Weg, Steg und Trittsteine
  for (const [x, z] of [[5, 19], [6, 19], [6, 20], [7, 20], [8, 20], [9, 19], [10, 19], [11, 18], [12, 18], [13, 18]]) b.pave(x, z, { color: "#cbb098", trim: "#85594a", pattern: "cobble" });
  for (let x = 13; x < 19; x++) {
    b.part(x + 0.04, 0.6, 18, x + 0.96, 0.8, 19.8, OAK);
    if (x % 2) for (const z of [17.9, 19.7]) b.part(x + 0.35, -3, z, x + 0.62, 1.2, z + 0.26, DARK_OAK);
  }
  b.part(18.3, 1.2, 17.9, 18.55, 2.6, 18.15, DARK_OAK);
  b.part(18.2, 2.6, 17.8, 18.65, 3.1, 18.25, FLAME);
  b.lamp(19.4, 2.6, 19.4);
  // Boot aus einer Pilzkappe
  b.part(19.2, -0.4, 21, 21.8, 0.25, 22.6, { color: "#dc3f3b", trim: "#fff3e4", pattern: "spots" });
  b.part(19.5, 0.1, 21.2, 21.5, 0.32, 22.4, GILLS);
  b.part(20.4, 0.3, 21.7, 20.55, 2.6, 21.85, DARK_OAK);
  b.part(20.42, 1, 20.9, 20.5, 2.5, 21.7, { color: "#fff3e4", pattern: "boards" });

  for (const [x, z, height, cap] of [[11, 12, 1.5, "#dc3f3b"], [12, 13, 0.8, "#dc3f3b"], [10, 15, 1, "#f0913a"], [16, 12, 1.7, "#8f6fd6"], [17, 13, 0.9, "#8f6fd6"], [22, 10, 1.4, "#dc3f3b"], [2, 21, 1.6, "#dc3f3b"], [3, 22, 0.8, "#dc3f3b"], [1, 10, 1.2, "#f0913a"], [11, 22, 1.3, "#f0913a"], [13, 8, 1.1, "#c98d58"], [9, 23, 0.7, "#8f6fd6"], [23, 3, 1, "#8f6fd6"]] as const) toadstool(b, x, z, height, cap);
  for (const [x, z] of [[13, 15], [9, 13], [20, 12], [7, 22], [1, 13]]) toadstool(b, x, z, 0.6, "#8ff0e4", true);
  lanternPost(b, 9, 17, { lit: true });
  fence(b, [1, 19], [4, 19]);
  for (const [x, z] of [[21, 8], [14, 11], [3, 11]]) bush(b, x, z, VIOLET, "#ff8fb4");
  for (const [x, z] of [[15, 9], [12, 21], [23, 12]]) boulder(b, x, z, ROCK, 1);
  for (const [x, z, color] of [[12, 10, "#ffd34d"], [15, 14, "#ffffff"], [8, 11, "#ff8fb4"], [2, 12, "#ffffff"], [20, 9, "#ffd34d"], [10, 21, "#ff8fb4"], [19, 11, "#ffffff"]] as const) flower(b, x, z, color);
  for (const [x, z] of [[14, 13], [10, 13], [18, 12], [4, 21], [6, 23], [22, 6], [11, 16], [16, 8], [0, 15], [13, 5]]) tuft(b, x, z, "#8a6fae");
}
