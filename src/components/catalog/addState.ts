import { useQueries } from "@tanstack/react-query";
import { useInstances } from "@/hooks/useInstances";
import { useManualDownloads } from "@/components/ManualDownloads";
import { catalogApi } from "@/lib/catalogApi";
import type { CatalogType, ProjectRef, Source } from "@/lib/content-types";
import { progressShare } from "@/lib/progress";
import type { Instance } from "@/lib/types";
import { useContentQueue } from "@/store/contentQueue";
import { useContentState } from "@/store/contentState";
import { useResolving } from "./addContent";
import { fitFilter } from "./fit";
import { lacksIris } from "./iris";
import { isFromPack, isIn, isLocked, useCatalog, type Target } from "./targets";

/** Was die Aktion eines Projekts gerade tun kann. */
export type AddState =
  | { kind: "busy"; percent: number }
  | { kind: "waiting" | "manual" | "make" | "choose" | "misfit" | "in" }
  | { kind: "made"; instance: Instance }
  | { kind: "add"; to: Target[]; locked: boolean; withIris: boolean };

/** Läuft oder wartet etwas für dieses Projekt? */
export function useProjectJob(projectId: string): { kind: "busy"; percent: number } | { kind: "waiting" } | null {
  const percent = useContentState(({ active, target, progress }) => (active && target === projectId ? Math.round((progressShare(progress) ?? 0) * 100) : null));
  const resolving = useResolving(({ ids }) => ids.includes(projectId));
  const waiting = useContentQueue(({ jobs }) => jobs.some((job) => job.target === projectId));
  if (percent !== null) return { kind: "busy", percent };
  if (waiting) return { kind: "waiting" };
  return resolving ? { kind: "busy", percent: 0 } : null;
}

/**
 * Ohne die Ziele, für die schon nach einer Version gesucht wurde und es keine gab: Bei mehreren Zielen weiß die Trefferliste
 * das vorher nicht. Liest nur, was diese Suche (resolveVersion in addContent) im Cache hinterlassen hat.
 */
function useNotRuledOut(projectId: string, source: Source, type: CatalogType, fits: Target[]): Target[] {
  const { versionsQuery } = catalogApi(source);
  const answers = useQueries({ queries: fits.map(({ instance }) => ({ ...versionsQuery(projectId, fitFilter(instance, type)), enabled: false })) });
  return fits.filter((_, i) => answers[i].data?.length !== 0);
}

/** `fits`: die Ziele, in die das Projekt passt (oder passen könnte). */
export function useAddState(project: ProjectRef, source: Source, fits: Target[]): AddState {
  const { type, targets } = useCatalog();
  const { data: instances = [] } = useInstances();
  const job = useProjectJob(project.id);
  const possible = useNotRuledOut(project.id, source, type, fits);
  const byHand = useManualDownloads(({ entries }) =>
    source === "curseforge" && entries.some(({ dropped, target }) => !dropped && target.items.some((item) => String(item.projectId) === project.id)));
  if (job) return job;
  if (type === "modpack") {
    const made = instances.find((instance) => isFromPack(instance, source, project.id));
    return made ? { kind: "made", instance: made } : { kind: "make" };
  }
  if (byHand) return { kind: "manual" };
  if (!targets.length) return { kind: "choose" };
  if (!possible.length) return { kind: "misfit" };
  const to = possible.filter((target) => !isIn(target, type, source, project));
  if (!to.length) return { kind: "in" };
  return { kind: "add", to, locked: to.some((target) => isLocked(target, type)), withIris: type === "shader" && to.some(({ instance }) => lacksIris(instance)) };
}
