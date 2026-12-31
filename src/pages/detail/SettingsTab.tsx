import { askDelete } from "@/components/instance";
import { useI18n } from "@/i18n";
import { Button, Part, SheetScroll } from "@/ui";
import type { Instance } from "@/lib/types";
import { useInstanceBusyReason } from "./guards";
import { LockFoot } from "./LockFoot";
import { GameSection } from "./settings/GameSection";
import { GeneralSection } from "./settings/GeneralSection";
import { NotesSection } from "./settings/NotesSection";
import { PackSection } from "./settings/PackSection";
import { SharingSection } from "./settings/SharingSection";
import "./settings/settings.css";

/** Einstellungen einer Instanz: was zu keiner Schicht gehört. Jede Änderung gilt sofort, Textfelder beim Verlassen. */
export function SettingsTab({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const reason = useInstanceBusyReason(instance.id);
  const locked = reason !== null;
  return (
    <>
      <SheetScroll className="setup">
        <GeneralSection instance={instance} locked={locked} />
        <GameSection instance={instance} locked={locked} />
        <SharingSection instance={instance} locked={locked} />
        <NotesSection instance={instance} locked={locked} />
        <PackSection instance={instance} locked={locked} />
        <Part
          title={t("detail.settings.deleteInstance")}
          end={<Button bad icon="trash" disabled={locked} onClick={() => void askDelete(instance)}>{t("common.delete")}</Button>}
        />
      </SheetScroll>
      {locked && <LockFoot>{reason} {t("instanceSettings.locked")}</LockFoot>}
    </>
  );
}
