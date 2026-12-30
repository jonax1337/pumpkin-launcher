import { t } from "@/i18n";
import type { CatalogHit, CatalogType, ContentVersion } from "@/lib/content-types";
import { modLoadersFor } from "@/lib/mods";
import { ALL_LOADERS, LOADER_LABELS, type Instance, type ModLoader } from "@/lib/types";
import { misfitOf, type Misfit } from "./catalogModel";
import { loaderFor } from "./fit";
import { listed } from "./labels";
import { accepts, type Target } from "./targets";

const MOD_LOADERS = ALL_LOADERS.filter((loader) => loader !== "vanilla");
const loaderNames = (loaders: string[]) => MOD_LOADERS.filter((loader) => loaders.includes(loader)).map((loader: ModLoader) => LOADER_LABELS[loader]);

function misfitText(misfit: Misfit, mc: string): string {
  switch (misfit.type) {
    case "needsLoader":
      return t("discover.reason.needsLoader");
    case "loaders": {
      const names = loaderNames(misfit.loaders);
      return names.length ? t("discover.reason.onlyFor", { what: listed(names) }) : t("discover.reason.notFor", { version: mc });
    }
    case "only":
      return t("discover.reason.onlyFor", { what: misfit.version });
    case "from":
      return t("discover.reason.from", { version: misfit.version });
    case "until":
      return t("discover.reason.until", { version: misfit.version });
    case "notFor":
      return t("discover.reason.notFor", { version: misfit.version });
  }
}

/** Warum ein Projekt mit diesen Versionen nicht in die Instanz passt; `null`, wenn es passt. */
export function misfitReason(versions: ContentVersion[], instance: Instance, type: CatalogType): string | null {
  if (!accepts(instance, type)) return t("discover.reason.needsLoader");
  const misfit = misfitOf(versions, { mc: instance.minecraftVersion, loader: loaderFor(instance, type) });
  return misfit && misfitText(misfit, instance.minecraftVersion);
}

/**
 * Derselbe Grund aus dem Treffer allein, ohne je Zeile alle Versionen zu laden: Modrinth nennt die Loader bei den Kategorien,
 * über die Minecraft-Version sagt ein Treffer nichts.
 */
export function hitReason({ source, categories }: CatalogHit, { instance, world }: Target, type: CatalogType): string {
  if (!accepts(instance, type)) return t("discover.reason.needsLoader");
  if (type === "datapack" && world === null) return t("discover.reason.noWorld");
  const wrongLoader = type === "mod" && source === "modrinth" && !modLoadersFor(instance.loader).some((loader) => categories.includes(loader));
  return misfitText(wrongLoader ? { type: "loaders", loaders: categories } : { type: "notFor", version: instance.minecraftVersion }, instance.minecraftVersion);
}
