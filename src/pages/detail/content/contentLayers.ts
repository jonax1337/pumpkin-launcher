import type { TKey } from "@/i18n";
import { readInstanceLayer, type InstanceLayer } from "@/lib/routes";
import type { Instance, ModKind } from "@/lib/types";
import type { Layer } from "@/stage/landscapes";

/** Eine Beschriftung am Modell: Schicht der Adresse (null = alles) und die Schicht des Modells, zu der sie gehört. */
export type ContentLayer = { id: InstanceLayer | null; block: Layer | null; label: TKey };

const LAYERS: ContentLayer[] = [
  { id: null, block: null, label: "build.layer.all" },
  { id: "look", block: "things", label: "build.layer.look" },
  { id: "mods", block: "top", label: "build.layer.mods" },
  { id: "loader", block: "mid", label: "build.layer.loader" },
  { id: "minecraft", block: "low", label: "build.layer.minecraft" },
];

/** Die Schicht des Modells, in der ein Inhalt dieser Art steckt. */
export const blockOf = (kind: ModKind): Layer => (kind === "mod" ? "top" : "things");

const NEEDS_LOADER: (InstanceLayer | null)[] = ["mods", "loader"];

/** Die Schichten der Instanz; ohne Loader gibt es weder Mods noch Loader. */
export const layersOf = ({ loader }: Pick<Instance, "loader">) => LAYERS.filter(({ id }) => loader !== "vanilla" || !NEEDS_LOADER.includes(id));

/** Die Schicht der Adresse; eine, die diese Instanz nicht hat, gilt als „Alle“. */
export function chosenLayer(instance: Pick<Instance, "loader">, params: URLSearchParams): ContentLayer {
  const id = readInstanceLayer(params);
  return layersOf(instance).find((layer) => layer.id === id) ?? LAYERS[0];
}
