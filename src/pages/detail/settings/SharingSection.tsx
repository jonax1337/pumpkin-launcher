import { useSetSharing } from "@/hooks/useInstances";
import { useI18n } from "@/i18n";
import { Option, Part, Switch, Tip } from "@/ui";
import type { Instance, Sharing } from "@/lib/types";

/** Serverliste und Spieloptionen mit den anderen teilenden Instanzen gemeinsam haben. */
export function SharingSection({ instance, locked }: { instance: Instance; locked: boolean }) {
  const { t } = useI18n();
  const setSharing = useSetSharing(instance.id);
  const row = (part: keyof Sharing, label: string, detail: string, hint?: string) => (
    <Option label={label} hint={hint}>
      {/* Was beim Einschalten passiert, steht im Tooltip und wird vorgelesen. */}
      <Tip label={detail} describe>
        <Switch
          label={label}
          checked={instance.sharing[part]}
          disabled={locked || setSharing.isPending}
          onChange={(on) => setSharing.mutate({ ...instance.sharing, [part]: on })}
        />
      </Tip>
    </Option>
  );
  return (
    <>
      <Part title={t("detail.settings.sharingTitle")} />
      {row("servers", t("detail.settings.shareServersLabel"), t("detail.settings.shareServersHint"))}
      {row(
        "options",
        t("detail.settings.shareOptionsLabel"),
        `${t("detail.settings.shareOptionsHint")} ${t("detail.settings.shareOptionsAside")}`,
        t("instanceSettings.sharing.packsStay"),
      )}
    </>
  );
}
