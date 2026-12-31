import type { Builder, Material } from "./builder.ts";
import { DARK_OAK, FLAME, OAK, rockWith, turf, waterOf } from "./materials.ts";
import { broadleaf, doorOn, fence, flower, gable, hangingLantern, leaves, tuft, windowOn } from "./props.ts";

const GRASS = [turf("#7fcf8a", "#8a6a86"), turf("#8ad896", "#8a6a86"), turf("#74c481", "#8a6a86")];
const SOIL: Material = { color: "#8a6a86", pattern: "soil" };
const ROCK: Material = { color: "#9c93b4", pattern: "stone" };
const WATER = waterOf("#58b9ea", "#e8f8ff");
const PINK = leaves("#ffb5da", "#f58fc2", "#d56aa5");
const LILAC = leaves("#cfa8f5", "#b184ea", "#8f62c9");
const CRYSTAL: Material = { color: "#8df0ea", pattern: "ice", glows: true };

function crystals(b: Builder, x: number, y: number, z: number, size: number) {
  b.part(x + 0.3, y, z + 0.3, x + 0.7, y + size, z + 0.7, CRYSTAL);
  b.part(x + 0.62, y, z + 0.15, x + 0.92, y + size * 0.55, z + 0.45, { ...CRYSTAL, color: "#b8a4ff" });
  b.part(x + 0.12, y, z + 0.6, x + 0.4, y + size * 0.7, z + 0.88, { ...CRYSTAL, color: "#ff9fe0" });
}

/** Hängebrücke entlang x mit durchhängenden Planken. */
function hangingBridge(b: Builder, x0: number, x1: number, y: number, z: number) {
  for (let x = x0; x < x1; x += 0.5) {
    const t = (x + 0.25 - x0) / (x1 - x0);
    const sag = y - Math.sin(t * Math.PI) * 0.9;
    b.part(x + 0.04, sag - 0.16, z, x + 0.44, sag, z + 1.4, OAK);
    for (const side of [z - 0.02, z + 1.32]) b.part(x, sag + 0.72, side, x + 0.5, sag + 0.82, side + 0.1, { color: "#e9d3a4" });
    if (Math.round((x - x0) * 2) % 3 === 0) for (const side of [z, z + 1.32]) b.part(x + 0.2, sag, side, x + 0.28, sag + 0.75, side + 0.08, { color: "#e9d3a4" });
  }
}

