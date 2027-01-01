// Run: node src/lib/packImage.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import { importedImage, packImageUrl, packProject } from './packImage.ts';

assert.deepEqual(packProject({ type: 'modrinth', projectId: 'abc', versionId: '1' }), { source: 'modrinth', projectId: 'abc' });
assert.deepEqual(packProject({ type: 'curseforge', projectId: 42, fileId: 7 }), { source: 'curseforge', projectId: '42' });
assert.deepEqual(packProject({ type: 'provider', source: 'ftb', projectId: '9', versionId: '1' }), { source: 'ftb', projectId: '9' });
assert.equal(packProject({ type: 'provider', source: 'unknown', projectId: '9', versionId: '1' }), null);
assert.equal(packProject({ type: 'file', name: 'Pack', version: '1' }), null);
assert.equal(packProject(null), null);

const image = { type: 'image', src: 'data:image/png;base64,AAAA' };
assert.equal(importedImage({ importedFrom: 'C:/Prism/one', icon: image }), image.src);
assert.equal(importedImage({ importedFrom: 'C:/Prism/one', icon: { type: 'glyph', glyph: 'sword', palette: 'teal' } }), null);
assert.equal(importedImage({ importedFrom: 'C:/Prism/one', icon: null }), null);
assert.equal(importedImage({ importedFrom: null, icon: image }), null, 'own pictures of earlier versions stay hidden');

const loading = { isError: false }, failed = { isError: true };
assert.equal(packImageUrl({ data: { icon_url: 'new' }, isError: false }, 'old'), 'new');
assert.equal(packImageUrl({ data: { icon_url: null }, isError: false }, 'old'), null, 'the pack dropped its picture');
assert.equal(packImageUrl({ data: { icon_url: '' }, isError: false }, undefined), null);
assert.equal(packImageUrl(loading, 'old'), 'old');
assert.equal(packImageUrl(failed, 'old'), 'old', 'offline');
assert.equal(packImageUrl(loading, undefined), undefined);
assert.equal(packImageUrl(loading, null), null);
assert.equal(packImageUrl(failed, undefined), null);
console.log('packImage ok');
