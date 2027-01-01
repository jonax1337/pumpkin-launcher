import type { Builder, Material } from "./builder.ts";
import { COAL, COBBLE, DARK_OAK, FLAME, IRON, IRON_BAR, OAK, PANE, rockWith, STONE, turf, waterOf } from "./materials.ts";
import { barrel, broadleaf, bush, crate, lanternPost, leaves, tuft, windowOn } from "./props.ts";

const BRICK: Material = { color: "#b25a41", trim: "#d8bfa4", pattern: "brick" };
const ANDESITE: Material = { color: "#9ba19d", pattern: "plate" };
const BRASS: Material = { color: "#e0a93f", pattern: "plate" };
const COPPER: Material = { color: "#cd7650", pattern: "plate" };
const PAVING: Material = { color: "#a9a79e", pattern: "masonry" };
const WATER = waterOf("#3f93bf", "#d9f4ff");
const GRASS = [turf("#8eb457"), turf("#99bd5f"), turf("#84a950")];
const GREEN = leaves("#a5c667", "#82aa4c", "#61873a");

/** Zahnrad in einer senkrechten Ebene: `axis` ist seine Achse, `from` und `to` seine Dicke darauf. */
function gear(b: Builder, axis: "x" | "z", [c, cy]: readonly [number, number], from: number, to: number, radius: number, rim: Material, hub: Material) {
  const put = (u0: number, v0: number, u1: number, v1: number, near: number, far: number, material: Material) =>
    axis === "x" ? b.part(near, cy + v0, c + u0, far, cy + v1, c + u1, material) : b.part(c + u0, cy + v0, near, c + u1, cy + v1, far, material);
  const step = 0.5;
  for (let u = -radius; u < radius; u += step)
    for (let v = -radius; v < radius; v += step) {
      const distance = Math.hypot(u + step / 2, v + step / 2);
      if (distance < radius && distance > radius - 0.8) put(u, v, u + step, v + step, from, to, rim);
    }
  const spoke = radius - 0.6;
  put(-spoke, -0.17, spoke, 0.17, from + 0.08, to - 0.08, rim);
  put(-0.17, -spoke, 0.17, spoke, from + 0.08, to - 0.08, rim);
  for (let i = 0; i < 8; i++) {
    const [u, v] = [Math.cos((i * Math.PI) / 4) * (radius + 0.1), Math.sin((i * Math.PI) / 4) * (radius + 0.1)];
    put(u - 0.24, v - 0.24, u + 0.24, v + 0.24, from, to, rim);
  }
  put(-0.45, -0.45, 0.45, 0.45, from - 0.15, to + 0.15, hub);
}

