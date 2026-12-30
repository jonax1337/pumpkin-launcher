import type { Dict } from "../types.ts";

/** Aufgaben, Downloads von Hand und Links von außen. */
export const tasks = {
  "tasks.waiting": "Wartet, bis das andere fertig ist",
  "tasks.failed": "Fehlgeschlagen",
  "tasks.manual.step.one": "Eine Datei selbst bei CurseForge laden",
  "tasks.manual.step.other": "{count} Dateien selbst bei CurseForge laden",
  "tasks.manual.openPage": "Seite öffnen",
  "tasks.manual.reopen": "Seite noch einmal öffnen",
  "tasks.manual.waiting": "Wartet auf den Download",
  "tasks.manual.here": "Da",
  "tasks.manual.dropped": "Downloads für {name} abgebrochen",
} satisfies Dict;
