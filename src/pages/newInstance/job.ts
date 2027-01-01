import { toast } from "sonner";
import { t } from "@/i18n";
import { dequeueContent, enqueueContent, mustWait } from "@/hooks/contentQueue";
import { cancelContent, startContentInstall, withTarget } from "@/hooks/useContent";
import { progressLabel, progressShare } from "@/lib/progress";
import type { Instance } from "@/lib/types";
import { useContentQueue } from "@/store/contentQueue";
import { useContentState } from "@/store/contentState";

interface QueuedWork<R> {
  /** Kennung, an der `useJob` den Vorgang wiederfindet. */
  target: string;
  /** Was angelegt wird, für die Meldung beim Vormerken. */
  name: string;
  label: string;
  /** Meldet Fehler selbst und wirft nicht. */
  work: () => Promise<R>;
  /** Die Instanz, an der er arbeiten wird; die Bibliothek zeigt an ihr „Vorgemerkt“. */
  instanceId?: string;
}

/** Führt etwas aus, sobald kein anderer Vorgang läuft; `null`, wenn man es vorher aus der Warteschlange nimmt. */
export function inQueue<R>({ target, name, label, work, instanceId }: QueuedWork<R>): Promise<R | null> {
  if (mustWait()) toast(t("components.pack.queuedToast", { name }));
  return new Promise((resolve) => {
    let started = false;
    const stop = useContentQueue.subscribe(({ jobs }) => {
      if (jobs.some((job) => job.target === target)) return;
      stop();
      // Auch beim Start verlässt der Auftrag die Warteschlange; er beginnt dann im selben Zug.
      queueMicrotask(() => started || resolve(null));
    });
    async function start() {
      started = true;
      resolve(await work());
    }
    enqueueContent({ target, label, start, instanceIds: instanceId ? [instanceId] : undefined });
  });
}

interface InstanceJob {
  target: string;
  name: string;
  label: string;
  doneLabel: string;
  cancellable?: boolean;
  /** Die Instanz, an der er arbeitet; fehlt sie, legt er eine an. */
  instanceId?: string;
  run: (operationId: string) => Promise<Instance>;
}

/** Ein Vorgang, der eine Instanz liefert; `null`, wenn er scheitert oder abgebrochen wird (gemeldet ist das dann schon). */
export function runJob({ target, name, label, doneLabel, cancellable, instanceId, run }: InstanceJob): Promise<Instance | null> {
  const install = withTarget(target, run, label, { cancellable, doneLabel, instanceIds: instanceId ? [instanceId] : undefined });
  async function work() {
    let made: Instance | null = null;
    await startContentInstall(install, (instance) => (made = instance));
    return made;
  }
  return inQueue({ target, name, label, work, instanceId });
}

/** Stand eines Vorgangs, wie die Ecke mit dem Namen ihn zeigt. */
export interface JobState {
  /** Der Schritt in Worten. */
  label: string;
  percent: number | null;
  /** Fehlt, wo sich der Vorgang nicht (mehr) aufhalten lässt. */
  cancel?: () => void;
  /** Abgebrochen ist er schon, nur noch nicht zu Ende. */
  cancelling?: boolean;
}

const percentOf = (share: number | null) => (share === null ? null : Math.round(share * 100));

/** Der laufende oder vorgemerkte Vorgang zu einer Kennung; `null`, wenn es keinen gibt. */
export function useJob(target: string): JobState | null {
  const { active, target: running, cancellable, cancelling, progress } = useContentState();
  const waiting = useContentQueue((state) => state.jobs.find((job) => job.target === target));
  if (active && running === target) {
    const label = cancelling ? t("components.job.cancelling") : progressLabel(progress);
    return { label, percent: percentOf(progressShare(progress)), cancel: cancellable ? cancelContent : undefined, cancelling };
  }
  return waiting ? { label: t("components.pack.queuedChip"), percent: null, cancel: () => dequeueContent(waiting.id) } : null;
}
