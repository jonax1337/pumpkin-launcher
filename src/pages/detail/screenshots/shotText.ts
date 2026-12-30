import { currentLanguage } from "@/i18n";
import type { Screenshot } from "@/lib/types";
import { dayName } from "./galleryModel";

/** Uhrzeit der Aufnahme („21:14“). */
export const shotTime = (shot: Screenshot) => new Date(shot.takenAt).toLocaleTimeString(currentLanguage(), { hour: "2-digit", minute: "2-digit" });

/** So heißt ein Bild, in der großen Ansicht und für Vorleser: „Heute, 21:14“. */
export const shotTitle = (shot: Screenshot) => `${dayName(shot.takenAt)}, ${shotTime(shot)}`;
