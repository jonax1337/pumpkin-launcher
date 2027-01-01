import { useI18n } from "@/i18n";
import { Option, Slider, Switch } from "@/ui";
import { BACKUP_KEEP_MAX, BACKUP_KEEP_MIN, useWorldBackup } from "@/store/worldBackup";
import type { RowProps } from "./GameRows";

export function BackupEachRow({ label }: RowProps) {
  const { t } = useI18n();
  const enabled = useWorldBackup((s) => s.enabled);
  const set = useWorldBackup((s) => s.set);
  return (
    <Option label={label} hint={t("settings.backup.eachHint")}>
      <Switch label={label} checked={enabled} onChange={(next) => set({ enabled: next })} />
    </Option>
  );
}

export function BackupKeepRow({ label }: RowProps) {
  const { t } = useI18n();
  const keep = useWorldBackup((s) => s.keep);
  const set = useWorldBackup((s) => s.set);
  return (
    <Option label={label} hint={t("settings.backup.keepHint")}>
      <Slider
        value={keep}
        min={BACKUP_KEEP_MIN}
        max={BACKUP_KEEP_MAX}
        label={t("settings.backup.keepLabel")}
        format={String}
        onChange={(next) => set({ keep: next })}
      />
    </Option>
  );
}
