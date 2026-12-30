import { useLocation, useSearchParams } from "react-router";
import { useI18n } from "@/i18n";
import { Icon, Option, TextField } from "@/ui";
import { blurOnEnter } from "@/lib/dom";
import { splitArgs } from "@/lib/jvm";
import type { Instance } from "@/lib/types";
import { LaunchFields } from "./LaunchFields";
import { useSaveInstance } from "./useSaveInstance";
import { useTextDraft } from "./useTextDraft";

/** Start-Umgebung: Spielargumente, Variablen und Befehle, zugeklappt bis man sie braucht (der Zustand steht in der Adresse). */
export function LaunchSection({ instance, locked }: { instance: Instance; locked: boolean }) {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const open = params.get("env") === "open";
  const save = useSaveInstance(instance);
  const { env, wrapper, preLaunch, postExit } = instance.launch;
  const set = env.length + [wrapper, preLaunch, postExit, instance.gameArgs.length].filter(Boolean).length;

  function toggle() {
    const next = new URLSearchParams(params);
    if (open) next.delete("env");
    else next.set("env", "open");
    setParams(next, { replace: true, state });
  }

  return (
    <>
      <button type="button" className="opt setup-fold" aria-expanded={open} onClick={toggle}>
        <span><b>{t("launchSettings.section")}</b><small>{t("instanceSettings.env.summary")}</small></span>
        <span className="control">
          {set ? t("instanceSettings.env.set", { n: set }) : t("instanceSettings.env.nothing")}
          <Icon name={open ? "up" : "down"} size={20} />
        </span>
      </button>
      {open && (
        <div className="setup-env">
          <LaunchFields value={instance.launch} disabled={locked} onCommit={(launch) => save({ launch })}>
            <GameArgs instance={instance} locked={locked} />
          </LaunchFields>
        </div>
      )}
    </>
  );
}

function GameArgs({ instance, locked }: { instance: Instance; locked: boolean }) {
  const { t } = useI18n();
  const save = useSaveInstance(instance);
  const args = useTextDraft(instance.gameArgs.join(" "), (text) => save({ gameArgs: splitArgs(text) }));
  return (
    <Option label={t("detail.settings.gameArgsLabel")} hint={t("instanceSettings.env.gameArgsHint")}>
      <TextField
        className="launch-command"
        aria-label={t("detail.settings.gameArgsLabel")}
        placeholder={t("instanceSettings.env.example", { example: "--disableMultiplayer" })}
        value={args.value}
        disabled={locked}
        onChange={(e) => args.setValue(e.target.value)}
        onBlur={args.flush}
        onKeyDown={blurOnEnter}
      />
    </Option>
  );
}
