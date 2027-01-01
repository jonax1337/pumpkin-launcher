import { showShortcuts } from "@/components/ShortcutsDialog";
import { t, type TKey } from "@/i18n";
import type { IconName } from "@/ui";
import { api } from "@/lib/api";
import { newInstanceUrl } from "@/lib/routes";
import { toastError } from "@/lib/toast";
import { TEXT_SIZES } from "@/pages/settings/areas";
import { startMsLogin } from "@/store/accountUi";
import { useSettings, type TextSize } from "@/store/settings";
import type { PaletteItem } from "./paletteModel";

interface ActionEnvironment {
  go: (to: string) => void;
  night: boolean;
  addSkin: () => void;
  checkForUpdates: () => void;
  /** Warum die Suche nach Updates gerade nicht startet (Suche oder Installation läuft); sonst undefined. */
  updateBlockedReason: string | undefined;
  motion: boolean;
  /** Das System wünscht weniger Bewegung: der Schalter der Einstellungen ist dann gesperrt, also auch der Befehl. */
  systemReducesMotion: boolean;
  textSize: TextSize;
}

/** Ein Befehl: Name, Verb und Suchbegriffe; `blocked` ist der Grund, warum er gerade nichts tut. */
function action(
  id: string,
  icon: IconName,
  { name, verb, kw, run, blocked }: { name: TKey; verb: TKey; kw: TKey; run: () => void; blocked?: string },
): PaletteItem {
  return {
    id: `action:${id}`,
    group: "actions",
    name: t(name),
    detail: blocked,
    keywords: t(kw).split(/\s+/),
    art: { icon },
    first: blocked ? undefined : { verb: t(verb), run },
  };
}

function motionItem({ motion, systemReducesMotion }: ActionEnvironment) {
  return action("motion", "flash", {
    name: motion ? "palette.motionOff" : "palette.motionOn",
    verb: "palette.verb.toggle",
    kw: "palette.kw.motion",
    blocked: systemReducesMotion ? t("palette.motionReduced") : undefined,
    run: () => useSettings.getState().set({ motion: !motion }),
  });
}

/** Schaltet die Textgröße eine Stufe weiter; die zweite Zeile sagt, wohin. */
function textSizeItem({ textSize }: ActionEnvironment): PaletteItem {
  const at = TEXT_SIZES.findIndex((size) => size.value === textSize);
  const next = TEXT_SIZES[(at + 1) % TEXT_SIZES.length];
  const item = action("textSize", "settings", {
    name: "palette.textSize",
    verb: "palette.verb.toggle",
    kw: "palette.kw.textSize",
    run: () => useSettings.getState().set({ textSize: next.value }),
  });
  return { ...item, detail: t("palette.textSizeChange", { from: t(TEXT_SIZES[at].label), to: t(next.label) }) };
}

export function actionItems(env: ActionEnvironment): PaletteItem[] {
  const { go, night } = env;
  return [
    action("newInstance", "plus", { name: "palette.newInstance", verb: "palette.verb.create", kw: "palette.kw.newInstance", run: () => go(newInstanceUrl()) }),
    action("import", "import", { name: "palette.import", verb: "palette.verb.import", kw: "palette.kw.import", run: () => go(newInstanceUrl({ type: "import" })) }),
    action("theme", night ? "sun" : "moon", {
      name: night ? "palette.themeDay" : "palette.themeNight",
      verb: "palette.verb.toggle",
      kw: "palette.kw.theme",
      run: () => useSettings.getState().set({ theme: night ? "day" : "night" }),
    }),
    action("msLogin", "microsoft", { name: "palette.msLogin", verb: "palette.verb.signIn", kw: "palette.kw.msLogin", run: () => void startMsLogin() }),
    action("addSkin", "skins", { name: "palette.addSkin", verb: "common.add", kw: "palette.kw.addSkin", run: env.addSkin }),
    action("checkUpdates", "refresh", {
      name: "palette.checkUpdates",
      verb: "palette.verb.search",
      kw: "palette.kw.checkUpdates",
      blocked: env.updateBlockedReason,
      run: env.checkForUpdates,
    }),
    action("openInstancesFolder", "folder", {
      name: "palette.openInstancesFolder",
      verb: "common.open",
      kw: "palette.kw.openInstancesFolder",
      run: () => void api.storageOpenInstancesDir().catch(toastError),
    }),
    action("openDataFolder", "folder", {
      name: "palette.openDataFolder",
      verb: "common.open",
      kw: "palette.kw.openDataFolder",
      run: () => void api.storageOpenDir().catch(toastError),
    }),
    action("shortcuts", "keyboard", { name: "palette.showShortcuts", verb: "palette.verb.view", kw: "palette.kw.shortcuts", run: showShortcuts }),
    motionItem(env),
    textSizeItem(env),
  ];
}
