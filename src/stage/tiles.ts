/*
 * Selbst gezeichnete Muster für Blockflächen, 8 × 8 Punkte. Jeder Punkt sagt nur, wie hell er ist und welche der beiden Farben eines
 * Blocks er trägt; die Farben selbst bringt der Block mit. Ziffern stehen für die Hauptfarbe, Buchstaben für die zweite (`trim`),
 * 0 bzw. a ist am dunkelsten, 5 bzw. f unverändert, 9 bzw. j am hellsten.
 */
const TILES = {
  plain: ["55555555", "55555555", "55555555", "55555555", "55555555", "55555555", "55555555", "55555555"],
  turf: ["56554565", "55745554", "65555456", "54565575", "55355655", "46555545", "57564556", "55455565"],
  turfEdge: ["66576566", "55455545", "5f54f5e5", "fgf4ffff", "ffeffhfe", "gffffeff", "ffhfefff", "efffffgf"],
  soil: ["55456555", "65555545", "55536555", "54555575", "55575455", "56555555", "35556554", "55455565"],
  stone: ["55556655", "66555544", "55544555", "44555566", "55566655", "55555544", "66445555", "55556655"],
  cobble: ["36663777", "66654776", "65543663", "33336553", "66635334", "76656366", "66546665", "54334653"],
  moss: ["36gg3777", "6ggg4776", "fgf43663", "33336gg3", "66635fgg", "766563gf", "6f546665", "ff334653"],
  masonry: ["66666662", "65555552", "65555542", "22222222", "66626666", "55526555", "55426554", "22222222"],
  brick: ["5565e665", "6555e555", "5554e554", "eeeeeeee", "5e555565", "6e565556", "5e555545", "eeeeeeee"],
  boards: ["66666566", "55555555", "55455554", "33333333", "56666666", "55555455", "55555555", "33333333"],
  slats: ["65536553", "65536553", "55536543", "65435553", "65536553", "65536543", "55536553", "65436553"],
  bark: ["63546354", "63546354", "53546344", "63446354", "63546355", "64546354", "63536354", "63546344"],
  rings: ["45555554", "5hhhhhh5", "5heeeeh5", "5hehheh5", "5hehheh5", "5heeeeh5", "5hhhhhh5", "45555554"],
  leaves: ["65374656", "56633565", "75654736", "36567553", "56745366", "67335675", "55766534", "46553765"],
  sand: ["55555555", "66555566", "55666655", "55555555", "55455555", "56665554", "65556666", "55555555"],
  ripple: ["55555555", "55555555", "55666555", "55555555", "55555555", "5555ggg5", "55555555", "66555555"],
  snow: ["55555555", "55565555", "55555545", "56555555", "55555655", "54555555", "55556555", "55555555"],
  ice: ["66555567", "65555675", "55556755", "55567555", "55675556", "56755565", "67555655", "75555555"],
  ore: ["55556655", "5hi55544", "5fg54555", "44555hi5", "55566fg5", "5ih55555", "56f45555", "55556655"],
  shingle: ["66636663", "55535553", "55535553", "33333333", "63666366", "53555355", "53555355", "33333333"],
  window: ["ffffffff", "f77ff77f", "f77ff76f", "f76ff66f", "ffffffff", "f76ff66f", "f66ff65f", "ffffffff"],
  straw: ["65746574", "56475647", "eeeeeeee", "65745674", "47564756", "eeeeeeee", "65746574", "56475665"],
  plate: ["77777776", "73555534", "75555554", "75555554", "75555554", "75555554", "73555534", "64444443"],
  crate: ["ffffffff", "f665566f", "f3f3333f", "f66f566f", "f333f33f", "f6656f6f", "f333333f", "ffffffff"],
  spots: ["55555555", "5gg55555", "5gg55g55", "55555555", "55555gg5", "55g55gg5", "55555555", "55555555"],
  gills: ["65456545", "65456545", "65456545", "65456545", "65456545", "65456545", "65456545", "65456545"],
  rock: ["57536455", "65455374", "53576555", "46655345", "55374656", "73555565", "55645537", "65357455"],
  column: ["74657364", "74657364", "74557364", "73657364", "74657354", "74657364", "74647364", "74657364"],
  melt: ["5555ii55", "55iiii55", "iii55iii", "55555555", "55ii5555", "iiiii55i", "i5555iii", "55555555"],
  ribs: ["35653563", "35653563", "46653564", "35653563", "35654563", "35653563", "35653463", "35653563"],
  lid: ["55355355", "56355365", "33533533", "553ff355", "553ff355", "33533533", "56355365", "55355355"],
  weave: ["66ff66ff", "55ff55ff", "ff66ff66", "ff55ff55", "66ff66ff", "55ff55ff", "ff66ff66", "ff55ff55"],
} as const satisfies Record<string, readonly string[]>;
type Tile = keyof typeof TILES;

/** Welches Muster ein Block oben (und unten) und welches er an den Seiten trägt. */
const PATTERNS = {
  plain: ["plain", "plain"],
  turf: ["turf", "turfEdge"],
  soil: ["soil", "soil"],
  stone: ["stone", "stone"],
  cobble: ["cobble", "cobble"],
  moss: ["moss", "moss"],
  masonry: ["masonry", "masonry"],
  brick: ["brick", "brick"],
  boards: ["boards", "boards"],
  slats: ["slats", "slats"],
  log: ["rings", "bark"],
  leaves: ["leaves", "leaves"],
  sand: ["sand", "sand"],
  ripple: ["ripple", "ripple"],
  snow: ["snow", "snow"],
  snowcap: ["snow", "turfEdge"],
  ice: ["ice", "ice"],
  ore: ["ore", "ore"],
  shingle: ["shingle", "shingle"],
  window: ["window", "window"],
  straw: ["straw", "straw"],
  plate: ["plate", "plate"],
  crate: ["crate", "crate"],
  spots: ["spots", "spots"],
  gills: ["plain", "gills"],
  rock: ["rock", "rock"],
  column: ["stone", "column"],
  melt: ["melt", "melt"],
  pumpkin: ["lid", "ribs"],
  weave: ["weave", "weave"],
} as const satisfies Record<string, readonly [top: Tile, side: Tile]>;
export type Pattern = keyof typeof PATTERNS;

export const TILE_SIZE = 8;
const NAMES = Object.keys(TILES) as Tile[];
export const TILE_COUNT = NAMES.length;

/** Unverändert helle Punkte haben diesen Wert; so bleibt nach oben Platz für hellere. */
export const EVEN_TONE = 160;
const TONE_STEP = 11;

/** Nummer des Musters auf einer Fläche. */
export function tileOf(pattern: Pattern, upright: boolean): number {
  return NAMES.indexOf(PATTERNS[pattern][upright ? 1 : 0]);
}

/** Alle Muster hintereinander, die unterste Zeile zuerst; je Punkt Helligkeit und Anteil der zweiten Farbe. */
export function tilePixels(): Uint8Array<ArrayBuffer> {
  const pixels = new Uint8Array(TILE_COUNT * TILE_SIZE * TILE_SIZE * 2);
  let at = 0;
  for (const name of NAMES)
    for (let row = TILE_SIZE - 1; row >= 0; row--)
      for (const sign of TILES[name][row]) {
        const trim = sign >= "a";
        const tone = trim ? sign.charCodeAt(0) - 97 : Number(sign);
        pixels[at++] = EVEN_TONE + (tone - 5) * TONE_STEP;
        pixels[at++] = trim ? 255 : 0;
      }
  return pixels;
}
