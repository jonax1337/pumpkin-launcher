// Was ein Befund für Modell und Spielen-Knopf bedeutet. Reine Regeln, geprüft in crashFix.check.mjs.
import type { CrashDiagnosis, CrashDiagnosisId, CrashFixAction } from "@/lib/crash-types";
import type { Instance } from "@/lib/types";
import type { Layer } from "@/stage/landscapes";

/** Die Schicht des Modells, in der die Ursache liegt: unten Minecraft, Java und Speicher, oben die Mods, darauf das Aussehen. */
export const CRASH_LAYERS: Record<CrashDiagnosisId, Layer | null> = {
  outOfMemory: "low",
  outOfMemoryAtLimit: "low",
  javaVersion: "low",
  javaVersionUnknown: "low",
  gameFiles: "low",
  missingDependency: "top",
  mixinFailure: "top",
  duplicateMods: "top",
  suspectMods: "top",
  graphicsDriver: "things",
  portInUse: null,
};

/**
 * Der eine Handgriff, der die Ursache sicher behebt und deshalb am Spielen-Knopf hängt; sonst `null`.
 * `globalJavaPath`: Ein eigener Java-Pfad des Launchers bliebe auch ohne den der Instanz bestehen.
 */
export function startFix(diagnosis: CrashDiagnosis, instance: Pick<Instance, "memoryMb" | "javaPath">, globalJavaPath: string): CrashFixAction | null {
  const action = diagnosis.actions.find((a) => {
    switch (a.type) {
      case "raiseMemory":
        return instance.memoryMb !== a.suggestedMb;
      case "useManagedJava":
        return !!instance.javaPath && !globalJavaPath;
      case "reinstallGameFiles":
        return true;
      default:
        return false;
    }
  });
  return action ?? null;
}
