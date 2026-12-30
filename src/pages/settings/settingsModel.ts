// Rechnen für die Einstellungen ohne Oberfläche: Suche nach einer Einstellung und Größe der Speicher-Modelle.

const UMLAUTS: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };

/** Klein und ohne Umlaute, damit „groesse“ auch „Größe“ findet. */
const plain = (text: string) => text.toLowerCase().replace(/[äöüß]/g, (letter) => UMLAUTS[letter]);

/** Jedes Wort der Suche muss vorkommen, gleich in welcher Reihenfolge. */
export function matchesQuery(text: string, query: string) {
  const haystack = plain(text);
  return plain(query).split(/\s+/).every((word) => haystack.includes(word));
}

/** Bis zu so vielen Instanzen stehen die Modelle nebeneinander; mehr werden eine Liste mit Balken. */
const MODEL_LIMIT = 8;
const EDGE_MAX = 200;
const EDGE_MIN = 34;
/** Schmaler wird ein Platz nicht, sonst passt kein Name darunter. */
const VOLUME_MIN = 62;
/** Abstand zwischen zwei Plätzen. */
const VOLUME_GAP = 8;

/**
 * Kantenlänge je Instanz in px für `bytes` (größte zuerst) in `width` px. Die Kante wächst mit der dritten Wurzel, denn das
 * Modell ist ein Körper. `undefined`, wenn es zu viele sind, sie nicht nebeneinander passen oder nichts belegt ist.
 */
export function modelEdges(bytes: readonly number[], width: number): number[] | undefined {
  const free = width - (bytes.length - 1) * VOLUME_GAP;
  if (!bytes[0] || bytes.length > MODEL_LIMIT || bytes.length * VOLUME_MIN > free) return undefined;
  const roots = bytes.map(Math.cbrt);
  // Kleine Modelle brauchen trotzdem den ganzen Platz für ihren Namen: nur die übrigen teilen sich den Rest nach Größe.
  let wide = roots.length;
  let scale: number;
  do {
    scale = (free - (roots.length - wide) * VOLUME_MIN) / roots.slice(0, wide).reduce((sum, root) => sum + root, 0);
  } while (roots[wide - 1] * scale < VOLUME_MIN && --wide > 0);
  scale = Math.min(scale, EDGE_MAX / roots[0]);
  return roots.map((root) => Math.max(EDGE_MIN, root * scale));
}
