import { useDebounced } from "@/hooks/useDebounced";
import { useLoaderVersions, useVersions } from "@/hooks/useInstances";
import { useI18n } from "@/i18n";
import { loaderLine } from "@/components/common";
import { BackendError } from "@/lib/errors";
import { LOADER_LABELS, type ModLoader } from "@/lib/types";
import { LANDSCAPES, type Landscape } from "@/stage/landscapes";
import { STARTERS, STEPS, usableLoader, type LoaderState, type Step } from "./ownPlan";
import { useStarters } from "./useStarters";
import type { WayContext } from "./way";

/** Reihenfolge der Auswahl, „Ohne Loader“ zuletzt. */
export const LOADER_CHOICES: readonly ModLoader[] = ["fabric", "neoforge", "forge", "quilt", "vanilla"];

/** Kein Loader für diese Version: Das Backend sagt es mit einer leeren Liste oder, vor seiner ältesten, mit diesem Fehler. */
const isUnsupported = (error: unknown) => error instanceof BackendError && error.key === "errors.game.loaderUnsupportedMinecraft";

const stateOfQuery = ({ data, error, fetchStatus }: ReturnType<typeof useLoaderVersions>): LoaderState => {
  if (data) return data.length ? "ready" : "missing";
  if (error) return isUnsupported(error) ? "missing" : "unreachable";
  return fetchStatus === "paused" ? "unreachable" : "loading";
};

/** Die Loader zur Version. Gefragt wird nur nach dem gewünschten; nach allen mit `all` und wenn es ihn nicht gibt. */
function useLoaders(version: string, wanted: ModLoader, all: boolean) {
  const wantedMissing = stateOfQuery(useLoaderVersions(wanted, version)) === "missing";
  const versionFor = (loader: ModLoader) => (all || wantedMissing || loader === wanted ? version : "");
  const queries = {
    fabric: useLoaderVersions("fabric", versionFor("fabric")),
    neoforge: useLoaderVersions("neoforge", versionFor("neoforge")),
    forge: useLoaderVersions("forge", versionFor("forge")),
    quilt: useLoaderVersions("quilt", versionFor("quilt")),
  };
  return {
    stateOf: (loader: ModLoader): LoaderState => (loader === "vanilla" ? "ready" : stateOfQuery(queries[loader])),
    buildsOf: (loader: ModLoader) => (loader === "vanilla" ? [] : (queries[loader].data ?? [])),
    /** Warum es den Loader nicht gibt, wenn das Backend es sagt. */
    reasonFor: (loader: ModLoader) => (loader === "vanilla" ? undefined : queries[loader].error?.message),
    retry: (loader: ModLoader) => loader !== "vanilla" && void queries[loader].refetch(),
  };
}

/**
 * Was „Selbst bauen“ gerade anlegen würde, aus der Adresse gelesen. Gibt es Loader oder Startpaket für die Version nicht, tritt ein
 * Ersatz an ihre Stelle und `notes` sagt es.
 */
export function useOwnPlan({ params, fresh }: WayContext, active: boolean) {
  const { t } = useI18n();
  const stepIndex = Math.max(0, STEPS.findIndex(({ id }) => id === params.get("step")));
  const step: Step = STEPS[stepIndex].id;
  const seen = Math.min(STEPS.length - 1, Math.max(stepIndex, Number(params.get("seen")) || 0));

  const versions = useVersions();
  const releases = versions.data?.filter(({ type }) => type === "release") ?? [];
  const chosenVersion = versions.data?.find(({ id }) => id === params.get("version"));
  const version = (chosenVersion ?? releases[0])?.id ?? "";

  const wantedLoader = LOADER_CHOICES.find((loader) => loader === params.get("loader")) ?? "fabric";
  const loaders = useLoaders(version, wantedLoader, step === "loader");
  const loader = usableLoader(wantedLoader, loaders.stateOf);
  const builds = loaders.buildsOf(loader);
  const build = builds.find((b) => b.version === params.get("build"))?.version ?? null;
  const newestBuild = (builds.find(({ stable }) => stable) ?? builds[0])?.version ?? "";

  const wantedStarter = STARTERS.find(({ id }) => id === params.get("mods"))?.id ?? "speed";
  // Wer Versionen mit den Pfeiltasten durchgeht, soll nicht für jede bei Modrinth nachfragen.
  const settledVersion = useDebounced(version);
  const starters = useStarters({ version: active ? settledVersion : "", loader, wanted: wantedStarter, all: step === "mods" });
  const startersCurrent = settledVersion === version && starters.state !== "loading";

  const target = loaderLine({ loader, minecraftVersion: version });
  const starterReplaced = loader !== "vanilla" && startersCurrent && starters.state === "ready" && starters.chosen !== wantedStarter;
  const notes: string[] = [];
  if (loader !== wantedLoader) {
    const wanted = LOADER_LABELS[wantedLoader];
    notes.push(loader === "vanilla" ? t("create.loader.replacedByNone", { wanted, version }) : t("create.loader.replaced", { wanted, version, loader: LOADER_LABELS[loader] }));
  }
  if (starterReplaced && starters.chosen !== "none")
    notes.push(t("create.starter.replaced", { wanted: t(`create.starter.${wantedStarter}`), target, starter: t(`create.starter.${starters.chosen}`) }));
  else if (starterReplaced && (step === "minecraft" || step === "mods")) notes.push(t("create.starter.noneFor", { target }));

  const landscape: Landscape = LANDSCAPES.find((id) => id === params.get("landscape")) ?? fresh[0];
  return {
    step, seen, versions, releases, version, loaders, loader, builds, build, newestBuild, starters, target, notes, landscape,
    memoryMb: Number(params.get("memory")) || null,
    previews: params.has("previews"),
    /** Ob es Loader und Startpaket gibt, steht noch nicht fest. */
    open: !version || loaders.stateOf(loader) !== "ready" || (loader !== "vanilla" && !startersCurrent),
  };
}

export type OwnPlan = ReturnType<typeof useOwnPlan>;
