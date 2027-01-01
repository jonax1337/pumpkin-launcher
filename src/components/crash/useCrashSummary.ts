import { useCrashDiagnosis } from "@/hooks/useCrashDiagnosis";
import { useI18n } from "@/i18n";
import type { Instance } from "@/lib/types";
import { useGame } from "@/store/game";
import { useSettings } from "@/store/settings";
import { crashCause } from "./exit";
import { startFix } from "./crashFix";
import { DIAGNOSIS_TEXTS, SEVERITY_LABELS, SEVERITY_TONE, textParams } from "./texts";

/**
 * Der letzte Absturz der Instanz für Anzeige und Spielen-Knopf; `null`, solange sie nicht abgestürzt ist.
 * Ohne Befund (noch keiner, keiner gefunden oder Analyse fehlgeschlagen) bleibt, was der Exit-Code verrät.
 */
export function useCrashSummary(instance: Instance) {
  const { t } = useI18n();
  const crash = useGame((s) => s.crashes[instance.id]);
  const diagnoses = useCrashDiagnosis(instance.id, { enabled: !!crash });
  const globalJavaPath = useSettings((s) => s.javaPath);
  if (!crash) return null;
  const [main, ...rest] = diagnoses.data ?? [];
  const fallback = () => (diagnoses.error ? `${t("crashAssistant.loadFailed")} ${diagnoses.error.message}` : crashCause(crash));
  return {
    crash,
    main,
    rest,
    start: main ? startFix(main, instance, globalJavaPath) : null,
    tone: main ? SEVERITY_TONE[main.severity] : ("bad" as const),
    severity: main && t(SEVERITY_LABELS[main.severity]),
    title: main ? t(DIAGNOSIS_TEXTS[main.id].title) : t("components.game.mcCrashed"),
    body: main ? t(DIAGNOSIS_TEXTS[main.id].body, textParams(main)) : fallback(),
  };
}
