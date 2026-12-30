import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { t } from "@/i18n";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { uniqueName } from "@/lib/names";
import type { Instance, ModLoader } from "@/lib/types";
import type { Landscape } from "@/stage/landscapes";
import { giveLandscape } from "./giveLandscape";
import { useCreateInstance, useInstances, useVersions } from "./useInstances";
import { usePlay } from "./usePlay";

/** Sodium in Modrinth: Das Onboarding legt „Schneller spielen“ (Fabric mit Sodium) um diesen Mod herum an. */
const SODIUM_PROJECT_ID = "AANobbMI";

/**
 * Die Instanzen, mit denen das Onboarding startet: Vanilla mit der neuesten Version oder „Schneller spielen“ (Fabric mit Sodium).
 * Beide legen die Instanz mit der Landschaft an, die das Onboarding gezeigt hat, und starten sie gleich; `busy` gilt, bis das Anlegen fertig ist.
 */
export function useStarterInstance() {
  const versions = useVersions();
  const instances = useInstances();
  const create = useCreateInstance();
  const play = usePlay();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const releases = versions.data?.filter((v) => v.type === "release").map((v) => v.id) ?? [];

  async function createAndPlay(build: () => Promise<Instance>) {
    setBusy(true);
    try {
      void play(await build());
    } catch (err) {
      toast.error(t("components.onboarding.goFailed"), { description: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function newInstance(name: string, minecraftVersion: string, loader: ModLoader, landscape: Landscape) {
    const instance = await create.mutateAsync({ name: uniqueName(name, instances.data?.map((i) => i.name) ?? []), minecraftVersion, loader, loaderVersion: null, memoryMb: null });
    return giveLandscape(qc, instance, landscape);
  }

  const vanilla = (landscape: Landscape) => createAndPlay(() => newInstance(t("components.newInstance.defaultName.vanilla"), releases[0], "vanilla", landscape));

  /** Neueste Minecraft-Version, für die es Sodium schon gibt; Release-Versionen von Sodium bevorzugt. */
  async function fabricWithSodium(landscape: Landscape) {
    const sodium = await api.modrinthVersions(SODIUM_PROJECT_ID, null, "fabric");
    const ranked = [...sodium.filter((v) => v.version_type === "release"), ...sodium];
    const minecraftVersion = releases.find((r) => ranked.some((v) => v.game_versions.includes(r)));
    const version = ranked.find((v) => minecraftVersion && v.game_versions.includes(minecraftVersion));
    if (!minecraftVersion || !version) throw new Error(t("components.onboarding.noSodium"));
    const instance = await newInstance(t("components.newInstance.defaultName.modded"), minecraftVersion, "fabric", landscape);
    return api.modrinthInstallMod(instance.id, version.id, crypto.randomUUID());
  }

  return { busy, ready: releases.length > 0, vanilla, faster: (landscape: Landscape) => createAndPlay(() => fabricWithSodium(landscape)) };
}
