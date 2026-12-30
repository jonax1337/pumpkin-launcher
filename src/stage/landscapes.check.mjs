// Run: node src/stage/landscapes.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FLOATING, LANDSCAPES, landscapeBlocks, landscapeOf } from './landscapes.ts';
import { ROOMS, roomColors } from './rooms.ts';

assert.equal(LANDSCAPES.length, 12);

for (const id of LANDSCAPES) {
  const blocks = landscapeBlocks(id);
  const inLayer = (layer) => blocks.filter((block) => block.layer === layer);
  for (const layer of ['low', 'mid', 'top', 'things']) assert.ok(inLayer(layer).length > 0, `${id}: Schicht ${layer} ist leer`);
  assert.equal(blocks.length, inLayer('low').length + inLayer('mid').length + inLayer('top').length + inLayer('things').length, `${id}: unbekannte Schicht`);
  assert.equal(new Set(blocks.map(({ x, y, z }) => `${x},${y},${z}`)).size, blocks.length, `${id}: doppelte Koordinaten`);
  for (const { x, y, z, color } of blocks) {
    assert.ok([x, y, z].every(Number.isInteger), `${id}: Block neben dem Raster bei ${x},${y},${z}`);
    assert.match(color, /^#[0-9a-f]{6}$/, `${id}: Farbe ${color}`);
  }
  assert.deepEqual(landscapeBlocks(id), blocks, `${id}: nicht jedes Mal gleich gebaut`);
}
// Schwebende Inseln haben keine Ecken, alle anderen stehen auf der vollen Grundfläche.
for (const id of LANDSCAPES) assert.equal(landscapeBlocks(id).some(({ x, z }) => x === 0 && z === 0), !FLOATING.has(id), id);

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
