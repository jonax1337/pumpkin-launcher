import { Builder, SIDE, type Block, type Layer, type Part } from "./landscapes/builder.ts";
import { canyon } from "./landscapes/canyon.ts";
import { cave } from "./landscapes/cave.ts";
import { coast } from "./landscapes/coast.ts";
import { desert } from "./landscapes/desert.ts";
import { end } from "./landscapes/end.ts";
import { factory } from "./landscapes/factory.ts";
import { islands } from "./landscapes/islands.ts";
import { jungle } from "./landscapes/jungle.ts";
import { mushroom } from "./landscapes/mushroom.ts";
import { nether } from "./landscapes/nether.ts";
import { snow } from "./landscapes/snow.ts";
import { village } from "./landscapes/village.ts";

export type { Block, Layer, Material, Part } from "./landscapes/builder.ts";

/** Die zwölf Landschaften. */
export type Landscape =
  | "village"
  | "factory"
  | "islands"
  | "jungle"
  | "canyon"
  | "snow"
  | "coast"
  | "nether"
  | "end"
  | "cave"
  | "desert"
  | "mushroom";

const BUILDERS: Record<Landscape, (builder: Builder) => void> = {
  village,
  factory,
  islands,
  jungle,
  canyon,
  snow,
  coast,
  nether,
  end,
  cave,
  desert,
  mushroom,
};
export const LANDSCAPES = Object.keys(BUILDERS) as readonly Landscape[];

/** Landschaften ohne Sockel: Ihr Schatten fällt mit Abstand auf den Tisch. */
export const FLOATING: ReadonlySet<Landscape> = new Set<Landscape>(["islands", "end"]);

/** Höhen, an denen der Boden in ebene Schichten geschnitten wird. Berge heben sich mit den Aufbauten. */
const CUT = { things: 4, top: 0, mid: -3 };

function layerOf(height: number, ground: boolean): Layer {
  if (!ground || height >= CUT.things) return "things";
  if (height >= CUT.top) return "top";
  return height >= CUT.mid ? "mid" : "low";
}

const inside = ({ x, z }: { x: number; z: number }) => x >= 0 && x < SIDE && z >= 0 && z < SIDE;

/** Eine Landschaft aus Blöcken und feinen Teilen; alles gehört zu genau einer der vier Schichten. */
export function landscapeShape(id: Landscape): { blocks: Block[]; parts: Part[]; lamps: Builder["lamps"] } {
  const builder = new Builder();
  BUILDERS[id](builder);
  return {
    // Kronen und Dächer dürfen beim Bauen über den Rand ragen, stehen bleibt nur, was auf der Grundfläche liegt.
    blocks: [...builder.blocks.values()].filter(inside).map(({ ground, level, ...block }) => ({ ...block, layer: layerOf(block.y - level, ground) })),
    parts: builder.parts.map(({ ground, level, ...part }) => ({ ...part, layer: layerOf(part.from[1] - level, ground) })),
    lamps: builder.lamps,
  };
}

/** Biome aus der Zeit vor den Landschaften, soweit sie nicht gleich heißen. */
const FORMER_BIOMES: ReadonlyMap<string, Landscape> = new Map([
  ["plains", "village"],
  ["forest", "jungle"],
  ["sea", "coast"],
]);

/** Landschaft zu einem gespeicherten oder mitgebrachten Namen; Unbekanntes ergibt `null`. */
export function landscapeOf(biome: string | undefined): Landscape | null {
  if (biome === undefined) return null;
  return LANDSCAPES.find((id) => id === biome) ?? FORMER_BIOMES.get(biome) ?? null;
}
