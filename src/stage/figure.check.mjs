// Run: node src/stage/figure.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import { figureBlocks, plinthBlocks } from './figure.ts';

/** Leere Textur; `unit` ist die Zahl der Bildpunkte je Texturpixel. */
const sheet = (rows, unit = 1) => ({ width: 64 * unit, height: rows * unit, data: new Uint8ClampedArray(64 * unit * rows * unit * 4), unit });
function paint(image, u, v, [r, g, b], alpha = 255) {
  for (let x = u * image.unit; x < (u + 1) * image.unit; x++)
    for (let y = v * image.unit; y < (v + 1) * image.unit; y++) image.data.set([r, g, b, alpha], (y * image.width + x) * 4);
}
const at = (blocks, x, y, z) => blocks.find((block) => block.x === x && block.y === y && block.z === z)?.color;
/** Malt ein einzelnes Texturpixel rot und sagt, wo es auf der Figur landet. */
function place(rows, slim, u, v) {
  const image = sheet(rows);
  paint(image, u, v, [255, 0, 0]);
  return figureBlocks(image, slim).filter((block) => block.color === '#ff0000').map(({ x, y, z }) => [x, y, z]);
}

// Kopf: vorn (+z) steht die linke Texturspalte an der rechten Körperseite (kleines x).
assert.deepEqual(place(64, false, 8, 8), [[5, 32, 12]]);
assert.deepEqual(place(64, false, 15, 15), [[12, 25, 12]]);
// Hinten läuft die Textur andersherum, die Seiten laufen zum Gesicht hin und von ihm weg, oben liegt v = 0 hinten.
assert.deepEqual(place(64, false, 25, 8), [[11, 32, 5]]);
assert.deepEqual(place(64, false, 1, 10), [[5, 30, 6]]);
assert.deepEqual(place(64, false, 17, 10), [[12, 30, 11]]);
assert.deepEqual(place(64, false, 9, 1), [[6, 32, 6]]);

// Kanten zeigen die Vorderseite.
const edge = sheet(64);
paint(edge, 8, 8, [1, 2, 3]);
paint(edge, 7, 8, [9, 9, 9]);
paint(edge, 8, 7, [8, 8, 8]);
assert.equal(at(figureBlocks(edge, false), 5, 32, 12), '#010203');

// Arme: außen anliegend, schmal nur drei Blöcke breit.
assert.deepEqual(place(64, false, 44, 20), [[1, 24, 10]]);
assert.deepEqual(place(64, true, 44, 20), [[2, 24, 10]]);
assert.deepEqual(place(64, false, 39, 52), [[16, 24, 10]]);
assert.deepEqual(place(64, true, 38, 52), [[15, 24, 10]]);
assert.equal(Math.max(...figureBlocks(sheet(64), true).map((block) => block.x)), 15);

// Zweite Ebene: ein Block weiter außen, durchsichtige Pixel fehlen, die Grundschicht ist immer deckend.
assert.deepEqual(place(64, false, 40, 8), [[5, 32, 13]]);
assert.deepEqual(place(64, false, 20, 36), [[5, 24, 11]]);
assert.deepEqual(place(64, false, 52, 52), [[13, 24, 11]]);
assert.deepEqual(place(64, false, 4, 36), [[5, 12, 11]]);
assert.deepEqual(place(64, false, 4, 52), [[9, 12, 11]]);
const faint = sheet(64);
paint(faint, 40, 8, [255, 0, 0], 127);
paint(faint, 41, 8, [0, 255, 0], 128);
assert.equal(at(figureBlocks(faint, false), 5, 32, 13), undefined);
assert.equal(at(figureBlocks(faint, false), 6, 32, 13), '#00ff00');
assert.equal(at(figureBlocks(sheet(64), false), 5, 32, 12), '#000000');
// Was im Körper steckt, fehlt: die Innenseite des Ärmels verdrängt den Rumpf nicht.
assert.deepEqual(place(64, false, 48, 36), []);

// Altes Format: die linken Gliedmaßen sind die gespiegelten rechten, eine zweite Ebene gibt es nur am Kopf.
assert.deepEqual(place(32, false, 44, 20), [[1, 24, 10], [16, 24, 10]]);
assert.deepEqual(place(32, false, 41, 21), [[1, 23, 8], [16, 23, 8]]);
assert.deepEqual(place(32, false, 4, 20), [[5, 12, 10], [12, 12, 10]]);
assert.deepEqual(place(32, false, 40, 8), [[5, 32, 13]]);
// Eine lückenlos gefüllte Hutschicht gilt dort als leer, im neuen Format nicht.
const filled = (rows) => {
  const image = sheet(rows);
  for (let u = 32; u < 64; u++) for (let v = 0; v < 16; v++) paint(image, u, v, [255, 0, 0]);
  return image;
};
assert.equal(at(figureBlocks(filled(32), false), 5, 32, 13), undefined);
assert.equal(at(figureBlocks(filled(64), false), 5, 32, 13), '#ff0000');

// HD-Skins ergeben dieselbe Figur.
const [low, high] = [sheet(64), sheet(64, 2)];
for (const image of [low, high]) {
  paint(image, 10, 12, [10, 20, 30]);
  paint(image, 42, 12, [40, 50, 60]);
}
assert.deepEqual(figureBlocks(high, false), figureBlocks(low, false));

// Umhang: hängt hinter dem Rücken, von hinten gesehen steht seine linke Spalte links (großes x); durchsichtige Pixel fehlen.
const cape = sheet(32);
paint(cape, 1, 1, [255, 0, 0]);
paint(cape, 10, 16, [0, 0, 255]);
paint(cape, 12, 1, [0, 255, 0]);
const caped = figureBlocks(sheet(64), false, cape);
assert.equal(at(caped, 13, 23, 5), '#ff0000');
assert.equal(at(caped, 4, 8, 5), '#0000ff');
assert.equal(caped.length, figureBlocks(sheet(64), false).length + 2);

// Kein Block steht doppelt, und alles gehört zu den Aufbauten.
const everything = sheet(64);
everything.data.fill(255);
const dressed = figureBlocks(everything, false, everything);
assert.equal(new Set(dressed.map(({ x, y, z }) => `${x},${y},${z}`)).size, dressed.length);
assert.ok(dressed.every((block) => block.layer === 'things' && !block.glows));

// Der Sockel endet direkt unter den Füßen und hat alle drei Bodenschichten.
assert.equal(Math.max(...plinthBlocks().map((block) => block.y)), 0);
assert.equal(Math.min(...figureBlocks(sheet(64), false).map((block) => block.y)), 1);
assert.deepEqual([...new Set(plinthBlocks().map((block) => block.layer))].sort(), ['low', 'mid', 'top']);
console.log('figure ok');
