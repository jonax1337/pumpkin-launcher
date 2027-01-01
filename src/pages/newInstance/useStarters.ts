import { useQueries } from "@tanstack/react-query";
import { catalogApi } from "@/lib/catalogApi";
import type { ContentVersion } from "@/lib/content-types";
import { pickVersion } from "@/lib/mods";
import type { ModLoader } from "@/lib/types";
import { candidatesOf, contentsOf, starterFits, STARTERS, usableStarter, type StarterId } from "./ownPlan";

/** Ein Inhalt des Startpakets mit der Version, die zu Minecraft und Loader passt. */
export interface StarterContent {
  projectId: string;
  versionId: string;
  kind: "mod" | "shader";
}

interface Starters {
  state: "loading" | "ready" | "unreachable";
  chosen: StarterId;
  contents: StarterContent[];
  /** Hält das Paket für Version und Loader, was es verspricht? Vor `ready` nur eine Vermutung. */
  fits: (id: StarterId) => boolean;
  retry: () => void;
}

const versionsQuery = catalogApi("modrinth").versionsQuery;

/**
 * Die Startpakete für Version und Loader, wie Modrinth sie gerade hergibt. `all` prüft auch die nicht gewählten; sonst fragt es nur
 * nach dem gewünschten, damit ein Wechsel der Version nicht jedes Mal alle Mods abfragt.
 */
export function useStarters({ version, loader, wanted, all }: { version: string; loader: ModLoader; wanted: StarterId; all: boolean }): Starters {
  const asked = version && loader !== "vanilla" ? STARTERS.filter(({ id }) => all || id === wanted) : [];
  const candidates = [...new Map(asked.flatMap((starter) => candidatesOf(starter, loader)).map((mod) => [mod.id, mod])).values()];
  const results = useQueries({
    queries: candidates.map(({ id, kind }) => versionsQuery(id, { mc: version, loader: kind === "shader" ? null : loader })),
  });

  const found = new Map<string, ContentVersion>();
  results.forEach(({ data }, i) => {
    const picked = pickVersion(data ?? []);
    if (picked) found.set(candidates[i].id, picked);
  });
  const missing = results.filter((result) => !result.data);
  const unreachable = missing.some((result) => result.error);
  // Ohne Version ist noch nicht gefragt: „Keine Startpakete“ wäre eine falsche Auskunft.
  const unasked = !version && loader !== "vanilla";
  const state = unreachable ? "unreachable" : missing.length || unasked ? "loading" : "ready";
  const starterOf = (id: StarterId) => STARTERS.find((starter) => starter.id === id)!;
  const fits = (id: StarterId) => id === "none" || (loader !== "vanilla" && starterFits(starterOf(id), loader, (mod) => found.has(mod)));
  const chosen = loader === "vanilla" || unreachable ? "none" : state === "loading" ? wanted : usableStarter(wanted, fits);
  const contents = state === "ready" ? contentsOf(starterOf(chosen), loader, (mod) => found.has(mod)) : [];
  return {
    state, chosen, fits,
    contents: contents.map(({ id, kind }) => ({ projectId: id, versionId: found.get(id)!.id, kind })),
    retry: () => missing.forEach((result) => void result.refetch()),
  };
}
