import { useProjects } from "@/hooks/useContent";
import { projectOf } from "@/lib/mods";
import type { Mod } from "@/lib/types";

/** Titel, Bild und Kurzbeschreibung der Inhalte von Modrinth; bis sie geladen sind und bei allen anderen gilt der Name aus der Liste. */
export function useContentNames(mods: Mod[]) {
  const projects = useProjects(mods.flatMap((m) => projectOf(m) ?? []));
  const of = (mod: Mod) => projects.data?.get(projectOf(mod) ?? "");
  return {
    titleOf: (mod: Mod) => of(mod)?.title ?? mod.name,
    iconOf: (mod: Mod) => of(mod)?.icon_url,
    descriptionOf: (mod: Mod) => of(mod)?.description,
    /** Ändert sich mit den geladenen Titeln. */
    loaded: projects.data,
  };
}
