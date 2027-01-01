import { create } from "zustand";
import { usePhase } from "@/components/play/phase";
import type { TKey } from "@/i18n";
import type { QuickPlay } from "@/lib/types";
import { useContentState } from "@/store/contentState";
import { useGame } from "@/store/game";

/** Warum die Instanz gerade weder in eine Welt oder auf einen Server startet noch geändert wird; das Backend sperrt je Instanz. */
type Lock = "install" | "start" | "run" | "job";

export const LOCK_NOTES: Record<Lock, TKey> = {
  install: "worlds.locked.install",
  start: "worlds.locked.start",
  run: "worlds.locked.run",
  job: "worlds.locked.job",
};

export function useLock(instanceId: string): Lock | null {
  const phase = usePhase(instanceId);
  const job = useContentState((s) => s.instanceIds.includes(instanceId));
  if (phase === "preparing") return "install";
  if (phase === "starting") return "start";
  if (phase === "running") return "run";
  return job ? "job" : null;
}

// Das Backend merkt sich nur das letzte Ziel, nicht ob der laufende Start eines hatte: Das weiß nur, wer ihn ausgelöst hat.
const useTargets = create<Partial<Record<string, QuickPlay>>>(() => ({}));

useGame.subscribe((game) => {
  for (const id of Object.keys(useTargets.getState())) {
    if (!game.launching[id] && !game.installs[id] && !game.started[id]) useTargets.setState({ [id]: undefined });
  }
});

export const rememberTarget = (instanceId: string, target: QuickPlay) => useTargets.setState({ [instanceId]: target });

/** Wohin der laufende (oder gerade beginnende) Start von diesem Reiter aus führt. */
export const useStartTarget = (instanceId: string) => useTargets((targets) => targets[instanceId]);
