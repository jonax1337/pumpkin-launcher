import { useCrashFix } from "@/components/crash/useCrashFix";
import { useOnline } from "@/hooks/useOnline";
import { usePlay } from "@/hooks/usePlay";
import { useI18n } from "@/i18n";
import type { IconName } from "@/ui";
import type { Instance, QuickPlay } from "@/lib/types";
import { buildAt } from "@/stage/geometry";
import { useUsableAccount } from "@/store/offline";
import { askStop } from "@/store/stopAsk";
import { useInstallPercent } from "./installPercent";
import { useInstanceJobState } from "./instanceJob";
import { useInstanceBlockers, usePhase, type Phase } from "./phase";

/** Was ein Knopf zum Spielen zeigt und tut. `run` spielt, startet nach einem Absturz neu oder fragt beim laufenden Spiel nach dem Beenden. */
export type PlayAction = {
  phase: Phase;
  look: "idle" | "wait" | "run";
  icon: IconName;
  label: string;
  /** Kleine zweite Zeile, nur wenn sie etwas ankündigt. */
  detail: string;
  /** Fortschritt der Installation in Prozent; welcher Schritt läuft, steht über dem Namen. */
  percent: number | null;
  /** So viele Schichten des Modells liegen: Es baut sich mit der Installation auf und bleibt bis dahin beim Untergrund. */
  build: number;
  disabled: boolean;
  /** Ein Vorgang an der Instanz hält den Start auf; welcher, steht über dem Namen. */
  blocked: boolean;
  ariaLabel: string;
  run: (target?: QuickPlay) => void;
};

/** `onLaunched` läuft, sobald das Spiel gestartet ist, außer man ist seit dem Klick woanders hingegangen. */
export function usePlayAction(instance: Instance, onLaunched?: () => void): PlayAction {
  const { t } = useI18n();
  const phase = usePhase(instance.id);
  const percent = useInstallPercent(instance);
  const online = useOnline();
  const hasAccount = !!useUsableAccount();
  const fix = useCrashFix(instance);
  const play = usePlay();
  const blocker = useInstanceBlockers()(instance.id);
  const job = useInstanceJobState(instance.id);
  const name = instance.name;
  const always = { phase, build: buildAt(percent ?? (phase === "preparing" ? 0 : (job?.furnished ?? null))), blocked: phase !== "running" && !!blocker };
  const start = (target?: QuickPlay) => {
    const clickedAt = location.href;
    void play(instance, () => { if (location.href === clickedAt) onLaunched?.(); }, target ?? null);
  };

  switch (phase) {
    case "preparing":
      return { ...always, look: "wait", icon: "download", label: `${percent ?? 0} %`, detail: "", percent: percent ?? 0, disabled: true, ariaLabel: t("components.game.ariaInstalling", { name, percent: percent ?? 0 }), run: start };
    case "starting":
      return { ...always, look: "wait", icon: "play", label: t("components.game.starting"), detail: "", percent: null, disabled: true, ariaLabel: t("components.game.ariaStarting", { name }), run: start };
    case "running":
      return { ...always, look: "run", icon: "stop", label: t("components.game.quit"), detail: "", percent: null, disabled: false, ariaLabel: t("components.game.ariaRunning", { name }), run: () => askStop(instance) };
    case "crashed": {
      const label = fix?.startLabel ?? t("components.game.restart");
      return { ...always, look: "idle", icon: "play", label, detail: blocker ? t("components.game.waitsForJob") : "", percent: null, disabled: !!blocker, ariaLabel: `${label}: ${name}` + (blocker ? `, ${blocker}` : ""), run: (target) => (fix?.apply ? void fix.apply().then(() => start(target), () => {}) : start(target)) };
    }
    default: {
      const detail = blocker ? t("components.game.waitsForJob") : !hasAccount ? t("components.game.needNameFirst") : phase === "missing" ? t(online ? "home.installsFirst" : "components.game.needsInternet") : "";
      const said = blocker ?? detail;
      return { ...always, look: "idle", icon: "play", label: t("common.play"), detail, percent: null, disabled: phase === "loading" || !!blocker, ariaLabel: t("components.game.ariaPlay", { name }) + (said && `, ${said}`), run: start };
    }
  }
}
