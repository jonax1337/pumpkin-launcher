import type { Dict } from "../types.ts";

/** Start-Umgebung: Umgebungsvariablen, Wrapper und Befehle vor dem Start und nach dem Ende (Instanz und Launcher). */
export const launchSettings = {
  "launchSettings.section": "Start-Umgebung",

  "launchSettings.presets.label": "Vorgaben",
  "launchSettings.presets.hint": "Ein Klick trägt Wrapper oder Variablen ein, ein zweiter nimmt sie wieder heraus. Das Programm muss installiert sein.",
  "launchSettings.preset.gamemode": "GameMode",
  "launchSettings.preset.mangohud": "MangoHud",
  "launchSettings.preset.nvidia": "NVIDIA-Grafikkarte",
  "launchSettings.preset.amd": "AMD-Grafikkarte",

  "launchSettings.env.label": "Umgebungsvariablen",
  "launchSettings.env.name": "Name der Variable",
  "launchSettings.env.value": "Wert der Variable",
  "launchSettings.env.remove": "Variable {name} entfernen",
  "launchSettings.env.removeEmpty": "Leere Variable entfernen",
  "launchSettings.env.add": "Variable hinzufügen",

  "launchSettings.wrapper.label": "Wrapper-Befehl",

  "launchSettings.preLaunch.label": "Befehl vor dem Start",
  "launchSettings.postExit.label": "Befehl nach dem Ende",
  "launchSettings.hooks.variables": "Die Befehle kennen PUMPKIN_INSTANCE_ID, PUMPKIN_INSTANCE_NAME, PUMPKIN_GAME_DIR, PUMPKIN_MC_VERSION und PUMPKIN_LOADER, der Befehl nach dem Ende auch PUMPKIN_EXIT_CODE.",
} satisfies Dict;
