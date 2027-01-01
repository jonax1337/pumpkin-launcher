// Adressen und Query-Parameter der Seiten an einer Stelle: Absender (Menüs, Toasts, Tastenkürzel, Weiterleitungen)
// und Empfänger (Bibliothek, Entdecken, Instanz) können so nicht auseinanderlaufen.
import { ALL_SOURCES, type CatalogType, type Source, type SourceChoice } from "./content-types.ts";

// ---------- Neue Instanz ----------

/** Womit „Neue Instanz“ beginnt: leer, mit anderem Launcher oder mit einer .mrpack-Datei (leerer Pfad: noch keine gewählt). */
export type NewInstanceStart = { type: "blank" } | { type: "import" } | { type: "file"; path: string };

export function newInstanceUrl(start: NewInstanceStart = { type: "blank" }) {
  switch (start.type) {
    case "import":
      return "/instances/new?start=import";
    case "file":
      return `/instances/new?${new URLSearchParams({ start: "file", ...(start.path && { path: start.path }) })}`;
    case "blank":
      return "/instances/new";
  }
}

/** Der Start, den die Adresse nennt; unbekannt oder fehlend = leer. */
export function readNewInstanceStart(params: URLSearchParams): NewInstanceStart {
  const start = params.get("start");
  if (start === "file") return { type: "file", path: params.get("path") ?? "" };
  return { type: start === "import" ? "import" : "blank" };
}

// ---------- Entdecken ----------

/**
 * Was „Entdecken“ zeigt. `source` ist die Quelle der Liste; „alle“ ist der Standard und steht nicht in der Adresse.
 * Ein geöffnetes Projekt nennt seine eigene Quelle in `projectSource`; fehlt sie, ist es ein Modrinth-Projekt.
 * `query` füllt das Suchfeld der Liste vor (z. B. aus der Befehlspalette). `instance` ist die ID der Instanz, für die gesucht wird:
 * Dann zeigt die Liste nur Passendes, und Hinzufügen geht direkt in sie. `world` ist der Ordner der Welt darin, die ein Datenpaket bekommt.
 */
type DiscoverTarget = { tab?: CatalogType; source?: SourceChoice; project?: string; projectSource?: Source; query?: string; instance?: string; world?: string };

export function discoverParams({ tab, source, project, projectSource, query, instance, world }: DiscoverTarget = {}): Record<string, string> {
  const params: Record<string, string> = {};
  if (tab) params.tab = tab;
  if (source && source !== ALL_SOURCES) params.quelle = source;
  if (project) params.projekt = project;
  if (project && projectSource) params.anbieter = projectSource;
  if (query) params.suche = query;
  if (instance) params.ziel = instance;
  if (instance && world) params.welt = world;
  return params;
}

export function discoverUrl(target?: DiscoverTarget) {
  const search = new URLSearchParams(discoverParams(target)).toString();
  return search ? `/discover?${search}` : "/discover";
}

/** Rohwerte der Adresse; ob sie gültig sind, prüft die Seite gegen ihre Quellen und Kategorien. */
export const readDiscoverParams = (params: URLSearchParams) => ({
  tab: params.get("tab"),
  source: params.get("quelle"),
  project: params.get("projekt"),
  projectSource: params.get("anbieter"),
  query: params.get("suche"),
  instance: params.get("ziel"),
  world: params.get("welt"),
});

// ---------- Instanz ----------

export type InstanceTab = "content" | "worlds" | "screenshots" | "console" | "settings";
export const INSTANCE_TABS: InstanceTab[] = ["content", "worlds", "screenshots", "console", "settings"];

/** Schicht des Modells, nach der der Aufbau filtert; ohne Angabe zeigt er alles. */
export type InstanceLayer = "look" | "mods" | "loader" | "minecraft";
const INSTANCE_LAYERS: InstanceLayer[] = ["look", "mods", "loader", "minecraft"];

/** Query-Parameter einer Instanz; der Aufbau ist der Standard und steht nicht in der Adresse. */
export function instanceParams(tab?: InstanceTab, layer?: InstanceLayer | null): Record<string, string> {
  if (tab && tab !== "content") return { tab };
  return layer ? { layer } : {};
}

export function instanceUrl(id: string, tab?: InstanceTab, layer?: InstanceLayer | null) {
  const search = new URLSearchParams(instanceParams(tab, layer)).toString();
  return `/instances/${id}${search && "?" + search}`;
}

/** Der Reiter der Adresse; unbekannt oder fehlend = Aufbau. */
export const readInstanceTab = (params: URLSearchParams): InstanceTab =>
  INSTANCE_TABS.find((tab) => tab === params.get("tab")) ?? "content";

export const readInstanceLayer = (params: URLSearchParams): InstanceLayer | null =>
  INSTANCE_LAYERS.find((layer) => layer === params.get("layer")) ?? null;

/** Zustand eines Links auf eine Instanz: Von wo er kommt, dahin führt „Zurück“. Ohne Angabe ist es die Bibliothek. */
export type InstanceOrigin = { from: "home" };

// ---------- Einstellungen ----------

export type SettingsSection = "accounts" | "game" | "backups" | "storage" | "look" | "about";
const SETTINGS_SECTIONS: SettingsSection[] = ["accounts", "game", "backups", "storage", "look", "about"];

/** `option` ist der Schlüssel einer Einstellung; die Seite rollt zu ihrer Zeile und setzt den Fokus auf ihr Bedienelement. */
export function settingsUrl(section?: SettingsSection, option?: string) {
  if (!section) return "/settings";
  return `/settings?${new URLSearchParams({ section, ...(option && { option }) })}`;
}

export const readSettingsOption = (params: URLSearchParams) => params.get("option");

/** Der Abschnitt der Adresse; unbekannt oder fehlend = der erste. */
export const readSettingsSection = (params: URLSearchParams): SettingsSection =>
  SETTINGS_SECTIONS.find((section) => section === params.get("section")) ?? SETTINGS_SECTIONS[0];
