import { de } from "./de.ts";
import { common } from "./en/common.ts";
import { components } from "./en/components.ts";
import { crashAssistant } from "./en/crashAssistant.ts";
import { deepLinks } from "./en/deepLinks.ts";
import { detail } from "./en/detail.ts";
import { errors } from "./en/errors.ts";
import { format } from "./en/format.ts";
import { hooks } from "./en/hooks.ts";
import { launchSettings } from "./en/launchSettings.ts";
import { modProfiles } from "./en/modProfiles.ts";
import { pages } from "./en/pages.ts";
import { palette } from "./en/palette.ts";
import { settings } from "./en/settings.ts";
import { ui } from "./en/ui.ts";
import { shell } from "./en/shell.ts";
import { home } from "./en/home.ts";
import { library } from "./en/library.ts";
import { create } from "./en/create.ts";
import { build } from "./en/build.ts";
import { worlds } from "./en/worlds.ts";
import { shots } from "./en/shots.ts";
import { log } from "./en/log.ts";
import { instanceSettings } from "./en/instanceSettings.ts";
import { discover } from "./en/discover.ts";
import { skins } from "./en/skins.ts";
import { accounts } from "./en/accounts.ts";
import { news } from "./en/news.ts";
import { welcome } from "./en/welcome.ts";
import { tasks } from "./en/tasks.ts";

/** Englisch muss exakt dieselben Schlüssel wie Deutsch definieren; der Typ erzwingt das beim Bauen. */
export const en: typeof de = {
  ...common, ...components, ...deepLinks, ...detail, ...errors, ...format,
  ...crashAssistant,
  ...hooks, ...launchSettings, ...modProfiles, ...pages, ...palette, ...settings, ...ui,
  ...shell, ...home, ...library, ...create, ...build, ...worlds, ...shots, ...log,
  ...instanceSettings, ...discover, ...skins, ...accounts, ...news, ...welcome, ...tasks,
};
