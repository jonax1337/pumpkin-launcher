import { useLocation, useSearchParams } from "react-router";
import { useMemory } from "@/hooks/useMemory";
import { useI18n } from "@/i18n";
import { Button, Option, Part, Select } from "@/ui";
import { formatMemory } from "@/lib/format";
import { instanceParams } from "@/lib/routes";
import type { Instance } from "@/lib/types";
import { useSettings } from "@/store/settings";
import { useWorldBackup } from "@/store/worldBackup";
import { AccountField } from "./AccountField";
import { LaunchSection } from "./LaunchSection";
import { useSaveInstance } from "./useSaveInstance";
import { WindowChooser } from "./WindowChooser";

/** Konto, Fenster, Sicherung vor dem Start und Start-Umgebung. Java und Arbeitsspeicher liegen in der Schicht Minecraft. */
export function GameSection({ instance, locked }: { instance: Instance; locked: boolean }) {
  const { t } = useI18n();
  const save = useSaveInstance(instance);
  const launcherWindow = useSettings((s) => s.window);
  return (
    <>
      <Part title={t("pages.settings.tabGame")} />
      <Option label={t("settings.account.label")}>
        <AccountField value={instance.defaultAccount} disabled={locked} onChange={(defaultAccount) => save({ defaultAccount })} />
      </Option>
      <Option label={t("detail.settings.windowLabel")}>
        <WindowChooser
          name="instance-window"
          value={instance.window}
          defaultLabel={launcherWindow.type === "default" ? undefined : t("instanceSettings.asLauncher")}
          disabled={locked}
          onChange={(window) => save({ window })}
        />
      </Option>
      <JavaAndMemory instance={instance} />
      <BackupOption instance={instance} locked={locked} />
      <LaunchSection instance={instance} locked={locked} />
    </>
  );
}

/** Verweist in die Schicht Minecraft, wo beides eingestellt wird. */
function JavaAndMemory({ instance }: { instance: Instance }) {
  const { t } = useI18n();
  const [, setParams] = useSearchParams();
  const { state } = useLocation();
  const launcherMemory = useMemory().value;
  const ownJava = useSettings((s) => !!s.javaPath) || !!instance.javaPath;
  const facts = { java: ownJava ? t("instanceSettings.java.own") : t("instanceSettings.java.auto"), memory: formatMemory(instance.memoryMb ?? launcherMemory) };
  return (
    <Option label={t("instanceSettings.javaMemory")} hint={t("instanceSettings.javaMemory.facts", facts)}>
      <Button onClick={() => setParams(instanceParams("content", "minecraft"), { state })}>{t("instanceSettings.javaMemory.change")}</Button>
    </Option>
  );
}

type BackupChoice = "launcher" | "always" | "never";

function BackupOption({ instance, locked }: { instance: Instance; locked: boolean }) {
  const { t } = useI18n();
  const save = useSaveInstance(instance);
  const launcherBacksUp = useWorldBackup((s) => s.enabled);
  const choice: BackupChoice = instance.backupWorlds === null ? "launcher" : instance.backupWorlds ? "always" : "never";
  return (
    <Option label={t("instanceSettings.backup")}>
      <Select
        ariaLabel={t("instanceSettings.backup")}
        disabled={locked}
        value={choice}
        options={[
          { value: "launcher", label: t(launcherBacksUp ? "instanceSettings.backup.launcherOn" : "instanceSettings.backup.launcherOff") },
          { value: "always", label: t("detail.worlds.autoAlways") },
          { value: "never", label: t("detail.worlds.autoNever") },
        ]}
        onChange={(next) => save({ backupWorlds: next === "launcher" ? null : next === "always" })}
      />
    </Option>
  );
}
