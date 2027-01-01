import { tasks as deTasks } from "../de/tasks.ts";

/** Gleiche Schlüssel wie das deutsche Wörterbuch; tsc erzwingt die Vollständigkeit. */
export const tasks: typeof deTasks = {
  "tasks.waiting": "Waiting",
  "tasks.next": "Up next",
  "tasks.failed": "Failed",
  "tasks.installFailed": "Installation failed",
  "tasks.launchFailed": "Start failed",
  "tasks.failedAria": "{count} failed",
  "tasks.gamesAria.one": "1 game running",
  "tasks.gamesAria.other": "{count} games running",
  "tasks.manual.step.one": "Download one file from CurseForge yourself",
  "tasks.manual.step.other": "Download {count} files from CurseForge yourself",
  "tasks.manual.openPage": "Open page",
  "tasks.manual.reopen": "Open the page again",
  "tasks.manual.waiting": "Waiting for the download",
  "tasks.manual.here": "Here",
  "tasks.manual.dropped": "Downloads for {name} cancelled",
};
