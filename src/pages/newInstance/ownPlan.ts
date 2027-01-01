// Reine Regeln von „Selbst bauen“. Ohne Laufzeit-Importe: Dieses Modul lädt auch das plain-node-Prüf-Skript.
import type { ModLoader } from "@/lib/types";
import type { Landscape, Layer } from "@/stage/landscapes";

export type Step = "minecraft" | "loader" | "mods" | "landscape";

/** Die Entscheidungen von unten nach oben; jede legt eine Schicht auf das Modell. */
export const STEPS = [
  { id: "minecraft", layer: "low" },
  { id: "loader", layer: "mid" },
  { id: "mods", layer: "top" },
  { id: "landscape", layer: "things" },
] as const satisfies readonly { id: Step; layer: Layer }[];

/** Gibt es den Loader für die gewählte Version? `unreachable`: Die Abfrage ging schief, also unbekannt. */
export type LoaderState = "loading" | "ready" | "missing" | "unreachable";

/** Was an die Stelle eines fehlenden Loaders tritt; ohne Loader geht immer. */
const SUBSTITUTES: readonly ModLoader[] = ["fabric", "forge", "vanilla"];

/** Der gewünschte Loader, oder sein Ersatz, wenn es ihn für die Version nicht gibt. */
export function usableLoader(wanted: ModLoader, stateOf: (loader: ModLoader) => LoaderState): ModLoader {
  if (stateOf(wanted) !== "missing") return wanted;
  return SUBSTITUTES.find((loader) => stateOf(loader) !== "missing") ?? "vanilla";
}

/** Landschaften, die am seltensten vorkommen, zuerst: Ein neues Modell soll anders aussehen als die vorhandenen. */
export function freshLandscapes(all: readonly Landscape[], used: readonly Landscape[]): Landscape[] {
  const uses = (landscape: Landscape) => used.filter((other) => other === landscape).length;
  return [...all].reverse().sort((a, b) => uses(a) - uses(b));
}

/**
 * Führt `install` der Reihe nach aus. Was scheitert, hält die übrigen nicht auf und steht in `failed`; ein Abbruch beendet alles und
 * wird weitergeworfen. `stopIfAsked` wirft, sobald jemand abbrechen will: Ein laufender Download hört das nicht, deshalb wird
 * vor jedem Eintrag und nach dem letzten gefragt.
 */
export async function installEach<T>(
  items: readonly T[], install: (item: T, done: number) => Promise<void>, isAbort: (error: unknown) => boolean, stopIfAsked = () => {},
) {
  const failed: T[] = [];
  let reason: unknown;
  for (const [done, item] of items.entries()) {
    stopIfAsked();
    try {
      await install(item, done);
    } catch (error) {
      if (isAbort(error)) throw error;
      failed.push(item);
      reason = error;
    }
  }
  stopIfAsked();
  return { failed, reason };
}

/** So viele der seltensten Landschaften teilen sich Modpacks, Dateien und Vorlagen. */
const VARIETY = 4;

/** Landschaft für etwas, das keine eigene mitbringt: zu derselben Kennung immer dieselbe, aus den seltensten (`fresh` ist danach sortiert). */
export const landscapeAmong = (fresh: readonly Landscape[], idHash: number): Landscape => fresh[idHash % VARIETY];

/** Ein Platz im Startpaket: Der erste Mod, den es für Version und Loader gibt, füllt ihn. */
export type Slot = readonly StarterMod[];

interface StarterMod {
  /** Projekt-ID bei Modrinth. */
  id: string;
  kind: "mod" | "shader";
  /** Nur für diese Loader anbieten, auf den anderen übernimmt der nächste im Platz. */
  loaders?: readonly ModLoader[];
}

export type StarterId = "none" | "speed" | "shader" | "build";

export interface Starter {
  id: StarterId;
  slots: readonly Slot[];
  /** Ohne diese Plätze hält das Paket nicht, was es verspricht. */
  core: readonly Slot[];
}

const FORGE_LIKE = ["forge", "neoforge"] as const;
const FABRIC_LIKE = ["fabric", "quilt"] as const;
const NOT_FORGE = ["fabric", "quilt", "neoforge"] as const;
const mod = (id: string, loaders?: readonly ModLoader[]): StarterMod => ({ id, kind: "mod", loaders });

/** Sodium, auf Forge Embeddium. */
const RENDERER: Slot = [mod("AANobbMI", NOT_FORGE), mod("sk9rgfiA", FORGE_LIKE)];
/** Iris, auf Forge Oculus, dazu Complementary Reimagined. */
const SHADER: readonly Slot[] = [[mod("YL57xq9U", NOT_FORGE), mod("GchcoXML", FORGE_LIKE)], [{ id: "HVnmMxH1", kind: "shader" }]];
/** WorldEdit, Litematica oder Forgematica, Zoomify oder Just Zoom. */
const BUILD: readonly Slot[] = [[mod("1u6JkXh5")], [mod("bEpr0Arc", FABRIC_LIKE), mod("dCKRaeBC", FORGE_LIKE)], [mod("w7ThoJFB", FABRIC_LIKE), mod("iAiqcykM", FORGE_LIKE)]];
const SPEED: readonly Slot[] = [
  RENDERER,
  // Lithium oder Radium, Entity Culling, FerriteCore, ImmediatelyFast, Fabric API
  [mod("gvQqBUqZ", NOT_FORGE), mod("2gvRmQXx", FORGE_LIKE)],
  [mod("NNAgCjsB")],
  [mod("uXXizFIs")],
  [mod("5ZwdcRci")],
  [mod("P7dR8mSH", FABRIC_LIKE)],
];

export const STARTERS: readonly Starter[] = [
  { id: "none", slots: [], core: [] },
  { id: "speed", slots: SPEED, core: [RENDERER] },
  { id: "shader", slots: [...SPEED, ...SHADER], core: [RENDERER, ...SHADER] },
  // Mouse Tweaks gehört dazu, trägt das Versprechen des Pakets aber nicht.
  { id: "build", slots: [...SPEED, ...BUILD, [mod("aC3cM3Vq")]], core: [RENDERER, ...BUILD] },
];

const offered = (slot: Slot, loader: ModLoader) => slot.filter(({ loaders }) => !loaders || loaders.includes(loader));

/** Alle Mods, nach deren Versionen für ein Paket mit diesem Loader zu fragen ist. */
export const candidatesOf = (starter: Starter, loader: ModLoader): StarterMod[] => starter.slots.flatMap((slot) => offered(slot, loader));

/** Was das Paket mit diesem Loader enthält. `exists`: Gibt es eine passende Version des Mods? */
export const contentsOf = (starter: Starter, loader: ModLoader, exists: (id: string) => boolean): StarterMod[] =>
  starter.slots.flatMap((slot) => offered(slot, loader).filter(({ id }) => exists(id)).slice(0, 1));

/** Hält das Paket mit diesem Loader, was es verspricht? */
export const starterFits = (starter: Starter, loader: ModLoader, exists: (id: string) => boolean): boolean =>
  starter.core.every((slot) => offered(slot, loader).some(({ id }) => exists(id)));

/** Das gewünschte Paket, sonst das für mehr Leistung, sonst keines. */
export function usableStarter(wanted: StarterId, fits: (id: StarterId) => boolean): StarterId {
  if (fits(wanted)) return wanted;
  return fits("speed") ? "speed" : "none";
}
