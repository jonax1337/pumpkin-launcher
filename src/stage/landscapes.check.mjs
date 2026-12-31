// Run: node src/stage/landscapes.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LANDSCAPE_SCALE } from './geometry.ts';
import { FLOATING, LANDSCAPES, landscapeOf, landscapeShape } from './landscapes.ts';
import { ROOMS, roomColors } from './rooms.ts';
import { EVEN_TONE, TILE_COUNT, TILE_SIZE, tileOf, tilePixels } from './tiles.ts';

assert.equal(LANDSCAPES.length, 12);

/** So viele Lichter kennt die Bühne (LAMPS in model.ts); höher als 16 Einheiten ragte ein Modell in die Titelleiste. */
const LAMPS = 4;
const HIGHEST = 16;
/** Obergrenzen, damit auch schwache Grafikchips jedes Modell flüssig drehen. */
const MOST = { blocks: 7000, parts: 800 };
const isColor = (color, where) => assert.match(color, /^#[0-9a-f]{6}$/, `${where}: Farbe ${color}`);

for (const id of LANDSCAPES) {
  const { blocks, parts, lamps } = landscapeShape(id);
  const inLayer = (layer) => blocks.filter((block) => block.layer === layer);
  for (const layer of ['low', 'mid', 'top', 'things']) assert.ok(inLayer(layer).length > 0, `${id}: Schicht ${layer} ist leer`);
  assert.equal(blocks.length, inLayer('low').length + inLayer('mid').length + inLayer('top').length + inLayer('things').length, `${id}: unbekannte Schicht`);
  assert.equal(new Set(blocks.map(({ x, y, z }) => `${x},${y},${z}`)).size, blocks.length, `${id}: doppelte Koordinaten`);
  for (const { x, y, z } of blocks) assert.ok([x, y, z].every(Number.isInteger), `${id}: Block neben dem Raster bei ${x},${y},${z}`);
  for (const { from, to } of parts) {
    assert.ok(from.every((low, i) => low < to[i]), `${id}: Teil ohne Ausdehnung von ${from} bis ${to}`);
    assert.ok(to[1] * LANDSCAPE_SCALE <= HIGHEST, `${id}: Teil ragt bis ${to[1]}`);
  }
  for (const { color, trim, pattern = 'plain' } of [...blocks, ...parts]) {
    isColor(color, id);
    if (trim !== undefined) isColor(trim, id);
    assert.ok(tileOf(pattern, true) >= 0 && tileOf(pattern, false) >= 0, `${id}: Muster ${pattern}`);
  }
  assert.ok(lamps.length > 0 && lamps.length <= LAMPS, `${id}: ${lamps.length} Lichter`);
  assert.ok(blocks.length <= MOST.blocks && parts.length <= MOST.parts, `${id}: ${blocks.length} Blöcke, ${parts.length} Teile`);
  assert.deepEqual(landscapeShape(id), { blocks, parts, lamps }, `${id}: nicht jedes Mal gleich gebaut`);
}
// Schwebende Inseln haben keine Ecken, alle anderen stehen auf der vollen Grundfläche.
for (const id of LANDSCAPES) assert.equal(landscapeShape(id).blocks.some(({ x, z }) => x === 0 && z === 0), !FLOATING.has(id), id);

// Jedes Muster hat 8 × 8 lesbare Punkte und verändert die Farbe eines Blocks im Mittel kaum.
const pixels = tilePixels();
const spots = TILE_SIZE * TILE_SIZE;
assert.equal(pixels.length, TILE_COUNT * spots * 2);
for (let tile = 0; tile < TILE_COUNT; tile++) {
  let sum = 0;
  for (let i = 0; i < spots; i++) sum += pixels[(tile * spots + i) * 2];
  assert.ok(Math.abs(sum / spots / EVEN_TONE - 1) < 0.13, `Muster ${tile} ist im Mittel ${(sum / spots / EVEN_TONE).toFixed(2)}`);
}

for (const id of LANDSCAPES) assert.equal(landscapeOf(id), id);
assert.equal(landscapeOf('plains'), 'village');
assert.equal(landscapeOf('forest'), 'jungle');
assert.equal(landscapeOf('sea'), 'coast');
// Modpacks bringen beliebige Namen mit; auch Namen aus der Prototypkette sind keine Landschaft.
for (const name of [undefined, '', 'lava', 'Village', 'constructor', 'toString', '__proto__']) assert.equal(landscapeOf(name), null, String(name));

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((p, q) => p - q);
  return (light + 0.05) / (dark + 0.05);
};
for (const night of [false, true]) {
  for (const id of LANDSCAPES) {
    const { room, ink, sheet } = roomColors(id, night);
    assert.deepEqual([room, ink], ROOMS[id][night ? 'night' : 'day']);
    assert.match(sheet, /^#[0-9a-f]{6}$/);
    assert.ok(contrast(ink, room) >= 7, `${id}: Tinte auf Raum nur ${contrast(ink, room).toFixed(2)}:1`);
    assert.ok(contrast(ink, sheet) >= 7, `${id}: Tinte auf Bogen nur ${contrast(ink, sheet).toFixed(2)}:1`);
  }
  assert.equal(new Set(LANDSCAPES.map((id) => roomColors(id, night).room)).size, LANDSCAPES.length);
}
// Werte, die Chromium für color-mix(in oklab, <Raum> 22 % bzw. 90 %, #fff) malt.
assert.equal(roomColors('village', false).sheet, '#f0f8fc');
assert.equal(roomColors('village', true).sheet, '#273541');
assert.equal(roomColors('nether', false).sheet, '#fef2ef');
assert.equal(roomColors('nether', true).sheet, '#3f2523');

for (const id of LANDSCAPES)
  for (const light of ['day', 'evening', 'night']) {
    const picture = await readFile(new URL(`../../public/landscapes/${id}-${light}.webp`, import.meta.url));
    assert.equal(picture.toString('latin1', 8, 12), 'WEBP', `${id}-${light}.webp`);
  }
console.log('landscapes ok');
