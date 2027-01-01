import { useLoaderVersions } from "@/hooks/useInstances";
import { useI18n, type TKey } from "@/i18n";
import { LOADER_LABELS, type LoaderVersion, type ModLoader } from "@/lib/types";

/** Reihenfolge der Auswahl; „ohne Loader“ steht zuletzt. */
export const LOADER_CHOICES: ModLoader[] = ["fabric", "neoforge", "forge", "quilt", "vanilla"];

export const LOADER_TEXTS: Record<ModLoader, TKey> = {
  fabric: "instanceSettings.loader.text.fabric",
  neoforge: "instanceSettings.loader.text.neoforge",
  forge: "instanceSettings.loader.text.forge",
  quilt: "instanceSettings.loader.text.quilt",
  vanilla: "instanceSettings.loader.text.vanilla",
};

/** Versionen jedes Loaders für eine Spielversion. */
export function useLoaderBuilds(minecraftVersion: string) {
  return {
    fabric: useLoaderVersions("fabric", minecraftVersion),
    neoforge: useLoaderVersions("neoforge", minecraftVersion),
    forge: useLoaderVersions("forge", minecraftVersion),
    quilt: useLoaderVersions("quilt", minecraftVersion),
  };
}

type LoaderBuilds = ReturnType<typeof useLoaderBuilds>;

/** Die Version, die „neueste“ meint: die neueste stabile, sonst die neueste überhaupt. */
export const newestBuild = (versions: LoaderVersion[] = []) => (versions.find((v) => v.stable) ?? versions[0])?.version ?? null;

/** Warum ein Loader für diese Spielversion nicht geht; null = wählbar. */
export function useLoaderProblem(builds: LoaderBuilds, minecraftVersion: string) {
  const { t } = useI18n();
  return (loader: ModLoader) => {
    if (loader === "vanilla") return null;
    const { error, data } = builds[loader];
    const values = { loader: LOADER_LABELS[loader], version: minecraftVersion };
    if (error) return t("components.loader.unreachable", values);
    return data?.length === 0 ? t("components.loader.notYetFor", values) : null;
  };
}

/** Womit der Knopf und die Kopie das Ziel benennen: den Teil, der sich ändert. */
export function useGoalName() {
  const { t } = useI18n();
  return (from: { minecraftVersion: string; loader: ModLoader }, to: { minecraftVersion: string; loader: ModLoader; loaderVersion: string | null }) => {
    if (to.minecraftVersion !== from.minecraftVersion) return to.minecraftVersion;
    if (to.loader !== from.loader) return to.loader === "vanilla" ? t("instanceSettings.loader.pure") : LOADER_LABELS[to.loader];
    return [LOADER_LABELS[to.loader], to.loaderVersion].filter(Boolean).join(" ");
  };
}
