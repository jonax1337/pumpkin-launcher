import { formatTime } from "@/lib/format";
import type { Screenshot } from "@/lib/types";
import { dayName } from "./galleryModel";

/** Uhrzeit der Aufnahme („21:14“). */
export const shotTime = (shot: Screenshot) => formatTime(shot.takenAt);

/** So heißt ein Bild, in der großen Ansicht und für Vorleser: „Heute, 21:14“. */
export const shotTitle = (shot: Screenshot) => `${dayName(shot.takenAt)}, ${shotTime(shot)}`;
