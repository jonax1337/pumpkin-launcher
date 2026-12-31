import { useState } from "react";
import { useI18n } from "@/i18n";
import { Button, Flag, Option, Switch, TextField } from "@/ui";
import { blurOnEnter } from "@/lib/dom";
import { isPresetOn, MAX_COMMAND_LENGTH, PRE_LAUNCH_TIMEOUT_SECONDS, presetsFor, sameLaunch, settleLaunch, togglePreset } from "@/lib/launchSettings";
import { platform } from "@/lib/platform";
import type { LaunchSettings } from "@/lib/types";
import { useTextDraft } from "@/pages/detail/settings/useTextDraft";
import { useSettings } from "@/store/settings";
import { EnvDialog } from "./EnvDialog";
import type { RowProps } from "./GameRows";

/** Vorgaben gibt es nur, wo dieses System welche kennt. */
export const PRESETS = presetsFor(platform);

/** Übernimmt eine Änderung der Start-Umgebung, wie das Backend sie annimmt; Unverändertes schreibt nichts. */
function commitLaunch(patch: Partial<LaunchSettings>) {
  const { launch, set } = useSettings.getState();
  const next = settleLaunch({ ...launch, ...patch });
  if (!sameLaunch(launch, next)) set({ launch: next });
}

/** Fertige Vorgaben als Schalter; sie tragen Wrapper oder Variablen ein. */
export function PresetRows() {
  const { t } = useI18n();
  const launch = useSettings((s) => s.launch);
  return PRESETS.map((id, index) => (
    <Option key={id} label={t(`launchSettings.preset.${id}`)} hint={index === 0 && t("launchSettings.presets.hint")}>
      <Switch label={t(`launchSettings.preset.${id}`)} checked={isPresetOn(launch, id)} onChange={() => commitLaunch(togglePreset(launch, id))} />
    </Option>
  ));
}

export function EnvRow({ label }: RowProps) {
  const { t } = useI18n();
  const env = useSettings((s) => s.launch.env);
  const [editing, setEditing] = useState(false);
  const edit = env.length === 1 ? t("settings.env.edit.one") : t("settings.env.edit.other", { n: env.length });
  return (
    <Option label={label}>
      <Button onClick={() => setEditing(true)}>{env.length ? edit : t("settings.env.add")}</Button>
      {editing && <EnvDialog title={label} env={env} onSave={(rows) => commitLaunch({ env: rows })} onClose={() => setEditing(false)} />}
    </Option>
  );
}

/** Ein Befehl der Start-Umgebung; er speichert beim Verlassen des Felds oder der Seite. */
function CommandField({ field, label }: { field: "wrapper" | "preLaunch" | "postExit"; label: string }) {
  const { t } = useI18n();
  const saved = useSettings((s) => s.launch[field]);
  const draft = useTextDraft(saved, (text) => commitLaunch({ [field]: text }));
  return (
    <TextField
      className="settings-command"
      aria-label={label}
      placeholder={t("settings.commandPlaceholder")}
      maxLength={MAX_COMMAND_LENGTH}
      value={draft.value}
      onChange={(e) => draft.setValue(e.target.value)}
      onBlur={draft.flush}
      onKeyDown={blurOnEnter}
    />
  );
}

export function WrapperRow({ label }: RowProps) {
  const { t } = useI18n();
  return (
    <Option label={label} hint={t("settings.wrapper.hint")}>
      <CommandField field="wrapper" label={label} />
    </Option>
  );
}

export function PreLaunchRow({ label }: RowProps) {
  const { t } = useI18n();
  const command = useSettings((s) => s.launch.preLaunch);
  return (
    <Option
      label={label}
      hint={command && <Flag tone="warn" icon="warn">{t("settings.preLaunch.consent", { seconds: PRE_LAUNCH_TIMEOUT_SECONDS })}</Flag>}
    >
      <CommandField field="preLaunch" label={label} />
    </Option>
  );
}

export function PostExitRow({ label }: RowProps) {
  const { t } = useI18n();
  const used = useSettings((s) => s.launch.preLaunch !== "" || s.launch.postExit !== "");
  return (
    <Option label={label} hint={used && t("launchSettings.hooks.variables")}>
      <CommandField field="postExit" label={label} />
    </Option>
  );
}
