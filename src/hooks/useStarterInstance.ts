import { useState } from "react";
import { toast } from "sonner";
import { t } from "@/i18n";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { uniqueName } from "@/lib/names";
import type { Instance, ModLoader } from "@/lib/types";
import { furnish } from "@/pages/newInstance/createOwn";
import type { Landscape } from "@/stage/landscapes";
import { useCreateInstance, useInstances, useVersions } from "./useInstances";
import { usePlay } from "./usePlay";

/** Sodium in Modrinth: Das Onboarding legt „Schneller spielen“ (Fabric mit Sodium) um diesen Mod herum an. */
const SODIUM_PROJECT_ID = "AANobbMI";

/**
 * Die Instanzen, mit denen das Onboarding startet: Vanilla mit der neuesten Version oder „Schneller spielen“ (Fabric mit Sodium).
 * Beide legen die Instanz mit der Landschaft an, die das Onboarding gezeigt hat, und starten sie gleich; `busy` gilt, bis das Anlegen fertig ist.
 * Sodium kommt als sichtbarer Vorgang an der Instanz dazu: Bis dahin ist sie nicht bereit, und gespielt wird erst danach.
 */
export function useStarterInstance() {
  const versions = useVersions();
  const instances = useInstances();
  const create = useCreateInstance();
  const play = usePlay();
  const [busy, setBusy] = useState(false);
  const releases = versions.data?.filter((v) => v.type === "release").map((v) => v.id) ?? [];

  /** `build` liefert `null`, wenn es nichts zu spielen gibt (abgebrochen oder unvollständig, gemeldet ist das dann schon). */
  async function createAndPlay(build: () => Promise<Instance | null>) {
    setBusy(true);
    try {
      const instance = await build();
      if (instance) void play(instance);
    } catch (err) {
      toast.error(t("components.onboarding.goFailed"), { description: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  const newInstance = (name: string, minecraftVersion: string, loader: ModLoader, landscape: Landscape) =>
    create.mutateAsync({ name: uniqueName(name, instances.data?.map((i) => i.name) ?? []), minecraftVersion, loader, loaderVersion: null, memoryMb: null, landscape });

  const vanilla = (landscape: Landscape) => createAndPlay(() => newInstance(t("components.newInstance.defaultName.vanilla"), releases[0], "vanilla", landscape));

  /** Neueste Minecraft-Version, für die es Sodium schon gibt; Release-Versionen von Sodium bevorzugt. */
  async function fabricWithSodium(landscape: Landscape) {
    const sodium = await api.modrinthVersions(SODIUM_PROJECT_ID, null, "fabric");
    const ranked = [...sodium.filter((v) => v.version_type === "release"), ...sodium];
    const minecraftVersion = releases.find((r) => ranked.some((v) => v.game_versions.includes(r)));
    const version = ranked.find((v) => minecraftVersion && v.game_versions.includes(minecraftVersion));
    if (!minecraftVersion || !version) throw new Error(t("components.onboarding.noSodium"));
    const instance = await newInstance(t("components.newInstance.defaultName.modded"), minecraftVersion, "fabric", landscape);
    const furnished = await furnish(instance, {
      landscape, target: `starter:${instance.id}`, nameOf: () => "Sodium",
      contents: [{ projectId: SODIUM_PROJECT_ID, versionId: version.id, kind: "mod" }],
    });
    return furnished && !furnished.incomplete ? furnished.instance : null;
  }

  return { busy, ready: releases.length > 0, vanilla, faster: (landscape: Landscape) => createAndPlay(() => fabricWithSodium(landscape)) };
}
