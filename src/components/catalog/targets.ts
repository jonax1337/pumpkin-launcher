import { createContext, use } from "react";
import { useQueries, type UseQueryResult } from "@tanstack/react-query";
import { useShallow } from "zustand/react/shallow";
import { derivePhase, isGameLive } from "@/components/play/phase";
import { instanceStatusQuery, useInstances } from "@/hooks/useInstances";
import { worldKeys } from "@/hooks/queryKeys";
import { worldsQuery } from "@/hooks/useWorlds";
import { api } from "@/lib/api";
import { projectKey, type CatalogHit, type CatalogType, type Source } from "@/lib/content-types";
import { ownerKey } from "@/lib/mods";
import type { Datapack, Instance, InstanceStatus, Mod, World } from "@/lib/types";
import { useCurrentInstance } from "@/store/current";
import { useGame } from "@/store/game";
import type { CatalogAddress } from "./address";
import { isPackFile } from "./catalogModel";
import { kindsFor } from "./fit";
import { lacksIris } from "./iris";

type LiveGame = "running" | "installing";

/** Läuft (oder startet) das Spiel der Instanz, oder installiert es noch? */
export const useLiveGame = () => {
  const { launching, installs } = useGame(useShallow(({ launching, installs }) => ({ launching, installs })));
  return (id: string, status: UseQueryResult<InstanceStatus>): LiveGame | null => {
    const phase = derivePhase({ preparing: !!installs[id], launching: !!launching[id], crashed: false, status });
    return phase === "preparing" ? "installing" : isGameLive(phase) ? "running" : null;
  };
};

/** Eine Instanz, für die gesucht wird. */
export interface Target {
  instance: Instance;
  /** Was Minecraft darin gerade tut; `null`, wenn es ruht. */
  live: LiveGame | null;
  /** Datenpakete: die Welt, die sie bekommt; `null`, wenn es keine gibt, `undefined`, solange das offen ist. */
  world?: World | null;
  /** Was in `world` schon liegt. */
  datapacks: Datapack[];
}

/** Mit der Zeit der letzten Sitzung: Die Welt, in der man zuletzt war, ist die naheliegende. */
export const latestWorld = (worlds: World[]): World | null =>
  worlds.reduce<World | null>((latest, world) => (latest && (latest.lastPlayed ?? 0) >= (world.lastPlayed ?? 0) ? latest : world), null);

/** Die Instanzen der Adresse; ohne Angabe, oder wenn es keine davon mehr gibt, die aktuelle. Modpacks legen immer eine neue an. */
function useAimedInstances(type: CatalogType, aims: string[] | null): Instance[] {
  const { data: instances = [] } = useInstances();
  const current = useCurrentInstance();
  if (type === "modpack") return [];
  const chosen = instances.filter((instance) => aims?.includes(instance.id));
  if (chosen.length || aims?.length === 0) return chosen;
  return current ? [current] : [];
}

export function useTargets(type: CatalogType, { aims, world: wanted }: Pick<CatalogAddress, "aims" | "world">): Target[] {
  const instances = useAimedInstances(type, aims);
  const inWorlds = type === "datapack";
  const liveGame = useLiveGame();
  const statuses = useQueries({ queries: instances.map(({ id }) => instanceStatusQuery(id)) });
  const worlds = useQueries({ queries: instances.map(({ id }) => ({ ...worldsQuery(id), enabled: inWorlds })) });
  const chosen = worlds.map(({ data }) => data && ((instances.length === 1 && data.find((world) => world.id === wanted)) || latestWorld(data)));
  const packs = useQueries({
    queries: instances.map(({ id }, i) => {
      const worldId = chosen[i]?.id ?? "";
      return { queryKey: worldKeys.datapacks(id, worldId), queryFn: () => api.datapackList(id, worldId), enabled: inWorlds && !!worldId };
    }),
  });
  return instances.map((instance, i) => ({
    instance, live: liveGame(instance.id, statuses[i]), world: chosen[i], datapacks: packs[i].data ?? [],
  }));
}

/** Kann die Instanz Inhalte dieser Art überhaupt laden? */
export const accepts = (instance: Instance, type: CatalogType) => type === "datapack" || kindsFor(instance).some((kind) => kind === type);

/** Mods lädt nur ein fertig installiertes und beendetes Spiel, auch die Iris, die ein Shader mitbringt; Datenpakete liegen in der offenen Welt. */
export const isLocked = ({ instance, live }: Target, type: CatalogType) =>
  !!live && (type === "mod" || type === "datapack" || (type === "shader" && lacksIris(instance)));

export const installedMod = (instance: Instance, source: Source, projectId: string): Mod | undefined =>
  instance.mods.find((mod) => ownerKey(mod) === projectKey(source, projectId));

export const isIn = ({ instance, datapacks }: Target, type: CatalogType, source: Source, project: { id: string; title: string }) =>
  type === "datapack" ? datapacks.some((pack) => isPackFile(pack.id, project.title)) : !!installedMod(instance, source, project.id);

/** Ist die Instanz aus diesem Modpack entstanden? */
export function isFromPack({ modpack }: Instance, source: Source, projectId: string) {
  if (!modpack || modpack.type === "file" || String(modpack.projectId) !== projectId) return false;
  return (modpack.type === "provider" ? modpack.source : modpack.type) === source;
}

/** Was alle Teile von „Entdecken“ brauchen: die Art, das Ziel und die Wege, beides zu ändern. */
export interface CatalogScope {
  type: CatalogType;
  targets: Target[];
  change: (patch: Partial<CatalogAddress>) => void;
  openType: (type: CatalogType) => void;
  openProject: (hit: Pick<CatalogHit, "project_id" | "source"> & Partial<CatalogHit>, type?: CatalogType) => void;
  /** Öffnet das Menü mit den Instanzen in der Spalte. */
  chooseTarget: () => void;
}

export const CatalogContext = createContext<CatalogScope | null>(null);

export function useCatalog(): CatalogScope {
  const scope = use(CatalogContext);
  if (!scope) throw new Error("Bauteile des Katalogs gehören in die Seite Entdecken");
  return scope;
}
