import { useQueries } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { derivePhase, useInstanceBlockers, type Phase } from "@/components/play/phase";
import { useAppUpdate } from "@/hooks/useAppUpdate";
import { byRecent, instanceStatusQuery, useInstances } from "@/hooks/useInstances";
import { useReducedMotion } from "@/hooks/useMediaQuery";
import { worldKeys } from "@/hooks/queryKeys";
import { worldsQuery } from "@/hooks/useWorlds";
import { t } from "@/i18n";
import { api } from "@/lib/api";
import { instanceUrl, settingsUrl } from "@/lib/routes";
import type { Instance } from "@/lib/types";
import { useGame } from "@/store/game";
import { useSettings } from "@/store/settings";
import { askStop } from "@/store/stopAsk";
import { useUpdateRun } from "@/store/updateRun";
import { useNight } from "../theme";
import { actionItems } from "./paletteActions";
import type { PaletteItem } from "./paletteModel";
import { areaItems, instanceItem, serverItem, settingItems, worldItem, type InstanceActions } from "./paletteProviders";

/** Die Phase jeder Instanz, berechnet wie beim Spielen-Knopf (`usePhase`), nur für alle Instanzen auf einmal. */
function useInstancePhases(instances: Instance[]): Record<string, Phase> {
  const statuses = useQueries({ queries: instances.map((instance) => instanceStatusQuery(instance.id)) });
  const installs = useGame((s) => s.installs);
  const launching = useGame((s) => s.launching);
  const crashes = useGame((s) => s.crashes);
  return Object.fromEntries(
    instances.map((instance, at): [string, Phase] => [
      instance.id,
      derivePhase({
        preparing: instance.id in installs,
        launching: instance.id in launching,
        crashed: instance.id in crashes,
        status: statuses[at],
      }),
    ]),
  );
}

/** Welten und Server aller Instanzen. Erst mit `enabled`, denn die Weltenliste liest jede Welt vom Datenträger. */
function useTargetItems(instances: Instance[], enabled: boolean, actions: InstanceActions): PaletteItem[] {
  const worlds = useQueries({ queries: instances.map((instance) => ({ ...worldsQuery(instance.id), enabled })) });
  const servers = useQueries({
    queries: instances.map((instance) => ({ queryKey: worldKeys.servers(instance.id), queryFn: () => api.serverList(instance.id), enabled })),
  });
  // Derselbe Schlüssel wie `useWorldQuickPlay`; gefragt nur für Instanzen mit Welten.
  const quickPlay = useQueries({
    queries: instances.map((instance, at) => ({
      queryKey: worldKeys.quickPlay(instance.id, instance.minecraftVersion),
      queryFn: () => api.worldQuickPlaySupported(instance.id),
      enabled: enabled && !!worlds[at].data?.length,
      staleTime: Infinity,
      retry: false,
    })),
  });
  const addresses = servers.flatMap((list) => list.data?.map((server) => server.address) ?? []);
  const shared = (address: string) => addresses.indexOf(address) !== addresses.lastIndexOf(address);
  return instances.flatMap((instance, at) => [
    ...(worlds[at].data ?? []).map((world) => worldItem(instance, world, quickPlay[at].data !== false, actions)),
    ...(servers[at].data ?? []).map((server) => serverItem(instance, server, shared(server.address), actions)),
  ]);
}

/** Warum eine Suche nach Updates gerade nicht startet; sonst undefined. */
function updateBlockedReason(searching: boolean, installing: boolean) {
  if (installing) return t("palette.updateBusy");
  return searching ? t("components.update.searching") : undefined;
}

/**
 * Alles, was die Suche findet, aus den bestehenden Hooks und Speichern. Nur in der geöffneten Suche einhängen: die
 * Abfragen aller Instanzen laufen nur, solange sie offen ist. `play` und `addSkin` gehören einer Komponente, die das
 * Schließen überlebt. `withTargets`: auch Welten und Server laden.
 */
export function usePaletteCommands({ play, addSkin, withTargets }: {
  play: InstanceActions["play"]; addSkin: () => void; withTargets: boolean;
}): PaletteItem[] {
  const navigate = useNavigate();
  const instances = [...(useInstances().data ?? [])].sort(byRecent);
  const phases = useInstancePhases(instances);
  const blockerOf = useInstanceBlockers();
  const update = useAppUpdate();
  const installingUpdate = useUpdateRun((s) => s.phase !== "idle");
  const motion = useSettings((s) => s.motion);
  const textSize = useSettings((s) => s.textSize);
  const systemReducesMotion = useReducedMotion();
  const night = useNight();

  const actions: InstanceActions = {
    phaseOf: (instanceId) => phases[instanceId] ?? "loading",
    blockerOf,
    open: (instance, tab) => navigate(instanceUrl(instance.id, tab)),
    play,
    stop: askStop,
  };
  const targets = useTargetItems(instances, withTargets, actions);
  const checkForUpdates = () => {
    void update.refetch();
    navigate(settingsUrl("about"));
  };

  return [
    ...instances.map((instance) => instanceItem(instance, actions)),
    ...targets,
    ...actionItems({
      go: navigate,
      night,
      addSkin,
      checkForUpdates,
      updateBlockedReason: updateBlockedReason(update.isFetching, installingUpdate),
      motion,
      systemReducesMotion,
      textSize,
    }),
    ...areaItems(navigate),
    ...settingItems(navigate),
  ];
}
