import { SOURCE_KEYS, type Source } from "./content-types.ts";
import type { Instance, ModpackOrigin } from "./types.ts";

type PackProject = { source: Source; projectId: string };

/** Das Katalog-Projekt, aus dem die Instanz stammt; `null` bei Instanzen ohne Modpack oder aus einer Datei. */
export function packProject(modpack: ModpackOrigin | null): PackProject | null {
  if (modpack?.type === "modrinth") return { source: "modrinth", projectId: modpack.projectId };
  if (modpack?.type === "curseforge") return { source: "curseforge", projectId: String(modpack.projectId) };
  if (modpack?.type !== "provider") return null;
  const source = SOURCE_KEYS.find((key) => key === modpack.source);
  return source ? { source, projectId: modpack.projectId } : null;
}

/** Bild, das die Instanz aus einem anderen Launcher mitgebracht hat; das Katalog-Projekt ihres Packs kennt sie danach nicht mehr. */
export const importedImage = ({ importedFrom, icon }: Pick<Instance, "importedFrom" | "icon">) =>
  importedFrom && icon?.type === "image" ? icon.src : null;

/** Was der Katalog gerade über ein Projekt sagt. */
type ProjectAnswer = { data?: { icon_url: string | null }; isError: boolean };

/** Adresse des Bildes eines Packs: die frische, sonst die gemerkte. `null`: Es gibt keines, `undefined`: noch nicht bekannt. */
export function packImageUrl({ data, isError }: ProjectAnswer, remembered: string | null | undefined): string | null | undefined {
  if (data) return data.icon_url || null;
  return remembered === undefined && isError ? null : remembered;
}
