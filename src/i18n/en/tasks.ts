import { tasks as deTasks } from "../de/tasks.ts";

/** Gleiche Schlüssel wie das deutsche Wörterbuch; tsc erzwingt die Vollständigkeit. */
export const tasks: typeof deTasks = {
  "tasks.waiting": "Waiting for the other one to finish",
  "tasks.failed": "Failed",
  "tasks.manual.step.one": "Download one file from CurseForge yourself",
  "tasks.manual.step.other": "Download {count} files from CurseForge yourself",
  "tasks.manual.openPage": "Open page",
  "tasks.manual.reopen": "Open the page again",
  "tasks.manual.waiting": "Waiting for the download",
  "tasks.manual.here": "Here",
  "tasks.manual.dropped": "Downloads for {name} cancelled",
};
