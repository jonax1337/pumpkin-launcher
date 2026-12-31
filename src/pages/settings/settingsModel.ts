// Rechnen für die Einstellungen ohne Oberfläche: Suche nach einer Einstellung und Größe der Speicher-Modelle.

const UMLAUTS: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };

/** Klein und ohne Umlaute, damit „groesse“ auch „Größe“ findet. */
const plain = (text: string) => text.toLowerCase().replace(/[äöüß]/g, (letter) => UMLAUTS[letter]);

/** Jedes Wort der Suche muss vorkommen, gleich in welcher Reihenfolge. */
export function matchesQuery(text: string, query: string) {
  const haystack = plain(text);
  return plain(query).split(/\s+/).every((word) => haystack.includes(word));
}

/** Ein Pfad in Stücken, jedes endet mit seinem Trennzeichen: Nur dort darf er umbrechen. */
export const pathParts = (path: string) => path.split(/(?<=[\\/])/);

/** Bis zu so vielen Instanzen stehen die Modelle nebeneinander; mehr werden eine Liste mit Balken. */
const MODEL_LIMIT = 8;
const EDGE_MAX = 200;
const EDGE_MIN = 34;
/** Schmaler wird ein Platz nicht, sonst passt kein Name darunter. */
const VOLUME_MIN = 62;
/** Abstand zwischen zwei Plätzen. */
const VOLUME_GAP = 8;

/**
 * Die größte Kante bei `count` Modellen in `width` px: das Anderthalbfache eines gleichen Anteils. Sie hängt nicht an den Größen
 * und steht deshalb schon während der Messung fest, sodass die Seite beim Ergebnis nicht springt. `textScale` verbreitert mit der
 * Textgröße den Platz für den Namen. `undefined`: Es gibt keine Modelle (nichts da, zu viele oder zu schmal).
 */
export function edgeLimit(count: number, width: number, textScale = 1): number | undefined {
  const free = width - (count - 1) * VOLUME_GAP;
  if (!count || count > MODEL_LIMIT || count * VOLUME_MIN * textScale > free) return undefined;
  return Math.min(EDGE_MAX, (1.5 * free) / count);
}

/**
 * Kantenlänge je Instanz in px für `bytes` (größte zuerst) in `width` px. Die Kante wächst mit der dritten Wurzel, denn das
 * Modell ist ein Körper. `undefined`, wenn es keine Modelle gibt (`edgeLimit`) oder nichts belegt ist.
 */
export function modelEdges(bytes: readonly number[], width: number, textScale = 1): number[] | undefined {
  const limit = edgeLimit(bytes.length, width, textScale);
  if (!bytes[0] || !limit) return undefined;
  const free = width - (bytes.length - 1) * VOLUME_GAP;
  const min = VOLUME_MIN * textScale;
  const roots = bytes.map(Math.cbrt);
  // Kleine Modelle brauchen trotzdem den ganzen Platz für ihren Namen: nur die übrigen teilen sich den Rest nach Größe.
  let wide = roots.length;
  let scale: number;
  do {
    scale = (free - (roots.length - wide) * min) / roots.slice(0, wide).reduce((sum, root) => sum + root, 0);
  } while (roots[wide - 1] * scale < min && --wide > 0);
  scale = Math.min(scale, limit / roots[0]);
  return roots.map((root) => Math.max(EDGE_MIN, root * scale));
}
