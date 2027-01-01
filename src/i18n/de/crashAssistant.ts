import type { Dict } from "../types.ts";

/** Wörter des Absturzassistenten (components/crash); die Titel und Texte folgen den Kennungen der Befunde aus dem Backend. */
export const crashAssistant = {
  "crashAssistant.heading": "Was ist passiert?",
  "crashAssistant.loadFailed": "Die Analyse des Absturzes ist fehlgeschlagen.",
  "crashAssistant.report": "Protokoll ansehen",
  "crashAssistant.spot": "Zur Stelle",
  "crashAssistant.spotAria": "Zur Stelle im Protokoll",
  "crashAssistant.more.one": "{n} weiterer Befund",
  "crashAssistant.more.other": "{n} weitere Befunde",
  "crashAssistant.exitCode": "Exit-Code {code}",
  "crashAssistant.severity.error": "Ursache gefunden",
  "crashAssistant.severity.warning": "Wahrscheinlich",
  "crashAssistant.severity.info": "Hinweis",

  "crashAssistant.outOfMemory.title": "Zu wenig Arbeitsspeicher",
  "crashAssistant.outOfMemory.body": "Der Speicher des Spiels war voll, eingestellt sind {current}.",
  "crashAssistant.outOfMemoryAtLimit.body":
    "Mehr als {limit} gibt dieser PC nicht her, eingestellt sind {current}. Entferne Mods, senke die Sichtweite oder schließe andere Programme.",
  "crashAssistant.javaVersion.title": "Falsche Java-Version",
  "crashAssistant.javaVersion.body": "Gebraucht wird Java {javaMajor} oder neuer. Ein eigener Java-Pfad überstimmt die Wahl des Launchers.",
  "crashAssistant.javaVersionUnknown.body": "Gebraucht wird ein neueres Java. Ein eigener Java-Pfad überstimmt die Wahl des Launchers.",
  "crashAssistant.missingDependency.title": "Eine Mod fehlt",
  "crashAssistant.missingDependency.body": "Es fehlt: {dependencies}. Füge sie hinzu oder schalte die Mod aus, die sie braucht.",
  "crashAssistant.mixinFailure.title": "Eine Mod passt nicht zum Spiel",
  "crashAssistant.mixinFailure.body": "Sie konnte sich nicht in Minecraft einhängen. Aktualisiere sie oder schalte sie aus.",
  "crashAssistant.duplicateMods.title": "Eine Mod ist doppelt da",
  "crashAssistant.duplicateMods.body": "Dieselbe Mod liegt in zwei Dateien. Schalte eine davon aus.",
  "crashAssistant.graphicsDriver.title": "Grafiktreiber ohne OpenGL",
  "crashAssistant.graphicsDriver.body":
    "Aktualisiere den Treiber deiner Grafikkarte. Über Remote-Desktop oder in einer virtuellen Maschine startet Minecraft oft gar nicht.",
  "crashAssistant.portInUse.title": "Netzwerk-Port belegt",
  "crashAssistant.portInUse.body": "Ein anderes Programm nutzt ihn schon, oft ein zweites Minecraft oder ein Server. Schließe es oder wähle einen anderen Port.",
  "crashAssistant.gameFiles.title": "Spieldateien beschädigt",
  "crashAssistant.gameFiles.body": "Eine Datei von Minecraft oder seinen Bibliotheken lässt sich nicht lesen. Reparieren lädt sie neu, Welten und Mods bleiben.",
  "crashAssistant.suspectMods.title": "Verdacht auf eine Mod",
  "crashAssistant.suspectMods.body": "In Frage kommen {mods}. Schalte sie nacheinander aus und probiere es erneut.",

  "crashAssistant.start.memory": "Mit {memory} starten",
  "crashAssistant.start.java": "Mit passendem Java starten",
  "crashAssistant.start.repair": "Reparieren und starten",

  "crashAssistant.action.raiseMemory": "Auf {memory} erhöhen",
  "crashAssistant.action.useManagedJava": "Eigenes Java entfernen",
  "crashAssistant.action.installDependency": "„{query}“ suchen",
  "crashAssistant.action.disableMod": "{name} ausschalten",
  "crashAssistant.action.openUrl": "Hilfeseite öffnen",
  "crashAssistant.action.reinstallGameFiles": "Spieldateien reparieren",

  "crashAssistant.done.raiseMemory": "Arbeitsspeicher auf {memory} gesetzt",
  "crashAssistant.done.useManagedJava": "Eigener Java-Pfad entfernt",
  "crashAssistant.done.disableMod": "{name} ausgeschaltet",
  "crashAssistant.modGone": "Diese Mod ist nicht mehr in der Instanz.",
} satisfies Dict;
