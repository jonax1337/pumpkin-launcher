import { useUpdateInstance } from "@/hooks/useInstances";
import { useInstall } from "@/hooks/usePlay";
import { useI18n } from "@/i18n";
import { formatMemory } from "@/lib/format";
import type { Instance } from "@/lib/types";
import type { Layer } from "@/stage/landscapes";
import { CRASH_LAYERS } from "./crashFix";
import { useCrashSummary } from "./useCrashSummary";

/** Kurzfassung des letzten Absturzes für Start, Spielen-Knopf und Modell. */
type CrashFix = {
  /** Was passiert ist, in wenigen Worten („Zu wenig Arbeitsspeicher“). */
  title: string;
  /** Schicht, in der die Ursache liegt; sie steht herausgezogen. */
  layer: Layer | null;
  /** Spielen behebt die Ursache zuerst: Beschriftung („Mit 6 GB starten“) und Handgriff dazu. Fehlen beide, startet Spielen unverändert. */
  startLabel?: string;
  apply?: () => Promise<unknown>;
};

/** null, solange die Instanz nicht abgestürzt ist. */
export function useCrashFix(instance: Instance): CrashFix | null {
  const { t } = useI18n();
  const summary = useCrashSummary(instance);
  const update = useUpdateInstance();
  const install = useInstall();
  if (!summary) return null;
  const { main, start } = summary;
  if (!main) return { title: t("components.game.crashed"), layer: null };
  const fix: CrashFix = { title: summary.title, layer: CRASH_LAYERS[main.id] };
  switch (start?.type) {
    case "raiseMemory":
      return { ...fix, startLabel: t("crashAssistant.start.memory", { memory: formatMemory(start.suggestedMb) }), apply: () => update.mutateAsync({ ...instance, memoryMb: start.suggestedMb }) };
    case "useManagedJava":
      return { ...fix, startLabel: t("crashAssistant.start.java"), apply: () => update.mutateAsync({ ...instance, javaPath: null }) };
    case "reinstallGameFiles":
      return { ...fix, startLabel: t("crashAssistant.start.repair"), apply: () => install.mutateAsync(instance) };
    default:
      return fix;
  }
}
