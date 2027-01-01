import type { Material } from "./builder.ts";

/** Stoffe, aus denen mehrere Landschaften bauen. */
export const SOIL: Material = { color: "#96623a", pattern: "soil" };
export const STONE: Material = { color: "#8d909b", pattern: "stone" };
export const COBBLE: Material = { color: "#92949c", pattern: "cobble" };
export const COAL: Material = { color: "#8d909b", trim: "#3d3f48", pattern: "ore" };
export const IRON: Material = { color: "#8d909b", trim: "#d9a988", pattern: "ore" };
export const GOLD_ORE: Material = { color: "#8d909b", trim: "#f5cf4a", pattern: "ore" };
export const OAK: Material = { color: "#b5834c", pattern: "boards" };
export const DARK_OAK: Material = { color: "#6d4527", pattern: "boards" };
export const LOG: Material = { color: "#75502f", trim: "#b98f59", pattern: "log" };
export const TIMBER: Material = { color: "#5d3a21", pattern: "slats" };
export const IRON_BAR: Material = { color: "#4a4d57" };
export const PANE: Material = { color: "#ffd873", trim: "#5d3a21", pattern: "window", glows: true };
export const FLAME: Material = { color: "#ffc247", glows: true };
export const STEM_GREEN: Material = { color: "#4f8f3a" };

/** Zufall von 0 bis 1, der nur vom Ort abhängt. */
export const scatter = (x: number, y: number, z: number) => Math.abs(Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453) % 1;

/** Wasser mit einzelnen hellen Wellen. */
export const waterOf = (color: string, foam: string) => (x: number, y: number, z: number): Material =>
  ({ color, trim: foam, pattern: scatter(x, y, z) < 0.3 ? "ripple" : "plain", clear: true });

export const turf = (color: string, soil = SOIL.color): Material => ({ color, trim: soil, pattern: "turf" });

/** Fels mit eingestreuten Erzen; die Lage hängt nur vom Ort ab. */
export const rockWith = (rock: Material, ...ores: Material[]) => (x: number, y: number, z: number): Material => ores[Math.floor(scatter(x, y, z) * 48)] ?? rock;
