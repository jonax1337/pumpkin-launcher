import { currentLanguage, t, type TKey } from "@/i18n";
import type { IconName } from "@/ui";
import { TYPE_LABEL_KEYS } from "@/lib/catalog";
import { type CatalogType, type ContentProject, type ContentVersion, type SearchIndex, type Source } from "@/lib/content-types";
import { LOADER_LABELS, type ModLoader } from "@/lib/types";

// Reine Funktionen auf Modul-`t`: Der Text entsteht bei jedem Aufruf neu, die aufrufende Komponente rendert bei
// Sprachwechsel über `useI18n()` ohnehin neu.

const SEARCH_LABEL_KEYS: Record<CatalogType, TKey> = {
  mod: "discover.search.mod",
  shader: "discover.search.shader",
  resourcepack: "discover.search.resourcepack",
  modpack: "discover.search.modpack",
  datapack: "discover.search.datapack",
};

const SORT_KEYS: Record<SearchIndex, TKey> = {
  relevance: "pages.discover.sortRelevance",
  downloads: "pages.discover.sortDownloads",
  follows: "pages.discover.sortFollows",
  newest: "pages.discover.sortNewest",
  updated: "discover.filter.updated",
};

/** Beta und Alpha heißen wie beim Anbieter; ein Release ist der Normalfall und trägt keinen Namen. */
const VERSION_TYPE_NAME_KEYS: Record<ContentVersion["version_type"], TKey> = {
  release: "components.version.type.release",
  beta: "components.version.type.beta",
  alpha: "components.version.type.alpha",
};

/** Modrinth-Kategorien in Alltagssprache. */
const CATEGORY_KEYS: Record<string, TKey> = {
  adventure: "detail.worlds.gameMode.adventure", optimization: "components.category.optimization", technology: "components.category.technology",
  magic: "components.category.magic", decoration: "components.category.decoration", utility: "components.category.utility",
  "game-mechanics": "components.category.gameMechanics", library: "components.category.library", worldgen: "components.category.worldgen",
  mobs: "components.category.mobs", storage: "components.category.storage", equipment: "components.category.equipment",
  food: "components.category.food", transportation: "components.category.transportation", social: "components.category.social",
  economy: "components.category.economy", management: "components.category.management", minigame: "components.category.minigame",
  "kitchen-sink": "components.category.kitchenSink", lightweight: "components.category.lightweight", multiplayer: "components.category.multiplayer",
  quests: "components.category.quests", challenging: "components.category.challenging", combat: "components.category.combat",
  realistic: "components.category.realistic", "semi-realistic": "components.category.semiRealistic", cartoon: "components.category.cartoon",
  fantasy: "components.category.fantasy", "vanilla-like": "components.category.vanillaLike", simplistic: "components.category.simplistic",
  themed: "components.category.themed", tweaks: "components.category.tweaks", audio: "components.category.audio",
  blocks: "components.category.blocks", entities: "components.category.entities", gui: "components.category.gui",
  items: "components.category.items", models: "components.category.models", fonts: "components.category.fonts",
  atmosphere: "components.category.atmosphere", bloom: "components.category.bloom", shadows: "components.category.shadows",
  reflections: "components.category.reflections", foliage: "components.category.foliage", "colored-lighting": "components.category.coloredLighting",
  "path-tracing": "components.category.pathTracing", pbr: "components.category.pbr", "high-performance": "components.category.highPerformance",
  "low-performance": "components.category.lowPerformance", potato: "components.category.potato", screenshot: "components.category.screenshot",
  cursed: "components.category.cursed", low: "components.category.lowPerformance", environment: "discover.category.environment",
  locale: "discover.category.locale", "core-shaders": "discover.category.coreShaders", modded: "discover.category.modded",
};

const MOD_CATEGORIES = [
  "adventure", "cursed", "decoration", "economy", "equipment", "food", "game-mechanics", "library", "magic", "management", "minigame", "mobs",
  "optimization", "social", "storage", "technology", "transportation", "utility", "worldgen",
];

/** Kategorien von Modrinth je Art (Stand der Schnittstelle: api.modrinth.com/v2/tag/category), ohne Auflösungen und Loader. */
const CATEGORIES: Record<CatalogType, string[]> = {
  modpack: ["adventure", "challenging", "combat", "kitchen-sink", "lightweight", "magic", "multiplayer", "optimization", "quests", "technology"],
  mod: MOD_CATEGORIES,
  datapack: MOD_CATEGORIES,
  shader: [
    "atmosphere", "bloom", "cartoon", "colored-lighting", "cursed", "fantasy", "foliage", "low", "path-tracing", "pbr", "potato", "realistic",
    "reflections", "semi-realistic", "shadows", "vanilla-like",
  ],
  resourcepack: [
    "audio", "blocks", "combat", "core-shaders", "cursed", "decoration", "entities", "environment", "equipment", "fonts", "gui", "items", "locale",
    "modded", "models", "realistic", "simplistic", "themed", "tweaks", "utility", "vanilla-like",
  ],
};

