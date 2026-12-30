// Import mit Endung: Dieses Modul lädt auch das plain-node-Prüf-Skript.
import { ALL_SOURCES, SOURCE_KEYS, type CatalogType, type Source, type SourceChoice } from "../../lib/content-types.ts";
import { discoverParams, readDiscoverParams } from "../../lib/routes.ts";

export const CATALOG_TYPES = ["modpack", "mod", "shader", "resourcepack", "datapack"] as const satisfies readonly CatalogType[];

/** Wert von `ziel`, wenn man ausdrücklich ohne Instanz stöbert. */
const NO_AIM = "ohne";

/** Alles, was „Entdecken“ zeigt und wohin man zurückkommen will. */
export interface CatalogAddress {
  /** `null`: der zuletzt benutzte Bereich. */
  type: CatalogType | null;
  source: SourceChoice;
  project: string | null;
  projectSource: Source;
  query: string;
  /** Instanzen, für die gesucht wird; leer = ausdrücklich ohne, `null` = die aktuelle. */
  aims: string[] | null;
  /** Ordner der Welt, die ein Datenpaket bekommt; gilt nur bei genau einer Instanz. */
  world: string | null;
  category: string | null;
  version: string | null;
  loader: string | null;
  /** Auch zeigen, was nicht passt. */
  misfits: boolean;
}

function readAims(value: string | null): string[] | null {
  if (!value) return null;
  return value === NO_AIM ? [] : value.split(",").filter(Boolean);
}

export function readAddress(params: URLSearchParams): CatalogAddress {
  const { tab, source, project, projectSource, query, instance, world } = readDiscoverParams(params);
  return {
    type: CATALOG_TYPES.find((type) => type === tab) ?? null,
    source: SOURCE_KEYS.find((key) => key === source) ?? ALL_SOURCES,
    project,
    projectSource: SOURCE_KEYS.find((key) => key === projectSource) ?? "modrinth",
    query: query ?? "",
    aims: readAims(instance),
    world,
    category: params.get("kategorie"),
    version: params.get("version"),
    loader: params.get("loader"),
    misfits: params.has("alle"),
  };
}

export function addressParams({ type, source, project, projectSource, query, aims, world, category, version, loader, misfits }: CatalogAddress): Record<string, string> {
  return {
    ...discoverParams({
      tab: type ?? undefined, source, project: project ?? undefined, projectSource, query,
      instance: aims ? aims.join(",") || NO_AIM : undefined, world: world ?? undefined,
    }),
    ...(category && { kategorie: category }),
    ...(version && { version }),
    ...(loader && { loader }),
    ...(misfits && { alle: "1" }),
  };
}
