import type { Builder, Material } from "./builder.ts";
import { DARK_OAK, IRON_BAR, OAK, rockWith, STONE, turf, waterOf } from "./materials.ts";
import { barrel, boulder, crate, doorOn, flower, gable, lanternPost, leaves, palm, tuft, windowOn } from "./props.ts";

const SAND: Material = { color: "#f0d99a", pattern: "sand" };
const WATER = waterOf("#22afc6", "#e6fdff");
const FOAM: Material = { color: "#f4feff" };
const ROCK: Material = { color: "#8b8f98", pattern: "rock" };
const WHITE: Material = { color: "#fbf6ec", pattern: "masonry" };
const RED: Material = { color: "#e0483c", pattern: "masonry" };
const FRONDS = leaves("#8fd65a", "#62b94a", "#3f9640");
/** Warm und hell, denn das Wasser darüber zieht jede Farbe ins Blaue. */
const CORALS = ["#ffe9c4", "#ffd95e", "#ff9a5a", "#ffc4a8"];

function coral(b: Builder, x: number, z: number, color: string) {
  const y = b.surface(x, z) + 1;
  const tint: Material = { color, pattern: "leaves" };
  b.part(x + 0.38, y, z + 0.38, x + 0.62, y + 1, z + 0.62, tint);
  b.part(x + 0.1, y + 0.4, z + 0.4, x + 0.9, y + 0.6, z + 0.6, tint);
  b.part(x + 0.1, y + 0.6, z + 0.4, x + 0.28, y + 1.15, z + 0.6, tint);
  b.part(x + 0.72, y + 0.6, z + 0.36, x + 0.9, y + 0.95, z + 0.56, tint);
}

