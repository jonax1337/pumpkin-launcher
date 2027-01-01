import { launchSettings as deLaunchSettings } from "../de/launchSettings.ts";

/** Gleiche Schlüssel wie das deutsche Wörterbuch; tsc erzwingt die Vollständigkeit. */
export const launchSettings: typeof deLaunchSettings = {
  "launchSettings.section": "Launch environment",

  "launchSettings.presets.label": "Presets",
  "launchSettings.presets.hint": "One click adds the wrapper or variables, a second click removes them again. The program must be installed.",
  "launchSettings.preset.gamemode": "GameMode",
  "launchSettings.preset.mangohud": "MangoHud",
  "launchSettings.preset.nvidia": "NVIDIA graphics card",
  "launchSettings.preset.amd": "AMD graphics card",

  "launchSettings.env.label": "Environment variables",
  "launchSettings.env.name": "Variable name",
  "launchSettings.env.value": "Variable value",
  "launchSettings.env.remove": "Remove variable {name}",
  "launchSettings.env.removeEmpty": "Remove empty variable",
  "launchSettings.env.add": "Add variable",

  "launchSettings.wrapper.label": "Wrapper command",

  "launchSettings.preLaunch.label": "Command before launch",
  "launchSettings.postExit.label": "Command after exit",
  "launchSettings.hooks.variables": "The commands see PUMPKIN_INSTANCE_ID, PUMPKIN_INSTANCE_NAME, PUMPKIN_GAME_DIR, PUMPKIN_MC_VERSION and PUMPKIN_LOADER; the command after exit also sees PUMPKIN_EXIT_CODE.",
};
