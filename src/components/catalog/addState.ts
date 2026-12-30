import { useInstances } from "@/hooks/useInstances";
import { useManualDownloads } from "@/components/ManualDownloads";
import type { ProjectRef, Source } from "@/lib/content-types";
import { progressShare } from "@/lib/progress";
import type { Instance } from "@/lib/types";
import { useContentQueue } from "@/store/contentQueue";
import { useContentState } from "@/store/contentState";
import { useResolving } from "./addContent";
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
  if (resolving) return { kind: "busy", percent: 0 };
  return waiting ? { kind: "waiting" } : null;
}

/** `fits`: die Ziele, in die das Projekt passt (oder passen könnte). */
export function useAddState(project: ProjectRef, source: Source, fits: Target[]): AddState {
  const { type, targets } = useCatalog();
  const { data: instances = [] } = useInstances();
  const job = useProjectJob(project.id);
  const byHand = useManualDownloads(({ entries }) =>
    source === "curseforge" && entries.some(({ dropped, target }) => !dropped && target.items.some((item) => String(item.projectId) === project.id)));
  if (job) return job;
  if (type === "modpack") {
    const made = instances.find((instance) => isFromPack(instance, source, project.id));
    return made ? { kind: "made", instance: made } : { kind: "make" };
  }
  if (byHand) return { kind: "manual" };
  if (!targets.length) return { kind: "choose" };
  if (!fits.length) return { kind: "misfit" };
  const to = fits.filter((target) => !isIn(target, type, source, project));
  if (!to.length) return { kind: "in" };
  return { kind: "add", to, locked: to.some((target) => isLocked(target, type)), withIris: type === "shader" && to.some(({ instance }) => lacksIris(instance)) };
}