export function factory(b: Builder) {
  b.ground(
    (x, z) => (x + z < 8 ? 1 : 0),
    (x, _, z) => (x > 1 && x < 18 && z > 2 && z < 17 && b.random() > 0.06 ? PAVING : b.pick(GRASS)),
    { color: "#8a6240", pattern: "soil" },
    rockWith(STONE, IRON, COAL, { ...STONE, trim: "#e0884f", pattern: "ore" }),
  );

  // Kanal für das Mühlrad
  for (let x = 19; x < 22; x++) for (let z = 0; z < 24; z++) b.flood(x, z, -1, -3, WATER, { color: "#8f8a78", pattern: "cobble" });
  for (let z = 0; z < 24; z++) b.pave(18, z, COBBLE);

  // Halle mit Sägezahndach
  b.box(3, 1, 2, 15, 1, 9, COBBLE);
  b.box(3, 2, 2, 15, 6, 9, BRICK);
  for (const x of [3, 7, 11, 15]) for (const z of [2, 9]) b.box(x, 1, z, x, 6, z, { color: "#8f4534", trim: "#c9ab90", pattern: "brick" });
  for (const x of [5, 9, 13]) {
    for (const y of [4, 5]) for (const a of [0, -1]) windowOn(b, "+z", x + a + 0, y, 9, { pane: { ...PANE, trim: "#4a4d57" } });
    windowOn(b, "-z", x, 4, 2);
  }
  for (const z of [4, 7]) for (const y of [4, 5]) windowOn(b, "+x", 15, y, z, { pane: { ...PANE, trim: "#4a4d57" } });
  b.part(2.8, 7, 1.8, 16.2, 7.3, 10.2, { color: "#8d8478", pattern: "masonry" });
  for (const x of [3, 7.33, 11.66]) {
    for (let i = 0; i < 8; i++) b.part(x + i * 0.54, 7.3, 2.2, x + (i + 1) * 0.54, 9.6 - i * 0.28, 9.8, i === 0 ? { color: "#ffdf8c", trim: "#4a4d57", pattern: "window", glows: true } : { color: "#5f7480", pattern: "slats" });
  }
  // Tor mit Rampe
  b.onWall("+z", 6, 1, 9, [0.4, 0, 2.6, 2.6], 0.12, IRON_BAR);
  for (let i = 0; i < 4; i++) b.onWall("+z", 6, 1, 9, [0.55, 0.1 + i * 0.6, 2.45, 0.6 + i * 0.6], 0.2, { color: "#e3a43b", pattern: "slats" });

  // Schornsteine
  for (const [x, z, top] of [[4, 4, 15], [7, 3, 13]]) {
    b.box(x, 7, z, x + 1, top, z + 1, BRICK);
    b.part(x - 0.15, top - 0.6, z - 0.15, x + 2.15, top - 0.1, z + 2.15, IRON_BAR);
    b.part(x - 0.2, top + 1, z - 0.2, x + 2.2, top + 1.4, z + 2.2, COBBLE);
    b.part(x + 0.3, top + 1.4, z + 0.3, x + 1.7, top + 1.45, z + 1.7, { color: "#2b2a2e" });
  }
  // Kessel und Rohre
  b.box(17, 1, 11, 17, 3, 12, COPPER);
  b.box(16, 1, 11, 16, 3, 12, COPPER);
  b.part(15.85, 3.8, 10.85, 18.15, 4.15, 13.15, BRASS);
  b.part(15.85, 1.9, 10.85, 18.15, 2.1, 13.15, BRASS);
  b.part(16.7, 4.15, 11.7, 17.3, 6.3, 12.3, COPPER);
  b.part(16.7, 5.7, 9.9, 17.3, 6.3, 12.3, COPPER);
  b.part(16.2, 5.7, 9.4, 17.3, 6.3, 10, COPPER);
  b.onWall("+z", 16, 1, 12, [0.5, 0.2, 1.5, 0.75], 0.08, { color: "#ff9a3c", glows: true });

  // Mühlrad im Kanal
  b.part(15.9, 2.3, 5.3, 21.6, 2.75, 5.75, DARK_OAK);
  gear(b, "x", [5.5, 2.5], 19.3, 20.7, 3.1, OAK, DARK_OAK);
  for (let i = 0; i < 12; i++) {
    const [u, v] = [Math.cos((i * Math.PI) / 6) * 3.1, Math.sin((i * Math.PI) / 6) * 3.1];
    b.part(19.1, 2.5 + v - 0.2, 5.5 + u - 0.2, 20.9, 2.5 + v + 0.2, 5.5 + u + 0.2, DARK_OAK);
  }
  // Zahnräder an der Hallenwand
  gear(b, "z", [12.6, 3.4], 10.25, 10.75, 1.9, BRASS, ANDESITE);
  gear(b, "z", [10, 2.2], 10.25, 10.75, 1, ANDESITE, BRASS);

  // Förderband mit Kisten
  for (let x = 2; x <= 13; x++) {
    b.part(x, 1.5, 13.1, x + 1, 1.75, 14.9, { color: "#3d4048", pattern: "gills" });
    for (const z of [12.95, 14.9]) b.part(x, 1.4, z, x + 1, 1.9, z + 0.15, BRASS);
    if (x % 3 === 2) for (const z of [13.1, 14.6]) b.part(x + 0.3, 1, z, x + 0.6, 1.5, z + 0.3, IRON_BAR);
  }
  for (const x of [3, 6, 9]) crate(b, x, 1.75, 13.5, 0.95);
  b.part(12.1, 1.75, 13.5, 12.9, 2.1, 14.5, { color: "#f1c453", pattern: "plate" });
  // Roboterarm über dem Band
  b.post(7, 1, 16, 1.6, 1, ANDESITE);
  b.post(7, 1.6, 16, 4, 0.4, BRASS);
  b.part(7.32, 3.7, 14.2, 7.68, 4.1, 16.7, ANDESITE);
  b.part(7.38, 2.9, 14.2, 7.62, 3.7, 14.45, IRON_BAR);

  // Gleis mit Lore
  for (let x = 0; x < 18; x++) {
    b.part(x + 0.2, 1, 18.1, x + 0.55, 1.08, 19.9, DARK_OAK);
    for (const z of [18.4, 19.45]) b.part(x, 1.08, z, x + 1, 1.2, z + 0.14, IRON_BAR);
  }
  for (const [x, load] of [[9, "#8d909b"], [12, "#e2874d"]] as const) {
    b.part(x, 1.35, 18.2, x + 2, 2.3, 19.8, ANDESITE);
    b.part(x + 0.15, 2.3, 18.35, x + 1.85, 2.5, 19.65, { color: load, pattern: "rock" });
    b.part(x + 0.4, 2.5, 18.7, x + 1.3, 2.75, 19.4, { color: load, pattern: "rock" });
    for (const a of [0.25, 1.4]) b.part(x + a, 1.15, 18.1, x + a + 0.35, 1.5, 19.9, IRON_BAR);
  }
  b.part(11, 1.5, 18.9, 12, 1.62, 19.1, IRON_BAR);

  // Lager
  crate(b, 2, 1, 11);
  crate(b, 3, 1, 11);
  crate(b, 2, 1.9, 11);
  barrel(b, 1, 13);
  barrel(b, 1, 15);
  barrel(b, 15, 16);
  crate(b, 14, 1, 16, 0.75);
  lanternPost(b, 17, 14, { height: 4, wood: IRON_BAR, lit: true });
  lanternPost(b, 2, 16, { height: 4, wood: IRON_BAR, lit: true });
  b.onWall("+z", 9, 5, 9, [0.1, 0.9, 0.9, 1.2], 0.6, IRON_BAR);
  b.lamp(8.5, 4.2, 12);
  b.lamp(17.6, 2.4, 14);
  b.post(17, 1.2, 13, 1.5, 0.3, FLAME);

  broadleaf(b, 3, 21, GREEN, { height: 3, radius: 2.3 });
  broadleaf(b, 22, 15, GREEN, { height: 3, radius: 1.9 });
  for (const [x, z] of [[7, 22], [13, 22], [23, 9], [16, 21]]) bush(b, x, z, GREEN);
  for (const [x, z] of [[5, 17], [10, 21], [11, 23], [15, 23], [22, 20], [23, 3], [1, 18], [17, 22], [0, 9], [1, 5], [22, 8]]) tuft(b, x, z, "#73963f");
}
