import { projectOf } from "@/lib/mods";
import type { Instance, Mod, ModLoader } from "@/lib/types";

/** Modrinth-Projekt „Iris Shaders“: Ohne sie bleiben Shader in einer Instanz ohne Wirkung. */
export const IRIS_PROJECT_ID = "YL57xq9U";

/** Loader, für die der Launcher Iris anbietet; auf Forge und NeoForge laufen Shader über andere Mods (etwa Oculus), die er nicht anbietet. */
const IRIS_LOADERS: ModLoader[] = ["fabric", "quilt"];

export const irisSupported = ({ loader }: Pick<Instance, "loader">) => IRIS_LOADERS.includes(loader);

const isIris = (mod: Mod) =>
  // Bei CurseForge-Einträgen gibt nur der Name Auskunft.
  mod.kind === "mod" && (projectOf(mod) === IRIS_PROJECT_ID || (mod.source.type === "curseforge" && /iris/i.test(mod.name)));

/** Die Iris der Instanz, ob ein- oder ausgeschaltet. */
export const irisOf = (instance: Instance) => instance.mods.find(isIris);

/** Shader bleiben hier ohne Wirkung, bis Iris da und eingeschaltet ist. */
export const lacksIris = (instance: Instance) => irisSupported(instance) && !irisOf(instance)?.enabled;