export function coast(b: Builder) {
  /** Wie weit ein Ort im Land liegt; unter 0 beginnt das Meer. */
  const inland = (x: number, z: number) => 21.5 - x * 0.62 - z * 0.95 + (b.noise(x + 3, z + 7, 5) - 0.5) * 5;
  const onRock = (x: number, z: number) => 4.4 - Math.hypot(x - 18.5, z - 4) + (b.noise(x, z, 1.8) - 0.5) * 1.8;
  const seabed = (x: number, z: number) => Math.max(-5, -2 + Math.floor(inland(x, z) * 0.32 + (b.noise(x, z, 3) - 0.5) * 1.6));
  b.ground(
    (x, z) => {
      const rock = onRock(x, z);
      if (rock > 0) return Math.min(3, Math.ceil(rock * 1.3));
      const land = inland(x, z);
      return land > 9 ? 2 : land > 6 ? 1 : land > 0 ? 0 : Math.min(-2, seabed(x, z));
    },
    (x, y, z) => (onRock(x, z) > 0 ? ROCK : y > 0 && inland(x, z) > 6.4 ? turf(b.pick(["#86c95a", "#91d162", "#7bbd52"]), "#c9a874") : SAND),
    (x, _, z) => (onRock(x, z) > 0 ? ROCK : SAND),
    rockWith({ color: "#c9a874", pattern: "stone" }, { color: "#c9a874", trim: "#f7efd8", pattern: "ore" }, STONE),
  );
  // Riff, darüber das Meer, am Rand Schaum
  b.asGround(() => {
    for (const [x, z] of [[14, 16], [16, 18], [18, 15], [19, 20], [13, 20], [21, 18], [17, 21], [22, 22], [11, 22], [15, 19], [20, 15], [23, 14]]) if (b.surface(x, z) < -2) coral(b, x, z, b.pick(CORALS));
    for (let x = 0; x < 24; x++) for (let z = 0; z < 24; z++) {
      const floor = b.surface(x, z);
      if (floor >= -1) continue;
      for (let y = floor + 1; y <= -1; y++) b.set(x, y, z, WATER);
    }
    for (let x = 0; x < 24; x++) for (let z = 0; z < 24; z++) {
      if (!b.blocks.get(`${x},-1,${z}`)?.clear) continue;
      for (const [dx, dz] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) {
        if (!b.blocks.get(`${x + dx},0,${z + dz}`)) continue;
        const [a, c] = [dx ? (dx < 0 ? 0 : 0.72) : 0, dz ? (dz < 0 ? 0 : 0.72) : 0];
        b.part(x + a, -0.16, z + c, x + (dx ? a + 0.28 : 1), -0.04, z + (dz ? c + 0.28 : 1), FOAM);
      }
    }
    for (const [x, z, long] of [[16, 14, 2.4], [12, 19, 3], [20, 17, 1.8], [15, 22, 2.2], [22, 12, 1.6], [7, 22, 1.8]]) b.part(x, -0.15, z, x + long, -0.08, z + 0.24, FOAM);
  });

  // Leuchtturm
  const [lx, lz] = [17, 3];
  const base = 4;
  for (let y = 0; y < 12; y++) {
    const width = 3.9 - y * 0.12;
    const edge = (4 - width) / 2;
    b.part(lx + edge, base + y, lz + edge, lx + 4 - edge, base + y + 1, lz + 4 - edge, Math.floor(y / 2) % 2 ? RED : WHITE);
  }
  b.part(lx - 0.15, base + 12, lz - 0.15, lx + 4.15, base + 12.3, lz + 4.15, IRON_BAR);
  for (const [x0, z0, x1, z1] of [[-0.15, -0.15, 4.15, -0.03], [-0.15, 4.03, 4.15, 4.15], [-0.15, -0.15, -0.03, 4.15], [4.03, -0.15, 4.15, 4.15]]) b.part(lx + x0, base + 12.75, lz + z0, lx + x1, base + 12.88, lz + z1, IRON_BAR);
  for (const x of [-0.15, 1.2, 2.6, 4.03]) for (const z of [-0.15, 1.2, 2.6, 4.03]) if (x < 0 || x > 4 || z < 0 || z > 4) b.part(lx + x, base + 12.3, lz + z, lx + x + 0.12, base + 12.8, lz + z + 0.12, IRON_BAR);
  b.part(lx + 0.8, base + 12.3, lz + 0.8, lx + 3.2, base + 14.1, lz + 3.2, { color: "#fff0a8", trim: "#4a4d57", pattern: "window", glows: true });
  b.part(lx + 0.5, base + 14.1, lz + 0.5, lx + 3.5, base + 14.6, lz + 3.5, RED);
  b.part(lx + 1, base + 14.6, lz + 1, lx + 3, base + 15.1, lz + 3, RED);
  b.part(lx + 1.7, base + 15.1, lz + 1.7, lx + 2.3, base + 15.8, lz + 2.3, IRON_BAR);
  b.part(lx + 1.4, base, lz + 3.9, lx + 2.6, base + 2, lz + 4.02, DARK_OAK);
  for (const y of [4.3, 8.3]) { b.part(lx + 1.6, base + y, lz + 3.5, lx + 2.4, base + y + 1, lz + 3.86, IRON_BAR); b.part(lx + 1.72, base + y + 0.12, lz + 3.5, lx + 2.28, base + y + 0.88, lz + 3.9, { color: "#ffd873", glows: true }); }
  b.lamp(lx + 2, base + 13, lz + 5.2);
  b.lamp(lx + 5.4, base + 13, lz + 2);

  // Strandhaus auf Pfählen
  const plank: Material = { color: "#5fb3bd", pattern: "boards" };
  b.box(2, 3, 2, 7, 5, 6, plank);
  for (const x of [2, 7]) for (const z of [2, 6]) b.box(x, 3, z, x, 5, z, { color: "#f7efdf", pattern: "slats" });
  gable(b, [2, 2, 8, 7], 6, "z", { roof: { color: "#d9b06a", pattern: "straw", trim: "#b98d48" }, edge: { color: "#f7efdf" }, wall: plank });
  doorOn(b, "+z", 4, 3, 6, { color: "#f58a5b", pattern: "slats" });
  windowOn(b, "+z", 6, 4, 6, { box: "#ff7f8e" });
  windowOn(b, "+x", 7, 4, 4, { shutter: { color: "#f7efdf", pattern: "slats" } });
  windowOn(b, "-x", 2, 4, 4);
  windowOn(b, "-z", 4, 4, 2);
  b.lamp(6.2, 4.8, 8.6);

  // Steg mit Boot
  for (let z = 14; z <= 22; z++) {
    b.part(6, 0.55, z, 8.2, 0.75, z + 0.92, OAK);
    if (z % 3 === 0) for (const x of [5.9, 8]) b.part(x, -3, z + 0.3, x + 0.3, 1.2, z + 0.6, DARK_OAK);
  }
  const hull: Material = { color: "#e0483c", pattern: "boards" };
  b.part(9.6, -0.5, 16.4, 11.4, 0.4, 20, hull);
  b.part(9.9, -0.4, 20, 11.1, 0.4, 20.6, hull);
  b.part(9.45, 0.4, 16.2, 11.55, 0.56, 20.2, { color: "#fbf6ec" });
  b.part(9.8, 0.42, 16.7, 11.2, 0.6, 19.9, DARK_OAK);
  b.part(9.7, 0.6, 17.6, 11.3, 0.74, 18, OAK);
  b.part(10.4, 0.6, 18.7, 10.6, 4.6, 18.9, DARK_OAK);
  for (let i = 0; i < 6; i++) b.part(10.46, 1.1 + i * 0.55, 16.9 + i * 0.28, 10.54, 1.65 + i * 0.55, 18.7, { color: "#fff8e8", pattern: "boards" });
  crate(b, 7, 0.75, 19, 0.7);
  barrel(b, 6, 21, 0.75);
  lanternPost(b, 5, 13, { lit: true });

  // Strand
  palm(b, 11, 6, 6, 1, FRONDS);
  palm(b, 2, 12, 5, 0, FRONDS);
  palm(b, 12, 1, 5, -1, FRONDS);
  const canopy = [{ color: "#ff7f6b" }, { color: "#fff6e6" }];
  const py = b.surface(9, 11) + 1;
  b.part(9.44, py, 10.44, 9.56, py + 2.4, 10.56, { color: "#fbf6ec" });
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) b.part(8.1 + i * 0.7, py + 2.2 + (i % 3 && k % 3 ? 0.25 : 0), 9.1 + k * 0.7, 8.8 + i * 0.7, py + 2.45 + (i % 3 && k % 3 ? 0.25 : 0), 9.8 + k * 0.7, canopy[(i + k) % 2]);
  b.part(10.4, py, 10, 11.1, py + 0.08, 11.6, { color: "#6fc3e8", trim: "#fbf6ec", pattern: "gills" });
  for (const [x, z, size] of [[15, 7, 1.4], [21, 8, 1.2], [14, 4, 1], [22, 2, 1.1]]) boulder(b, x, z, ROCK, size);
  for (const [x, z] of [[8, 1], [1, 8], [9, 4], [1, 1], [10, 2]]) flower(b, x, z, b.pick(["#ff7f8e", "#ffffff", "#ffd95e"]));
  for (const [x, z] of [[9, 2], [1, 9], [0, 6], [8, 7], [13, 3], [3, 10], [6, 9], [1, 15]]) tuft(b, x, z, "#6fae4a", 0.7);
  for (const [x, z, color] of [[7, 10, "#ffb14a"], [4, 14, "#ff9fd0"], [12, 9, "#fbf6ec"]] as const) { const y = b.surface(x, z) + 1; if (y > 0) b.part(x + 0.3, y, z + 0.3, x + 0.7, y + 0.14, z + 0.7, { color }); }
}
