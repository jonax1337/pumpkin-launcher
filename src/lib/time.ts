/** Zeitspannen in Millisekunden. */
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

// Tageszeit einer Welt in Spiel-Ticks ab Sonnenaufgang (0..23999): Ab hier steht die Sonne tief, ab dort ist Nacht.
const EVENING_TICK = 11_000;
const NIGHT_TICK = 13_000;
const SUNRISE_TICK = 23_000;

/** Licht, in dem eine Welt steht; `null`, wenn ihre Tageszeit unbekannt ist. */
export function lightOfDayTime(dayTime: number | null): "day" | "evening" | "night" | null {
  if (dayTime === null) return null;
  if (dayTime >= NIGHT_TICK && dayTime < SUNRISE_TICK) return "night";
  return dayTime >= EVENING_TICK && dayTime < NIGHT_TICK ? "evening" : "day";
}
