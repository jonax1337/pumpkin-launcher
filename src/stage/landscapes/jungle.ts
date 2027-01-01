import type { Builder, Material } from "./builder.ts";
import { FLAME, GOLD_ORE, rockWith, STONE, turf, waterOf } from "./materials.ts";
import { boulder, broadleaf, bush, crown, flower, leaves, tuft } from "./props.ts";

const GRASS = [turf("#4fae4c", "#7a5533"), turf("#5cba53", "#7a5533"), turf("#459f45", "#7a5533")];
const MOSSY: Material = { color: "#8f9a8b", trim: "#5c9a4a", pattern: "moss" };
const CARVED: Material = { color: "#a3ab9b", pattern: "masonry" };
const DARK: Material = { color: "#1f2b26" };
const WATER = waterOf("#2fa39a", "#d2fff2");
const VINE: Material = { color: "#3f8f3c", pattern: "leaves" };
const PALMY = leaves("#7ccf4e", "#4fae44", "#2f8438");
const DEEP = leaves("#5cbb4d", "#37943f", "#227034");

function vine(b: Builder, side: "+x" | "+z", x: number, y: number, z: number, length: number) {
  for (let k = 0; k < length; k++) b.onWall(side, x, y - k, z, [0.1 + b.random() * 0.2, k === length - 1 ? 0.4 : 0, 0.7 + b.random() * 0.25, 1], 0.12, VINE);
}

function torch(b: Builder, x: number, y: number, z: number) {
  b.part(x + 0.42, y, z + 0.42, x + 0.58, y + 0.6, z + 0.58, { color: "#7a5533" });
  b.part(x + 0.36, y + 0.6, z + 0.36, x + 0.64, y + 0.95, z + 0.64, FLAME);
}

/** Urwaldriese mit Brettwurzeln. */
function giant(b: Builder, x: number, z: number, height: number, radius: number) {
  const y = b.surface(x, z) + 1;
  const bark: Material = { color: "#6f5136", trim: "#a78352", pattern: "log" };
  b.box(x, y, z, x + 1, y + height, z + 1, bark);
  for (const [a, c] of [[-1, 0], [2, 1], [0, 2], [1, -1]]) {
    b.set(x + a, y, z + c, bark);
    b.part(x + a + 0.1, y + 1, z + c + 0.1, x + a + 0.9, y + 1.7, z + c + 0.9, bark);
  }
  crown(b, x + 0.5, y + height + 1, z + 0.5, radius, radius * 0.6, radius, DEEP);
  crown(b, x + 2.5, y + height - 1.5, z + 1.5, radius * 0.55, radius * 0.34, radius * 0.55, PALMY);
  crown(b, x - 1.5, y + height - 0.5, z + 2, radius * 0.55, radius * 0.36, radius * 0.55, DEEP);
  vine(b, "+x", x + 1, y + height - 2, z, 5);
  vine(b, "+z", x, y + height - 1, z + 1, 6);
}

