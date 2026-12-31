import { crashAssistant as deCrashAssistant } from "../de/crashAssistant.ts";

/** Gleiche Schlüssel wie das deutsche Wörterbuch; tsc erzwingt die Vollständigkeit. */
export const crashAssistant: typeof deCrashAssistant = {
  "crashAssistant.heading": "What happened?",
  "crashAssistant.loadFailed": "Analyzing the crash failed.",
  "crashAssistant.report": "View log",
  "crashAssistant.spot": "Show line",
  "crashAssistant.spotAria": "Show this line in the log",
  "crashAssistant.more.one": "{n} more finding",
  "crashAssistant.more.other": "{n} more findings",
  "crashAssistant.exitCode": "Exit code {code}",
  "crashAssistant.severity.error": "Cause found",
  "crashAssistant.severity.warning": "Probable",
  "crashAssistant.severity.info": "Note",

  "crashAssistant.outOfMemory.title": "Not enough memory",
  "crashAssistant.outOfMemory.body": "The game’s memory was full, it is set to {current}.",
  "crashAssistant.outOfMemoryAtLimit.body":
    "This PC has no more than {limit} to give, and it is set to {current}. Remove mods, lower the render distance or close other programs.",
  "crashAssistant.javaVersion.title": "Wrong Java version",
  "crashAssistant.javaVersion.body": "Java {javaMajor} or newer is needed. A custom Java path overrides the launcher’s choice.",
  "crashAssistant.javaVersionUnknown.body": "A newer Java is needed. A custom Java path overrides the launcher’s choice.",
  "crashAssistant.missingDependency.title": "A mod is missing",
  "crashAssistant.missingDependency.body": "Missing: {dependencies}. Add it, or turn off the mod that needs it.",
  "crashAssistant.mixinFailure.title": "A mod does not fit the game",
  "crashAssistant.mixinFailure.body": "It could not hook into Minecraft. Update it or turn it off.",
  "crashAssistant.duplicateMods.title": "A mod is there twice",
  "crashAssistant.duplicateMods.body": "The same mod sits in two files. Turn one of them off.",
  "crashAssistant.graphicsDriver.title": "Graphics driver without OpenGL",
  "crashAssistant.graphicsDriver.body": "Update your graphics card driver. Over Remote Desktop or in a virtual machine Minecraft often does not start at all.",
  "crashAssistant.portInUse.title": "Network port in use",
  "crashAssistant.portInUse.body": "Another program already uses it, often a second Minecraft or a server. Close it or pick another port.",
  "crashAssistant.gameFiles.title": "Game files are damaged",
  "crashAssistant.gameFiles.body": "A file of Minecraft or its libraries cannot be read. Repairing downloads it again, worlds and mods stay.",
  "crashAssistant.suspectMods.title": "A mod is suspected",
  "crashAssistant.suspectMods.body": "Candidates: {mods}. Turn them off one at a time and try again.",

  "crashAssistant.start.memory": "Play with {memory}",
  "crashAssistant.start.java": "Play with the right Java",
  "crashAssistant.start.repair": "Repair and play",

  "crashAssistant.action.raiseMemory": "Raise to {memory}",
  "crashAssistant.action.useManagedJava": "Remove custom Java",
  "crashAssistant.action.installDependency": "Find “{query}”",
  "crashAssistant.action.disableMod": "Turn off {name}",
  "crashAssistant.action.openUrl": "Open help page",
  "crashAssistant.action.reinstallGameFiles": "Repair game files",

  "crashAssistant.done.raiseMemory": "Memory set to {memory}",
  "crashAssistant.done.useManagedJava": "Custom Java path removed",
  "crashAssistant.done.disableMod": "{name} turned off",
  "crashAssistant.modGone": "This mod is no longer in the instance.",
};
