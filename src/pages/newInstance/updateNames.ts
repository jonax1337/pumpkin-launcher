/** Update, zu dem eine Minecraft-Version gehört, unter der ersten Version des Updates. Eigennamen, deshalb nicht übersetzt; das Backend liefert sie nicht. */
const UPDATES: readonly (readonly [first: string, name: string])[] = [
  ["26.4", "Deep Freeze"],
  ["26.3", "Wilderness Bound"],
  ["26.2", "Chaos Cubed"],
  ["26.1", "Tiny Takeover"],
  ["1.21.11", "Mounts of Mayhem"],
  ["1.21.9", "The Copper Age"],
  ["1.21.6", "Chase the Skies"],
  ["1.21.5", "Spring to Life"],
  ["1.21.4", "The Garden Awakens"],
  ["1.21.2", "Bundles of Bravery"],
  ["1.21", "Tricky Trials"],
  ["1.20.5", "Armored Paws"],
  ["1.20.3", "Bats and Pots"],
  ["1.20", "Trails & Tales"],
  ["1.19", "The Wild Update"],
  ["1.18", "Caves & Cliffs: Part II"],
  ["1.17", "Caves & Cliffs: Part I"],
  ["1.16", "Nether Update"],
  ["1.15", "Buzzy Bees"],
  ["1.14", "Village & Pillage"],
  ["1.13", "Update Aquatic"],
  ["1.12", "World of Color Update"],
  ["1.11", "Exploration Update"],
  ["1.10", "Frostburn Update"],
  ["1.9", "Combat Update"],
  ["1.8", "Bountiful Update"],
  ["1.7", "The Update that Changed the World"],
  ["1.6", "Horse Update"],
  ["1.5", "Redstone Update"],
  ["1.4", "Pretty Scary Update"],
  ["1.0", "Adventure Update"],
];

/** „1.21.5“ → Linie „1.21“ und Stelle 5. */
function partsOf(version: string) {
  const [major, minor, patch = "0"] = version.split(".");
  return { line: `${major}.${minor}`, patch: Number(patch) };
}

/** Name des Updates einer Vollversion; leer, wo keiner bekannt ist (etwa bei Versionen, die neuer sind als diese Liste). */
export function updateName(version: string): string {
  const { line, patch } = partsOf(version);
  return UPDATES.find(([first]) => partsOf(first).line === line && partsOf(first).patch <= patch)?.[1] ?? "";
}