export function jungle(b: Builder) {
  const inPool = (x: number, z: number) => Math.hypot((x - 17) * 0.9, z - 18) + (b.noise(x, z, 3) - 0.5) * 2.4 < 5.6;
  b.ground(
    (x, z) => (x < 14 && z < 13 ? 1 : b.noise(x + 9, z + 3, 4) > 0.62 && !inPool(x, z) ? 1 : 0),
    () => b.pick(GRASS),
    { color: "#7a5533", pattern: "soil" },
    rockWith(STONE, GOLD_ORE, { ...STONE, trim: "#58c98a", pattern: "ore" }),
  );
  for (let x = 0; x < 24; x++) for (let z = 0; z < 24; z++) if (inPool(x, z)) b.flood(x, z, -1, -3 + (b.noise(x, z, 2) > 0.6 ? 1 : 0), WATER, { color: "#a89f72", trim: "#5c9a4a", pattern: "moss" });

  // Stufentempel
  const stone = (x: number, y: number, z: number) => (b.noise(x * 3 + y * 5, z * 3 + y, 2.2) > 0.55 ? MOSSY : CARVED);
  const [cx, cz] = [7, 6];
  for (const [y, reach] of [[2, 6], [3, 6], [4, 5], [5, 4], [6, 4]]) b.box(cx - reach, y, cz - reach + 1, cx + reach, y, cz + reach - 1, stone);
  for (const [y, reach] of [[2, 6.2], [4, 5.2], [5, 4.2]]) {
    b.part(cx - reach, y + (y === 4 ? 0.8 : 1.8) - (y === 5 ? 0 : 0), cz - reach + 1, cx + reach + 1, y + (y === 4 ? 1.02 : 2.02), cz + reach, { color: "#b9c0ae", pattern: "stone" });
  }
  b.box(cx - 2, 7, cz - 2, cx + 2, 9, cz + 2, stone);
  b.clear(cx, 7, cz + 1, cx, 8, cz + 2);
  b.clear(cx + 1, 7, cz, cx + 2, 8, cz);
  b.box(cx, 7, cz, cx, 8, cz, { color: "#ffcf5e", trim: "#c98a2b", pattern: "spots", glows: true });
  b.part(cx - 2.4, 10, cz - 2.4, cx + 3.4, 10.5, cz + 3.4, CARVED);
  b.part(cx - 1.5, 10.5, cz - 1.5, cx + 2.5, 11.2, cz + 2.5, MOSSY);
  b.part(cx - 0.3, 11.2, cz - 0.3, cx + 1.3, 12, cz + 1.3, { color: "#e7b63f", pattern: "plate" });
  // Treppe zur linken und rechten Seite
  for (let i = 0; i < 10; i++) {
    b.part(cx - 1, 2, cz + 9.6 - i * 0.72 - 0.72, cx + 2, 2.5 + i * 0.5, cz + 9.6 - i * 0.72, { color: "#b3baa8", pattern: "stone" });
  }
  for (const x of [cx - 1.5, cx + 2]) b.part(x, 2, cz + 5.4, x + 0.5, 4.4, cz + 7.4, MOSSY);
  // Gesicht über dem Eingang, Säulen, Ranken
  for (const a of [-0.9, 1.3]) b.part(cx + a, 9.1, cz + 3, cx + a + 0.6, 9.6, cz + 3.1, DARK);
  for (const x of [cx - 2, cx + 2]) b.onWall("+z", x, 7, cz + 2, [0.2, 0, 0.8, 3], 0.25, { color: "#c3c9b6", pattern: "gills" });
  for (const [x, y, z, n] of [[13, 3, 4, 2], [13, 3, 8, 2], [12, 4, 6, 2], [11, 6, 3, 2], [9, 9, 5, 3]]) vine(b, "+x", x, y, z, n);
  for (const [x, y, z, n] of [[2, 3, 11, 2], [4, 4, 10, 1], [11, 3, 11, 2], [4, 6, 9, 2], [10, 6, 9, 2]]) vine(b, "+z", x, y, z, n);
  torch(b, 4, 4, 11);
  torch(b, 10, 4, 11);
  torch(b, 5, 7, 9);
  torch(b, 9, 7, 9);
  b.lamp(7.5, 8, 10.6);
  b.lamp(4.5, 5.6, 13);
  b.lamp(10.8, 5.6, 13);

  // Umgestürzte Säulen
  for (const [x, z, height] of [[14, 13, 3], [2, 15, 2]]) {
    const y = b.surface(x, z) + 1;
    b.post(x, y, z, y + 0.4, 1, CARVED);
    b.post(x, y + 0.4, z, y + height, 0.7, { color: "#b3baa8", pattern: "gills" });
  }
  b.part(4, b.surface(4, 18) + 1, 18.1, 7.4, b.surface(4, 18) + 1.8, 18.9, { color: "#b3baa8", pattern: "gills" });

  giant(b, 18, 5, 10, 4.6);
  giant(b, 2, 19, 6, 3.4);
  broadleaf(b, 21, 11, PALMY, { height: 3, radius: 2.1 });

  // Seerosen, Bambus und Unterholz
  for (const [x, z, bloom] of [[14, 17, 1], [16, 20, 0], [18, 16, 0], [20, 19, 1], [17, 22, 1], [15, 19, 0], [21, 21, 0]]) {
    b.part(x + 0.1, -0.14, z + 0.1, x + 0.95, -0.06, z + 0.9, { color: "#58b548" });
    if (bloom) { b.part(x + 0.3, -0.06, z + 0.3, x + 0.7, 0.16, z + 0.7, { color: "#ff9ccb" }); b.part(x + 0.42, 0.16, z + 0.42, x + 0.58, 0.26, z + 0.58, { color: "#ffe08a" }); }
  }
  for (const [x, z, height] of [[23, 13, 6], [22, 14, 7.5], [23, 15, 5], [22, 12, 5.5], [10, 22, 5], [9, 23, 6.5], [11, 23, 4.5]]) {
    const y = b.surface(x, z) + 1;
    const dx = b.random() * 0.4;
    for (let k = 0; k < height; k++) b.part(x + 0.2 + dx, y + k, z + 0.35, x + 0.46 + dx, y + k + 0.93, z + 0.61, { color: "#9cc94f" });
    for (const [a, k] of [[-0.35, 0.95], [0.3, 0.75], [-0.2, 0.55]]) b.part(x + 0.33 + dx + a, y + height * k, z + 0.2, x + 0.75 + dx + a, y + height * k + 0.3, z + 0.75, { color: "#7ab842", pattern: "leaves" });
  }
  for (const [x, z] of [[15, 9], [16, 11], [1, 14], [12, 15], [22, 2], [15, 1], [7, 21]]) bush(b, x, z, PALMY);
  for (const [x, z] of [[10, 17], [12, 13], [8, 15], [20, 9]]) boulder(b, x, z, MOSSY, 0.9 + b.random() * 0.5);
  for (const [x, z, color] of [[11, 16, "#ff6fae"], [5, 21, "#ffb43d"], [19, 10, "#ff6fae"], [14, 11, "#ffb43d"], [3, 16, "#ffffff"], [12, 21, "#ff6fae"]] as const) flower(b, x, z, color);
  for (const [x, z] of [[9, 16], [11, 19], [6, 16], [1, 17], [16, 2], [21, 9], [17, 11], [23, 6], [8, 19], [5, 23], [13, 1], [23, 22]]) tuft(b, x, z, "#2f8a3a", 0.9);
}
