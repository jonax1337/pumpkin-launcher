// Run: pnpm check:branding. Verify the fixed brand across native and embedded surfaces.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ROOMS } from '../stage/rooms.ts';

const root = new URL('../../', import.meta.url);
const brand = new URL('branding/pumpkin-launcher/', root);
const read = path => readFileSync(new URL(path, root));
const readBrand = path => readFileSync(new URL(path, brand));

const manifest = JSON.parse(readBrand('manifest.json'));
assert.equal(manifest.identity, 'Block Pumpkin');
for (const [path, info] of Object.entries(manifest.files)) {
  const bytes = readBrand(path);
  assert.equal(bytes.length, info.bytes, path);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), info.sha256, path);
}

// Flat outlines only: nothing to load, no fonts, no pixels, gradients or effects.
for (const path of Object.keys(manifest.files).filter(name => name.endsWith('.svg'))) {
  assert.doesNotMatch(readBrand(path).toString(), /<(?!\/?(?:svg|path)\b)|font-family|filter=/, path);
}
const { materials, play, landscapes } = manifest.palette;
assert.deepEqual([materials.a, materials.b, materials.s], ['#FF9326', '#F47F15', '#4FA35A']);
assert.deepEqual(landscapes, ROOMS, 'source/colors.json must follow src/stage/rooms.ts');
const board = readBrand('brandkit.html').toString();
for (const color of [...Object.values(play), ...Object.values(landscapes).flatMap(({ day, night }) => [...day, ...night])]) {
  assert.ok(board.includes(color), `brandkit.html misses ${color}`);
}

assert.deepEqual(read('app-icon.svg'), readBrand('assets/mark.svg'));
assert.deepEqual(readBrand('web/favicon.svg'), readBrand('assets/mark-small.svg'));
for (const filename of ['32x32.png', '128x128.png', '128x128@2x.png', 'icon.ico', 'icon.icns']) {
  assert.deepEqual(read('src-tauri/icons/' + filename), readBrand('assets/' + filename), filename);
}
for (const filename of ['sidebar.bmp', 'header.bmp']) {
  assert.deepEqual(read('src-tauri/installer/' + filename), readBrand('installer/' + filename), filename);
}
console.log('Branding OK: Block Pumpkin exports match the manifest, app and native icons and installer artwork are identical.');
