import { Fragment, type ReactNode } from "react";
import { AppUpdateRow } from "@/components/AppUpdate";
import { SupportSection } from "@/components/support";
import { useI18n, type TKey } from "@/i18n";
import { Part } from "@/ui";
import { api } from "@/lib/api";
import type { SettingsSection } from "@/lib/routes";
import { PrivacyRow, ShortcutsRow } from "./AboutRows";
import { ActiveAccountRow, MsLoginRow, OfflineNameRow, SkinRow } from "./AccountRows";
import { BackupEachRow, BackupKeepRow } from "./BackupRows";
import { DataFolderRow, InstancesFolderRow } from "./FolderRows";
import {
  DiscordRow, JavaRow, JvmRow, LinksRow, MemoryRow, MinMemoryRow, OnPlayRow, ResetRow, WindowRow, type RowProps,
} from "./GameRows";
import { EnvRow, PostExitRow, PreLaunchRow, PresetRows, PRESETS, WrapperRow } from "./LaunchRows";
import { LanguageRow, MotionRow, TextSizeRow, ThemeRow } from "./LookRows";

/** Eine Einstellung: wo sie steht, wie sie heißt, unter welchen Wörtern die Suche sie findet und ihre Zeile. */
type SettingEntry = {
  section: SettingsSection;
  group?: TKey;
  label: TKey;
  words: TKey;
  Row: (props: RowProps) => ReactNode;
};

const entry = (section: SettingsSection, label: TKey, words: TKey, Row: SettingEntry["Row"], group?: TKey): SettingEntry => ({ section, group, label, words, Row });
const memory = "settings.group.memory", java = "settings.group.java", gameWindow = "settings.group.window";
const connections = "settings.group.connections", launch = "settings.group.launch", folders = "settings.storage.folders";

/** Alle Einstellungen in der Reihenfolge, in der die Bereiche und die Suche sie zeigen. */
export const SETTINGS: SettingEntry[] = [
  entry("accounts", "settings.accounts.msLogin", "settings.words.msLogin", MsLoginRow),
  entry("accounts", "accounts.addName", "settings.words.offlineName", OfflineNameRow),
  entry("accounts", "settings.accounts.active", "settings.words.activeAccount", ActiveAccountRow),
  entry("accounts", "settings.accounts.skin", "settings.words.skin", SkinRow),
  entry("game", "settings.memory.forMinecraft", "settings.words.memory", MemoryRow, memory),
  entry("game", "settings.memory.reserve", "settings.words.reserve", MinMemoryRow, memory),
  entry("game", "settings.java.version", "settings.words.java", JavaRow, java),
  entry("game", "settings.jvm.name", "settings.words.jvm", JvmRow, java),
  entry("game", "settings.window.size", "settings.words.window", WindowRow, gameWindow),
  entry("game", "settings.onPlay.name", "settings.words.onPlay", OnPlayRow, gameWindow),
  entry("game", "settings.discord.label", "settings.words.discord", DiscordRow, connections),
  ...(api.capabilities.foreignSchemes ? [entry("game", "settings.links.label", "settings.words.links", LinksRow, connections)] : []),
  ...(PRESETS.length ? [entry("game", "launchSettings.presets.label", "settings.words.presets", PresetRows, launch)] : []),
  entry("game", "launchSettings.env.label", "settings.words.env", EnvRow, launch),
  entry("game", "launchSettings.wrapper.label", "settings.words.wrapper", WrapperRow, launch),
  entry("game", "launchSettings.preLaunch.label", "settings.words.hooks", PreLaunchRow, launch),
  entry("game", "launchSettings.postExit.label", "settings.words.hooks", PostExitRow, launch),
  entry("game", "settings.reset.label", "settings.words.reset", ResetRow),
  entry("backups", "settings.backup.each", "settings.words.backup", BackupEachRow),
  entry("backups", "settings.backup.keep", "settings.words.keep", BackupKeepRow),
  entry("storage", "common.instances", "settings.words.instancesFolder", InstancesFolderRow, folders),
  entry("storage", "settings.storage.launcherData", "settings.words.dataFolder", DataFolderRow, folders),
  entry("look", "settings.look.theme", "settings.words.theme", ThemeRow),
  entry("look", "pages.settings.textSizeLabel", "settings.words.textSize", TextSizeRow),
  entry("look", "settings.look.motion", "settings.words.motion", MotionRow),
  entry("look", "common.language", "settings.words.language", LanguageRow),
  entry("about", "settings.about.app", "settings.words.version", AppUpdateRow),
  entry("about", "settings.about.shortcuts", "settings.words.shortcuts", ShortcutsRow),
  entry("about", "components.privacy.title", "settings.words.privacy", PrivacyRow),
  entry("about", "log.diagnose.label", "settings.words.diagnosis", SupportSection),
];

/** Die Zeilen eines Bereichs, mit einer Überschrift vor jeder Gruppe. */
export function SettingRows({ entries }: { entries: SettingEntry[] }) {
  const { t } = useI18n();
  return entries.map(({ group, label, Row }, index) => {
    const before = entries[index - 1]?.group;
    return (
      <Fragment key={label}>
        {group && group !== before && <Part title={t(group)} />}
        {!group && before && <div className="settings-gap" />}
        <div data-setting={label}>
          <Row label={t(label)} />
        </div>
      </Fragment>
    );
  });
}
