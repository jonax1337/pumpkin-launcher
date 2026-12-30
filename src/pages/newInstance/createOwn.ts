import type { QueryClient } from "@tanstack/react-query";
import { t } from "@/i18n";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { projectOf } from "@/lib/mods";
import type { Instance } from "@/lib/types";
import type { Landscape } from "@/stage/landscapes";
import { giveLandscape } from "@/hooks/giveLandscape";
import { runJob } from "./job";
import type { StarterContent } from "./useStarters";
import type { Created } from "./way";

/** Lädt die Mods nacheinander. Was scheitert, hält die übrigen nicht auf; ein neuer Versuch lädt nur, was noch fehlt. */
async function installAll(instanceId: string, contents: StarterContent[], nameOf: (projectId: string) => string, operationId: string, onProgress: (done: number) => void) {
  let instance = await api.getInstance(instanceId);
  const failed: string[] = [];
  let reason: unknown;
  for (const [done, { projectId, versionId }] of contents.entries()) {
    onProgress(done);
    if (instance.mods.some((mod) => projectOf(mod) === projectId)) continue;
    try {
      instance = await api.modrinthInstallMod(instanceId, versionId, operationId);
    } catch (err) {
      failed.push(nameOf(projectId));
      reason = err;
    }
  }
  if (failed.length) throw new Error(t("create.starter.incomplete", { names: failed.join(", "), reason: errorMessage(reason) }), { cause: reason });
  return instance;
}

/** Gibt der neuen Instanz ihre Landschaft und lädt das Startpaket hinein. */
export async function furnish(qc: QueryClient, bare: Instance, { landscape, contents, nameOf, target, onProgress }: {
  landscape: Landscape; contents: StarterContent[]; nameOf: (projectId: string) => string; target: string; onProgress: (done: number) => void;
}): Promise<Created> {
  const instance = await giveLandscape(qc, bare, landscape);
  if (!contents.length) return { instance, landscape };
  const furnished = await runJob({
    target,
    name: instance.name,
    label: t("create.starter.task", { name: instance.name }),
    doneLabel: t("create.starter.taskDone", { name: instance.name }),
    instanceId: instance.id,
    run: (operationId) => installAll(instance.id, contents, nameOf, operationId, onProgress),
  });
  return furnished ? { instance: furnished, landscape } : { instance, landscape, incomplete: true };
}