export function islands(b: Builder) {
  const rock = rockWith(ROCK, { ...ROCK, trim: "#8df0ea", pattern: "ore" }, { ...ROCK, trim: "#ff9fe0", pattern: "ore" });
  b.island(8.5, 0, 9.5, 9.2, 8, () => b.pick(GRASS), SOIL, rock);
  b.island(20, 2, 4, 3.6, 5, () => b.pick(GRASS), SOIL, rock);
  b.island(19, -1, 18.5, 4.6, 5, () => b.pick(GRASS), SOIL, rock);
  b.island(5, -2, 21.2, 2.5, 3, () => b.pick(GRASS), SOIL, rock);
  // Kleine Kuppe auf der Hauptinsel
  b.asGround(() => {
    for (let x = 0; x < 13; x++) for (let z = 0; z < 12; z++) {
      const distance = Math.hypot(x - 6, z - 6) + (b.noise(x, z, 2) - 0.5);
      if (distance < 5.4) b.set(x, 1, z, GRASS[(x + z) % 3]);
      if (distance < 4.4) { b.set(x, 1, z, SOIL); b.set(x, 2, z, GRASS[(x * 2 + z) % 3]); }
    }
  });

  // Teich mit Wasserfall über die Kante
  for (let x = 9; x <= 13; x++) for (let z = 11; z <= 15; z++) if (Math.hypot(x - 11, z - 13) < 2.4) b.flood(x, z, 0, -2, WATER, { color: "#d9c7e6", pattern: "sand" });
  const rim: [number, number][] = [];
  for (let z = 13; z < 22; z++) if (b.has(11, 0, z)) { b.flood(11, z, 0, -1, WATER, SOIL); rim.push([11, z]); }
  const edge = rim.length ? rim[rim.length - 1][1] + 1 : 18;
  b.part(11.1, -7, edge + 0.02, 11.9, 0.8, edge + 0.42, { color: "#58b9ea", clear: true });
  for (const [dx, dy, dz] of [[-0.2, -7.6, 0.1], [0.7, -8, 0.4], [0.3, -8.6, -0.1]]) b.part(11 + dx, dy, edge + dz, 11.4 + dx, dy + 0.35, edge + dz + 0.35, { color: "#eafaff", clear: true });

  // Haus mit Blick ins Leere
  const wall: Material = { color: "#fbeef2", pattern: "sand" };
  b.box(3, 3, 3, 8, 5, 7, wall);
  for (const x of [3, 8]) for (const z of [3, 7]) b.box(x, 3, z, x, 5, z, { color: "#8d5f8c", pattern: "slats" });
  gable(b, [3, 3, 9, 8], 6, "x", { roof: { color: "#7d6fd1", pattern: "shingle" }, edge: { color: "#5d4ea8" }, wall });
  doorOn(b, "+z", 5, 3, 7, { color: "#d56aa5", pattern: "slats" });
  windowOn(b, "+z", 7, 4, 7, { box: "#ffd34d" });
  windowOn(b, "+x", 8, 4, 5, { box: "#ffffff" });
  windowOn(b, "-x", 3, 4, 5);
  windowOn(b, "-z", 5, 4, 3);
  hangingLantern(b, 4, 5.8, 8);
  b.lamp(6.2, 4.6, 9.4);

  hangingBridge(b, 15.6, 18, 1.9, 6.2);
  for (const z of [6.1, 7.5]) { b.part(15.4, 1, z, 15.6, 2.9, z + 0.2, DARK_OAK); b.part(18, 2.4, z, 18.2, 3.9, z + 0.2, DARK_OAK); }

  // Heißluftballon
  const [bx, bz] = [20.5, 9.5];
  const stripes = ["#ff7fae", "#fff3f8"];
  for (let y = 9; y <= 15; y++) {
    const radius = [1.6, 2.4, 2.9, 3, 2.8, 2.2, 1.2][y - 9];
    for (let x = 16; x < 24; x++)
      for (let z = 5; z < 15; z++)
        if (Math.hypot(x + 0.5 - bx, z + 0.5 - bz) < radius) b.set(x, y, z, { color: stripes[Math.floor(((Math.atan2(z + 0.5 - bz, x + 0.5 - bx) + Math.PI) / Math.PI) * 4 + 0.01) % 2], pattern: "gills" });
  }
  b.part(bx - 0.9, 6, bz - 0.9, bx + 0.9, 7, bz + 0.9, { color: "#c08a4e", trim: "#9a6a38", pattern: "weave" });
  b.part(bx - 1, 6.95, bz - 1, bx + 1, 7.12, bz + 1, DARK_OAK);
  for (const [dx, dz] of [[-0.9, -0.9], [0.82, -0.9], [-0.9, 0.82], [0.82, 0.82]]) b.part(bx + dx, 7, bz + dz, bx + dx + 0.08, 9, bz + dz + 0.08, { color: "#e9d3a4" });
  b.part(bx - 0.25, 7.9, bz - 0.25, bx + 0.25, 8.5, bz + 0.25, FLAME);
  b.lamp(bx, 8, bz + 1.4);

  broadleaf(b, 20, 3, PINK, { height: 3, radius: 2.3 });
  broadleaf(b, 3, 12, LILAC, { height: 4, radius: 2.7 });
  broadleaf(b, 20, 19, PINK, { height: 3, radius: 2.4 });
  crystals(b, 16, 0, 18, 1.6);
  crystals(b, 7, 1, 16, 1.9);
  crystals(b, 5, -1, 21, 1.7);
  crystals(b, 14, 1, 9, 1.3);
  b.lamp(8.4, 2.4, 17.4);
  b.lamp(17.4, 1.2, 19.4);
  fence(b, [7, 11], [4, 11], { color: "#fbeef2", pattern: "boards" });
  for (const [x, z, color] of [[8, 13, "#ffffff"], [14, 11, "#ffd34d"], [13, 16, "#ff7fae"], [9, 9, "#ffffff"], [18, 20, "#ffd34d"], [6, 14, "#ff7fae"], [10, 8, "#ffd34d"], [15, 13, "#ffffff"], [21, 17, "#ffffff"]] as const) flower(b, x, z, color);
  for (const [x, z] of [[7, 9], [12, 9], [5, 15], [9, 17], [14, 14], [19, 21], [21, 5], [18, 16], [2, 9]]) tuft(b, x, z, "#58ad68");
}
