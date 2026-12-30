import { useMemo } from "react";
import { useI18n } from "@/i18n";
import { sortRows, type ContentSort } from "@/lib/contentSort";
import type { ContentModel } from "./useInstanceContent";
import { orderByDependency } from "./orderByDependency";
import type { ContentEntry } from "./types";

/** Die Inhalte sortiert und nach Name oder Datei durchsucht; `needle` ist kleingeschrieben, leer = alles. */
export function useContentRows(model: ContentModel, sort: ContentSort, needle: string): ContentEntry[] {
  const { resolved: language } = useI18n();
  const { instance: { mods }, packs: { active }, titleOf, titles } = model;
  // Aufwendig und nur von den Inhalten abhängig, nicht von Auswahl oder Suche.
  const ordered = useMemo(
    () => orderByDependency(mods).map(({ mod, owners }): ContentEntry => ({ mod, owners: owners.map(titleOf) })),
    // `titleOf` liest nur die geladenen Projekte, `titles` gibt ihren Stand an.
    [mods, titles],
  );
  const places = useMemo(() => new Map(mods.map((mod, i) => [mod, i])), [mods]);
  const urgencyOf = (mod: ContentEntry["mod"]) => (model.warnsOf(mod).length ? 0 : model.updateFor.has(mod.id) ? 1 : 2);
  // Gewählte Ressourcenpakete stehen wie unter „Aussehen“: das wichtigste oben, der Rest dahinter.
  const rankOf = ({ mod }: ContentEntry) => (mod.kind !== "resourcepack" ? 0 : active.includes(mod) ? active.indexOf(mod) : active.length);
  const ranked = [...ordered].sort((a, b) => rankOf(a) - rankOf(b));
  const sorted = sortRows(ranked, sort, { titleOf, sizeOf: model.sizeOf, urgencyOf, isOn: model.isOn, placeOf: (mod) => places.get(mod) ?? 0, language });
  return needle ? sorted.filter(({ mod }) => `${titleOf(mod)}\n${mod.fileName}`.toLowerCase().includes(needle)) : sorted;
}
