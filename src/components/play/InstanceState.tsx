import { loaderLine } from "@/components/common";
import { useCurrentUpdates } from "@/hooks/useContent";
import { useI18n } from "@/i18n";
import { Flag } from "@/ui";
import { updatesLabel } from "@/lib/format";
import type { Instance } from "@/lib/types";
import { useInstallPercent } from "./installPercent";
import { usePhase } from "./phase";

/** Der eine Zustand, der neben einem Namen ein Wort wert ist: abgestürzt, läuft, wird installiert, hat Updates; sonst Loader und Version. */
export function InstanceState({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const phase = usePhase(instance.id);
  const percent = useInstallPercent(instance);
  const updates = useCurrentUpdates(instance, false).size;
  switch (phase) {
    case "crashed":
      return <Flag tone="bad" icon="error">{t("home.crashed")}</Flag>;
    case "starting":
    case "running":
      return <Flag icon="play">{t("home.running")}</Flag>;
    case "preparing":
      return <Flag icon="download">{percent ?? 0} %</Flag>;
    default:
      return updates ? <Flag icon="update">{updates} {updatesLabel(updates)}</Flag> : <small>{loaderLine(instance)}</small>;
  }
}