// Loader-Namen sind für die Anzeige keine Kategorie.
const LOADER_CATEGORIES = new Set([
  "fabric", "forge", "quilt", "neoforge", "iris", "optifine", "canvas", "vanilla", "minecraft", "datapack", "liteloader", "modloader", "rift",
  "bukkit", "paper", "spigot", "purpur", "folia", "velocity", "waterfall", "bungeecord", "sponge",
]);

export const typeLabel = (type: CatalogType) => t(TYPE_LABEL_KEYS[type]);

export const TYPE_ICONS: Record<CatalogType, IconName> = { modpack: "package", mod: "puzzle", shader: "sun", resourcepack: "brush", datapack: "file" };

export const searchLabel = (type: CatalogType) => t(SEARCH_LABEL_KEYS[type]);

export const sortLabel = (index: SearchIndex) => t(SORT_KEYS[index]);

/** „Fabric, Forge und NeoForge“ in der Sprache der Oberfläche. */
export const listed = (names: string[]) => new Intl.ListFormat(currentLanguage(), { type: "conjunction" }).format(names);

/** Projektseite beim Anbieter; Modrinth nennt sie nicht selbst. */
export const projectPage = (source: Source, id: string, webUrl?: string | null) =>
  webUrl ?? (source === "modrinth" ? `https://modrinth.com/project/${id}` : null);

export const versionTypeName = ({ version_type: type }: ContentVersion) => t(VERSION_TYPE_NAME_KEYS[type]);

/** Eine Kategorie des Anbieters: `slug` filtert dort, `name` steht in der Oberfläche. */
export interface Category {
  slug: string;
  name: string;
}

export const categoryName = (category: string) =>
  CATEGORY_KEYS[category] ? t(CATEGORY_KEYS[category]) : category.charAt(0).toUpperCase() + category.slice(1).replace(/-/g, " ");

/** Die ersten `max` Kategorien eines Treffers ohne Loader-Namen und Auflösungen („16x“). */
export const categoryList = (categories: string[], max: number): Category[] =>
  categories.filter((c) => !LOADER_CATEGORIES.has(c) && !/^\d+x/.test(c)).slice(0, max).map((slug) => ({ slug, name: categoryName(slug) }));

/** Alle Kategorien einer Art nach Namen sortiert, für den Filter. */
export const categoriesFor = (type: CatalogType): Category[] =>
  CATEGORIES[type].map((slug) => ({ slug, name: categoryName(slug) })).sort((a, b) => a.name.localeCompare(b.name, currentLanguage()));

/** Was Shader lädt, ist kein Mod-Loader und hat darum keinen Eintrag in `LOADER_LABELS`. */
const SHADER_LOADER_LABELS: Record<string, string> = { iris: "Iris", optifine: "OptiFine", canvas: "Canvas" };

/** Loader-Namen; „minecraft“ ist Modrinths Marke für Ressourcen ohne Loader, „datapack“ der von Datenpaketen. */
const loaderName = (loader: string) => (loader === "datapack" ? t("components.catalog.kind.datapack") : (LOADER_LABELS[loader as ModLoader] ?? SHADER_LOADER_LABELS[loader] ?? loader));

export const loaderText = (loaders: string[]) => listed(loaders.map(loaderName));

/** Die Loader einer Version; leer, wenn sie für Ressourcen ohne Loader gilt. */
export const versionLoaders = (version: ContentVersion) => loaderText(version.loaders.filter((l) => l !== "minecraft"));

export const versionLoadersOrVanilla = (version: ContentVersion) => versionLoaders(version) || LOADER_LABELS.vanilla;

/** Wo das Projekt installiert sein muss: Client = dein Spiel, Server = der Server, auf dem du spielst. */
export const sideText = ({ client_side: client, server_side: server }: ContentProject) => {
  if (client === "unsupported") return t("components.side.serverOnly");
  if (server === "unsupported") return t("components.side.clientOnly");
  if (client === "required" && server === "required") return t("components.side.both");
  if (client === "required") return t("components.side.clientServerOptional");
  if (server === "required") return t("components.side.serverClientOptional");
  return t("components.side.either");
};
