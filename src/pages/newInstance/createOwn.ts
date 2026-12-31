import { instanceKeys } from "@/hooks/queryKeys";
import { showChanged, stopIfCancelled } from "@/hooks/useContent";
import { t } from "@/i18n";
import { api } from "@/lib/api";
import { errorMessage, isCancelled } from "@/lib/errors";
import { projectOf } from "@/lib/mods";
import { queryClient } from "@/lib/queryClient";
import { toastError } from "@/lib/toast";
import type { Instance } from "@/lib/types";
import { useFurnishing } from "@/store/furnishing";
import type { Landscape } from "@/stage/landscapes";
import { runJob } from "./job";
import { installEach } from "./ownPlan";
import type { StarterContent } from "./useStarters";
import type { Created } from "./way";

/** Lädt die Mods nacheinander; ein neuer Versuch lädt nur, was noch fehlt. */
async function installAll(instanceId: string, contents: StarterContent[], nameOf: (projectId: string) => string, operationId: string) {
  let instance = await api.getInstance(instanceId);
  const { failed, reason } = await installEach(contents, async ({ projectId, versionId }, done) => {
    useFurnishing.setState({ operationId, done, total: contents.length });
    if (instance.mods.some((mod) => projectOf(mod) === projectId)) return;
    instance = await api.modrinthInstallMod(instanceId, versionId, operationId);
    // Wer sie schon geöffnet hat, sieht Mod für Mod dazukommen.
    showChanged(queryClient, instance);
  }, isCancelled, stopIfCancelled);
  const names = failed.map(({ projectId }) => nameOf(projectId)).join(", ");
  if (failed.length) throw new Error(t("create.starter.incomplete", { names, reason: errorMessage(reason) }), { cause: reason });
  return instance;
}

/** Entfernt die halb eingerichtete Instanz wieder, wie ein abgebrochenes Modpack keine zurücklässt. */
async function discard(instanceId: string) {
  await api.deleteInstance(instanceId).catch(toastError);
  queryClient.removeQueries({ queryKey: instanceKeys.detail(instanceId) });
  await queryClient.invalidateQueries({ queryKey: instanceKeys.all });
}

/**
 * Lädt das Startpaket in die neue Instanz. Scheitert ein Mod, bleibt sie unvollständig stehen; wer abbricht (auch aus der
 * Warteschlange), behält nichts und bekommt `null`.
 */
export async function furnish(instance: Instance, { landscape, contents, nameOf, target }: {
  landscape: Landscape; contents: StarterContent[]; nameOf: (projectId: string) => string; target: string;
}): Promise<Created | null> {
  if (!contents.length) return { instance, landscape };
  let failed = false;
  useFurnishing.setState(({ instanceIds }) => ({ instanceIds: [...instanceIds, instance.id] }));
  const furnished = await runJob({
    target,
    name: instance.name,
    label: t("create.starter.task", { name: instance.name }),
    doneLabel: t("create.starter.taskDone", { name: instance.name }),
    instanceId: instance.id,
    cancellable: true,
    run: (operationId) =>
      installAll(instance.id, contents, nameOf, operationId).catch((error: unknown) => {
        failed = !isCancelled(error);
        throw error;
      }),
  }).finally(() => useFurnishing.setState(({ instanceIds }) => ({ instanceIds: instanceIds.filter((id) => id !== instance.id) })));
  if (furnished) return { instance: furnished, landscape };
  if (failed) return { instance, landscape, incomplete: true };
  await discard(instance.id);
  return null;
}
