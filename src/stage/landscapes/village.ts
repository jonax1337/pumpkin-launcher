import type { Builder, Material } from "./builder.ts";
import { COAL, COBBLE, DARK_OAK, IRON, OAK, rockWith, STONE, TIMBER, turf, waterOf } from "./materials.ts";
import { barrel, broadleaf, bush, doorOn, fence, flower, gable, hay, lanternPost, leaves, pumpkin, tuft, windowOn } from "./props.ts";

const PLASTER: Material = { color: "#f1e2c4", pattern: "sand" };
const ROOF: Material = { color: "#cf4a33", pattern: "shingle" };
const WATER = waterOf("#3fa0dc", "#d9f4ff");
const PATH: Material = { color: "#c9a26a", trim: "#96623a", pattern: "soil" };
const GRASS = [turf("#79c04a"), turf("#84c94f"), turf("#70b645")];
const AMBER = leaves("#ffb84a", "#f79a2c", "#d9751c");
const YELLOW = leaves("#ffdc5e", "#f5be3a", "#d99a28");
const GREEN = leaves("#93cf58", "#6fb544", "#4f9438");

export function village(b: Builder) {
  const onHill = (x: number, z: number) => x < 12 && z < 10;
  b.ground(
    (x, z) => {
      if (onHill(x, z)) return 3;
      const rise = 17.5 - Math.max(x * 0.95 + 1, z * 1.1 + 2) + (b.noise(x, z, 3) - 0.5) * 2.4;
      return Math.max(0, Math.min(3, Math.floor(rise * 0.62)));
    },
    () => b.pick(GRASS),
    { color: "#96623a", pattern: "soil" },
    rockWith(STONE, COAL, IRON),
  );

  // Der Bach
  const bank = (z: number) => 16.4 + Math.sin(z * 0.42) * 1.5;
  for (let z = 0; z < 24; z++)
    for (let x = 12; x < 22; x++) {
      const off = Math.abs(x - bank(z));
      if (off < 1.7) b.flood(x, z, -1, -3, WATER, { color: "#d8c08a", pattern: "sand" });
      else if (off < 2.6 && b.random() < 0.45) b.pave(x, z, { color: "#dcc58f", trim: "#96623a", pattern: "sand" });
    }

  // Weg vom Haus über die Brücke
  const path = [[6, 10], [6, 11], [6, 12], [7, 12], [7, 13], [8, 13], [8, 14], [9, 14], [10, 14], [11, 14], [12, 14], [13, 14], [20, 14], [21, 14], [22, 14], [23, 14], [9, 13], [10, 13], [11, 13], [12, 13], [13, 13], [20, 13], [21, 13], [7, 11]];
  for (const [x, z] of path) b.pave(x, z, PATH);
  for (let x = 14; x <= 19; x++) {
    const rise = 1 + Math.sin(((x - 13.5) / 6) * Math.PI) * 0.9;
    b.part(x, rise - 0.25, 13, x + 1, rise, 15, OAK);
    for (const z of [12.9, 14.88]) {
      b.part(x + 0.4, rise, z, x + 0.62, rise + 0.75, z + 0.2, DARK_OAK);
      b.part(x, rise + 0.66, z, x + 1, rise + 0.84, z + 0.2, DARK_OAK);
    }
  }

  // Haus: Sockel aus Stein, Fachwerk, ziegelrotes Dach
  b.box(2, 4, 2, 9, 4, 7, COBBLE);
  b.box(2, 5, 2, 9, 7, 7, PLASTER);
  for (const x of [2, 9]) for (const z of [2, 7]) b.box(x, 5, z, x, 7, z, TIMBER);
  for (const [side, z] of [["+z", 7], ["-z", 2]] as const) for (let x = 2; x < 10; x++) b.onWall(side, x, 7, z, [0, 0.72, 1, 1], 0.08, TIMBER);
  for (const [side, x] of [["+x", 9], ["-x", 2]] as const) for (let z = 2; z < 8; z++) b.onWall(side, x, 7, z, [0, 0.72, 1, 1], 0.08, TIMBER);
  const shutter: Material = { color: "#4e8d7c", pattern: "slats" };
  for (const z of [3, 5]) windowOn(b, "+x", 9, 6, z, { box: "#ff6f86" });
  windowOn(b, "+z", 4, 6, 7, { shutter, box: "#ffd34d" });
  windowOn(b, "+z", 8, 6, 7, { shutter });
  for (const x of [4, 7]) windowOn(b, "-z", x, 6, 2, { shutter });
  windowOn(b, "-x", 2, 6, 4, { shutter });
  doorOn(b, "+z", 6, 4, 7);
  gable(b, [2, 2, 10, 8], 8, "x", { roof: ROOF, edge: DARK_OAK, wall: PLASTER });
  b.onWall("+x", 9, 9, 4, [0.55, 0.05, 1.45, 0.95], 0.08, { ...PLASTER, color: "#ffd873", trim: "#5d3a21", pattern: "window", glows: true });
  // Vordach und Stufe
  b.part(5.4, 6.25, 8, 7.6, 6.5, 9.3, ROOF);
  b.part(5.6, 6.5, 8, 7.4, 6.72, 8.7, ROOF);
  for (const x of [5.5, 7.3]) b.part(x, 4, 9, x + 0.2, 6.25, 9.2, TIMBER);
  b.part(5.5, 4, 8, 7.5, 4.25, 9.2, COBBLE);
  // Schornstein
  b.box(4, 8, 3, 4, 11, 3, { color: "#b5654a", trim: "#d9c7b0", pattern: "brick" });
  b.part(3.85, 12, 2.85, 5.15, 12.3, 4.15, COBBLE);
  barrel(b, 10, 8);
  bush(b, 10, 4, GREEN, "#ff5f6d");
  bush(b, 3, 8, GREEN);
  b.lamp(8.8, 6.4, 9.6);
  b.lamp(11.6, 6.6, 5.4);

  // Windmühle am anderen Ufer
  const [mx, mz] = [20, 5];
  b.box(mx - 1, 1, mz - 1, mx + 2, 2, mz + 2, COBBLE);
  b.box(mx - 1, 3, mz - 1, mx + 2, 5, mz + 2, PLASTER);
  b.part(mx - 0.75, 6, mz - 0.75, mx + 2.75, 9, mz + 2.75, PLASTER);
  for (const y of [5.85, 8.85]) b.part(mx - 0.95, y, mz - 0.95, mx + 2.95, y + 0.3, mz + 2.95, TIMBER);
  gable(b, [mx - 0.6, mz - 0.6, mx + 2.6, mz + 2.6], 9.2, "z", { roof: ROOF, edge: DARK_OAK, wall: OAK, eave: 0.5 });
  doorOn(b, "+z", mx, 1, mz + 2);
  windowOn(b, "+x", mx + 2, 4, mz, { shutter });
  const hub = [mx + 1, 7.6, mz + 2.75] as const;
  b.part(hub[0] - 0.3, hub[1] - 0.3, hub[2], hub[0] + 0.3, hub[1] + 0.3, hub[2] + 0.9, DARK_OAK);
  const sail: Material = { color: "#fbf3e2", pattern: "boards" };
  for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const arm = (from: number, to: number, low: number, high: number, near: number, far: number, material: Material) => {
      const [u0, u1] = a ? [a * from, a * to] : [low * c, high * c];
      const [v0, v1] = a ? [-low * a, -high * a] : [c * from, c * to];
      b.part(hub[0] + Math.min(u0, u1), hub[1] + Math.min(v0, v1), hub[2] + near, hub[0] + Math.max(u0, u1), hub[1] + Math.max(v0, v1), hub[2] + far, material);
    };
    arm(0.2, 4.4, -0.12, 0.12, 0.55, 0.75, DARK_OAK);
    arm(1.2, 4.3, 0.12, 1.05, 0.6, 0.7, sail);
  }

  // Kürbisfeld und Weizen
  for (let x = 2; x <= 7; x++)
    for (let z = 15; z <= 20; z++) {
      b.pave(x, z, { color: "#7a4c2a", pattern: "slats" });
      if (x >= 6) for (const [dx, dz] of [[0.1, 0.15], [0.55, 0.1], [0.3, 0.5], [0.7, 0.6], [0.12, 0.75]]) {
        const height = 0.75 + b.random() * 0.3;
        b.part(x + dx, 1, z + dz, x + dx + 0.12, height + 0.7, z + dz + 0.12, { color: "#d9a93a" });
        b.part(x + dx - 0.05, height + 0.6, z + dz - 0.05, x + dx + 0.17, height + 0.95, z + dz + 0.17, { color: "#f6d25a" });
      }
    }
  for (const [x, z] of [[2, 15], [4, 15], [3, 17], [2, 19], [4, 18], [4, 20]]) pumpkin(b, x, z);
  for (const [x, z] of [[3, 15], [2, 17], [4, 17], [3, 19], [2, 20]]) tuft(b, x, z, "#5f9f3f", 0.35);
  fence(b, [1, 14], [1, 21]);
  fence(b, [1, 21], [8, 21]);
  fence(b, [8, 21], [8, 17]);
  fence(b, [1, 14], [5, 14]);
  // Vogelscheuche
  b.part(5.44, 1, 17.44, 5.58, 3.1, 17.58, DARK_OAK);
  b.part(4.8, 2.1, 17.42, 6.2, 2.26, 17.58, DARK_OAK);
  b.part(5.15, 1.55, 17.3, 5.85, 2.4, 17.7, { color: "#4c78b8", pattern: "weave", trim: "#3d64a0" });
  b.part(5.22, 2.45, 17.22, 5.8, 3, 17.8, { color: "#f5851b", trim: "#c4600e", pattern: "pumpkin" });
  b.part(5.05, 2.98, 17.05, 5.97, 3.1, 17.97, { color: "#e2b83c" });
  b.part(5.3, 3.1, 17.3, 5.72, 3.42, 17.72, { color: "#e2b83c" });

  broadleaf(b, 2, 11, YELLOW, { height: 3, radius: 2.3 });
  broadleaf(b, 14, 1, GREEN, { height: 3, radius: 2.4 });
  broadleaf(b, 11, 20, AMBER, { height: 3, radius: 2.3 });
  bush(b, 22, 18, GREEN, "#ff5f6d");
  bush(b, 20, 22, GREEN);
  lanternPost(b, 12, 11, { lit: true });
  lanternPost(b, 10, 15);
  lanternPost(b, 21, 11, { lit: true });
  hay(b, 22, 1, 9);
  hay(b, 23, 1, 9);
  hay(b, 23, 1, 10);
  hay(b, 23, 2, 9);
  const blossoms = ["#ff6f86", "#ffffff", "#ffd34d", "#b98cf0"];
  for (const [x, z] of [[10, 11], [11, 16], [10, 17], [12, 17], [19, 17], [23, 16], [19, 21], [10, 22], [13, 22], [4, 12], [9, 11], [19, 10], [22, 22]]) flower(b, x, z, b.pick(blossoms));
  for (const [x, z] of [[11, 9], [13, 10], [10, 19], [9, 16], [18, 18], [20, 22], [23, 21], [14, 17], [0, 12], [12, 4], [22, 12], [18, 1], [9, 23], [3, 23]]) tuft(b, x, z, "#5fa53a");
}
