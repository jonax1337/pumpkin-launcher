import { useEffect, useRef } from "react";
import { useCrashFix } from "@/components/crash/useCrashFix";
import { usePlay } from "@/hooks/usePlay";
import { useI18n } from "@/i18n";
import type { IconName } from "@/ui";
import type { Instance, QuickPlay } from "@/lib/types";
import { useUsableAccount } from "@/store/offline";
import { askStop } from "@/store/stopAsk";
import { useInstallPercent } from "./installPercent";
import { usePhase, type Phase } from "./phase";

/** Was ein Knopf zum Spielen zeigt und tut. `run` spielt, startet nach einem Absturz neu oder fragt beim laufenden Spiel nach dem Beenden. */
export type PlayAction = {
  phase: Phase;
  look: "idle" | "wait" | "run";
  icon: IconName;
  label: string;
  /** Kleine zweite Zeile, nur wenn sie etwas ankündigt. */
  detail: string;
  /** Fortschritt der Installation in Prozent. */
  percent: number | null;
  disabled: boolean;
  ariaLabel: string;
  run: (target?: QuickPlay) => void;
};

/** Ist die Komponente noch eingehängt? Der Start endet erst nach dem Rendern, die Seite kann dann schon weg sein. */
function useMounted() {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);
  return mounted;
}

/** `onLaunched` läuft, sobald das Spiel gestartet ist und die Seite noch steht. */
export function usePlayAction(instance: Instance, onLaunched?: () => void): PlayAction {
  const { t } = useI18n();
  const phase = usePhase(instance.id);
  const percent = useInstallPercent(instance);
  const hasAccount = !!useUsableAccount();
  const fix = useCrashFix(instance);
  const play = usePlay();
  const mounted = useMounted();
  const name = instance.name;
  const start = (target?: QuickPlay) => void play(instance, () => mounted.current && onLaunched?.(), target ?? null);

  switch (phase) {
    case "preparing":
      return { phase, look: "wait", icon: "download", label: t("components.game.installing"), detail: "", percent: percent ?? 0, disabled: true, ariaLabel: t("components.game.ariaInstalling", { name, percent: percent ?? 0 }), run: start };
    case "starting":
      return { phase, look: "wait", icon: "play", label: t("components.game.starting"), detail: "", percent: null, disabled: true, ariaLabel: t("components.game.ariaStarting", { name }), run: start };
    case "running":
      return { phase, look: "run", icon: "stop", label: t("components.game.quit"), detail: "", percent: null, disabled: false, ariaLabel: t("components.game.ariaRunning", { name }), run: () => askStop(instance) };
    case "crashed": {
      const label = fix?.startLabel ?? t("components.game.restart");
      return { phase, look: "idle", icon: "play", label, detail: "", percent: null, disabled: false, ariaLabel: `${label}: ${name}`, run: (target) => (fix?.apply ? void fix.apply().then(() => start(target), () => {}) : start(target)) };
    }
    default: {
      const detail = hasAccount ? (phase === "missing" ? t("home.installsFirst") : "") : t("components.game.needNameFirst");
      return { phase, look: "idle", icon: "play", label: t("common.play"), detail, percent: null, disabled: phase === "loading", ariaLabel: t("components.game.ariaPlay", { name }) + (detail && `, ${detail}`), run: start };
    }
  }
}
