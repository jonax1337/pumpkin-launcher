import { Button } from "@/ui";
import type { CrashDiagnosis, CrashFixAction } from "@/lib/crash-types";
import type { Instance } from "@/lib/types";
import { actionLabel, isApplied } from "./actions";
import { useCrashActions } from "./useCrashActions";

/** Die Knöpfe eines Befunds; `without` ist der Handgriff, den schon der Spielen-Knopf trägt. Ohne Handgriff nichts. */
export function CrashHandles({ instance, diagnosis, without, className }: { instance: Instance; diagnosis: CrashDiagnosis; without?: CrashFixAction | null; className: string }) {
  const { apply, busy } = useCrashActions(instance);
  const actions = diagnosis.actions.filter((action) => action !== without);
  if (!actions.length) return null;
  return (
    <div className={className}>
      {actions.map((action) => {
        const applied = isApplied(action, instance);
        return (
          <Button key={JSON.stringify(action)} icon={applied ? "check" : undefined} disabled={applied || busy} onClick={() => apply(action)}>
            {actionLabel(action, instance, diagnosis.actions)}
          </Button>
        );
      })}
    </div>
  );
}
