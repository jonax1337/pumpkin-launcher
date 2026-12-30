import type { Dict } from "./types.ts";
import { common } from "./de/common.ts";
import { components } from "./de/components.ts";
import { crashAssistant } from "./de/crashAssistant.ts";
import { deepLinks } from "./de/deepLinks.ts";
import { detail } from "./de/detail.ts";
import { errors } from "./de/errors.ts";
import { format } from "./de/format.ts";
import { hooks } from "./de/hooks.ts";
import { launchSettings } from "./de/launchSettings.ts";
import { modProfiles } from "./de/modProfiles.ts";
import { pages } from "./de/pages.ts";
import { palette } from "./de/palette.ts";
import { settings } from "./de/settings.ts";
import { ui } from "./de/ui.ts";
import { shell } from "./de/shell.ts";
import { home } from "./de/home.ts";
import { library } from "./de/library.ts";
import { create } from "./de/create.ts";
import { build } from "./de/build.ts";
import { worlds } from "./de/worlds.ts";
import { shots } from "./de/shots.ts";
import { log } from "./de/log.ts";
import { instanceSettings } from "./de/instanceSettings.ts";
import { discover } from "./de/discover.ts";
import { skins } from "./de/skins.ts";
import { accounts } from "./de/accounts.ts";
import { news } from "./de/news.ts";
import { welcome } from "./de/welcome.ts";
import { tasks } from "./de/tasks.ts";

/**
 * Deutsches Wörterbuch – Quelle der Wahrheit. Neue Namensräume hier anmelden.
 * Die Texte des Browser-Mocks (de/mock.ts) gehören nicht dazu: `mockWords.ts` lädt sie nur im Dev-Server.
 */
export const de = {
  ...common, ...components, ...deepLinks, ...detail, ...errors, ...format,
  ...crashAssistant,
  ...hooks, ...launchSettings, ...modProfiles, ...pages, ...palette, ...settings, ...ui,
  ...shell, ...home, ...library, ...create, ...build, ...worlds, ...shots, ...log,
  ...instanceSettings, ...discover, ...skins, ...accounts, ...news, ...welcome, ...tasks,
} satisfies Dict;
