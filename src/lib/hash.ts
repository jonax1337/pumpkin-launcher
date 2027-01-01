/** Kleiner, fester Streuwert eines Texts (FNV-1a, 32 Bit): dieselbe Eingabe ergibt auf jedem Rechner denselben Wert. */
export function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
