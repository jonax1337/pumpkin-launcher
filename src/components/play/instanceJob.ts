import { dequeueContent } from "@/hooks/contentQueue";
import { cancelContent } from "@/hooks/useContent";
import { useI18n } from "@/i18n";
import { progressLabel } from "@/lib/progress";
import { useContentQueue } from "@/store/contentQueue";
import { useContentState } from "@/store/contentState";
import { useFurnishing } from "@/store/furnishing";

export interface InstanceJob {
  /** Der Schritt in Worten, mit Zahlen. */
  step: string;
  /** Der ganze Vorgang mit seinem Namen. */
  label: string;
  /** Fehlt, wo er sich nicht (mehr) aufhalten lässt. */
  cancel?: () => void;
  /** Er lädt das Startpaket, die Instanz ist noch im Entstehen: So viel Prozent davon sind da. Sonst `null`. */
  furnished: number | null;
}

/** Stand des Vorgangs, der an der Instanz arbeitet oder auf sie wartet; `null`, wenn keiner. */
export function useInstanceJobState(instanceId: string): InstanceJob | null {
  const { t } = useI18n();
  const job = useContentState((s) => (s.instanceIds.includes(instanceId) ? s : null));
  const waiting = useContentQueue((s) => s.jobs.find((queued) => queued.instanceIds?.includes(instanceId)));
  const { instanceIds, operationId, done, total } = useFurnishing();
  const counting = !!job && operationId === job.active;
  const furnished = instanceIds.includes(instanceId) ? (counting ? (done / total) * 100 : 0) : null;
  if (!job) return waiting ? { step: t("components.pack.queuedChip"), label: waiting.label, cancel: () => dequeueContent(waiting.id), furnished } : null;
  const step = job.cancelling ? t("components.job.cancelling") : counting ? t("components.job.furnishing", { done: done + 1, total }) : progressLabel(job.progress);
  return { step, label: job.label ?? step, cancel: job.cancellable ? cancelContent : undefined, furnished };
}
