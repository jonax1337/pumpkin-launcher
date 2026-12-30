import { useState, type ReactNode } from "react";
import { EnvFields } from "@/components/EnvFields";
import { useCommitOnUnmount } from "@/hooks/useCommitOnUnmount";
import { useLatest } from "@/hooks/useLatest";
import { useI18n, type TKey } from "@/i18n";
import { Button, Icon, Option, TextField } from "@/ui";
import {
  envRowProblem,
  isPresetOn,
  MAX_COMMAND_LENGTH,
  PRE_LAUNCH_TIMEOUT_SECONDS,
  presetsFor,
  sameLaunch,
  settleLaunch,
  togglePreset,
  type LaunchPresetId,
} from "@/lib/launchSettings";
import { platform } from "@/lib/platform";
import type { LaunchSettings } from "@/lib/types";
import { useSettings } from "@/store/settings";
import "./launch.css";

const PRESET_KEYS: Record<LaunchPresetId, TKey> = {
  gamemode: "launchSettings.preset.gamemode",
  mangohud: "launchSettings.preset.mangohud",
  nvidia: "launchSettings.preset.nvidia",
  amd: "launchSettings.preset.amd",
};

type Command = "wrapper" | "preLaunch" | "postExit";

const COMMANDS: { key: Command; label: TKey; hint: TKey; example: string }[] = [
  { key: "wrapper", label: "instanceSettings.env.wrapper", hint: "instanceSettings.env.wrapperHint", example: platform === "linux" ? "gamemoderun" : "prime-run" },
  { key: "preLaunch", label: "instanceSettings.env.before", hint: "instanceSettings.env.beforeHint", example: platform === "windows" ? "C:\\Tools\\sync.cmd" : "~/sync.sh" },
  { key: "postExit", label: "instanceSettings.env.after", hint: "instanceSettings.env.afterHint", example: platform === "windows" ? "C:\\Tools\\backup.cmd" : "~/backup.sh" },
];

/**
 * Umgebungsvariablen, Wrapper und Befehle vor dem Start und nach dem Ende einer Instanz; wo sie leer sind, gelten die des
 * Launchers. `onCommit` bekommt den neuen Stand beim Verlassen eines Felds, beim Verlassen der Seite und bei jedem Klick auf
 * eine Vorgabe oder „Entfernen“. `children` steht zwischen Variablen und Befehlen.
 */
export function LaunchFields({ value, disabled = false, onCommit, children }: {
  value: LaunchSettings;
  disabled?: boolean;
  onCommit: (next: LaunchSettings) => void;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const inherited = useSettings((s) => s.launch);
  const [draft, setDraft] = useState(value);
  // Ändert sich der gespeicherte Stand von außen (etwa „Zurücksetzen“), zeigt das Formular ihn; die eigene Eingabe, die
  // gleich gespeichert wird, lässt der Abgleich in Ruhe.
  const [synced, setSynced] = useState(value);
  if (!sameLaunch(value, synced)) {
    setSynced(value);
    if (!sameLaunch(value, settleLaunch(draft))) setDraft(value);
  }
  const saved = useLatest(value);

  /** Was das Backend ablehnen würde, wird nicht abgeschickt; der Grund steht schon an der Zeile. */
  function commit(next: LaunchSettings) {
    // Eine Zeile ohne Namen ist noch nicht fertig und bleibt nur draußen; sie hält den Rest nicht auf.
    const refused = next.env.some((_, at) => {
      const problem = envRowProblem(next.env, at, platform);
      return problem !== null && problem !== "unnamed";
    });
    const settled = settleLaunch(next);
    if (!refused && !sameLaunch(settled, saved.current)) onCommit(settled);
  }

  function replace(next: LaunchSettings) {
    setDraft(next);
    commit(next);
  }

  useCommitOnUnmount(() => commit(draft));

  const presets = presetsFor(platform);
  return (
    <div className="launch">
      <p className="launch-caution"><Icon name="warn" size={20} /><span>{t("instanceSettings.env.caution")}</span></p>
      {presets.length > 0 && (
        <div className="launch-block">
          <b>{t("launchSettings.presets.label")}</b>
          <div className="flex flex-wrap gap-2">
            {presets.map((preset) => {
              const on = isPresetOn(draft, preset);
              return (
                <Button key={preset} aria-pressed={on} icon={on ? "check" : undefined} disabled={disabled} onClick={() => replace(togglePreset(settleLaunch(draft), preset))}>
                  {t(PRESET_KEYS[preset])}
                </Button>
              );
            })}
          </div>
          <p className="sub mt-1.5">{t("launchSettings.presets.hint")}</p>
        </div>
      )}
      <div className="launch-block">
        <b>{t("launchSettings.env.label")}</b>
        {!draft.env.length && inherited.env.length > 0 && (
          <p className="sub mb-2">{t("instanceSettings.env.inherited", { names: inherited.env.map((row) => row.name).join(", ") })}</p>
        )}
        <EnvFields
          env={draft.env}
          disabled={disabled}
          rowClassName="launch-pair"
          namePlaceholder="NAME"
          valuePlaceholder={t("instanceSettings.env.value")}
          addLabel={t("launchSettings.env.add")}
          onChange={(env) => setDraft({ ...draft, env })}
          onRemove={(env) => replace({ ...draft, env })}
          onBlur={() => commit(draft)}
        />
      </div>
      {children}
      {COMMANDS.map(({ key, label, hint, example }) => (
        <Option key={key} label={t(label)} hint={t(hint, { seconds: PRE_LAUNCH_TIMEOUT_SECONDS })}>
          <TextField
            className="launch-command"
            aria-label={t(label)}
            placeholder={inherited[key] ? t("instanceSettings.asLauncherValue", { value: inherited[key] }) : t("instanceSettings.env.example", { example })}
            maxLength={MAX_COMMAND_LENGTH}
            value={draft[key]}
            disabled={disabled}
            onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
            onBlur={() => commit(draft)}
          />
        </Option>
      ))}
      <p className="sub launch-variables">{t("launchSettings.hooks.variables")}</p>
    </div>
  );
}
