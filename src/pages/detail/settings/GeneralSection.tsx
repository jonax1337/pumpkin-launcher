import { NAME_MAX_LENGTH, useGroupMenu } from "@/components/instance";
import { LandscapePicker } from "@/components/LandscapePicker";
import { useSetScene } from "@/hooks/useInstances";
import { useI18n } from "@/i18n";
import { Menu, Option, PickButton, TextField } from "@/ui";
import { blurOnEnter } from "@/lib/dom";
import type { Instance } from "@/lib/types";
import { landscapeFor, sceneOf } from "@/store/look";
import { useSaveInstance } from "./useSaveInstance";
import { useTextDraft } from "./useTextDraft";

/** Name, Gruppe und Landschaft. Die Landschaft ändert sich auch, während das Spiel läuft. */
export function GeneralSection({ instance, locked }: { instance: Instance; locked: boolean }) {
  const { t } = useI18n();
  const save = useSaveInstance(instance);
  const setScene = useSetScene(instance.id);
  const groupItems = useGroupMenu(instance);
  const name = useTextDraft(instance.name, (text) => {
    const next = text.trim();
    if (next && next !== instance.name) save({ name: next });
  });
  const group = instance.group ?? t("instanceSettings.noGroup");
  return (
    <>
      <Option label={t("common.name")}>
        <TextField
          className="setup-name"
          aria-label={t("common.name")}
          value={name.value}
          maxLength={NAME_MAX_LENGTH}
          disabled={locked}
          onChange={(e) => name.setValue(e.target.value)}
          onKeyDown={blurOnEnter}
          // Ohne Namen geht es nicht: das leere Feld zeigt wieder den gespeicherten.
          onBlur={() => (name.value.trim() ? name.flush() : name.setValue(instance.name))}
        />
      </Option>
      <Option label={t("components.instance.group")}>
        <Menu items={groupItems} trigger={<PickButton disabled={locked} value={<><span className="sr">{t("components.instance.group")}: </span>{group}</>} />} />
      </Option>
      <div className="setup-block">
        <b>{t("instanceSettings.landscape")}</b>
        <LandscapePicker label={t("instanceSettings.landscape")} value={landscapeFor(instance)} onChange={(landscape) => setScene.mutate(sceneOf(landscape))} />
      </div>
    </>
  );
}
