// Run: node src/lib/contentList.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import { isShaderOn, shaderAfterSwitch } from '../pages/detail/content/shaderChoice.ts';
import { matchesSearch, sortRows } from './contentSort.ts';
import { undoUpdate } from './mods.ts';
import { activate, activePacks, deactivate, moveTo, packId } from './packs.ts';

const mod = (id, extra = {}) => ({
  id, name: id, version: '1', source: { type: 'local' }, fileName: `${id}.jar`, sha1: null, enabled: true, kind: 'mod',
  requiredBy: [], pinned: false, packManaged: false, ...extra,
});

// --- Reihenfolge der Ressourcenpakete: das letzte der Datei gewinnt
const a = mod('a', { kind: 'resourcepack', fileName: 'a.zip' });
const b = mod('b', { kind: 'resourcepack', fileName: 'b.zip' });
const selection = ['vanilla', packId(a), 'fabric', packId(b)];
const managed = (id) => id === packId(a) || id === packId(b);
assert.deepEqual(activePacks(selection, [a, b]).map((m) => m.id), ['b', 'a'], 'wichtigstes zuerst');
assert.deepEqual(activePacks(['vanilla', 'file/unknown.zip'], [a, b]), [], 'Unbekanntes zählt nicht');
assert.deepEqual(activate(['vanilla'], 'file/a.zip'), ['vanilla', 'file/a.zip']);
assert.deepEqual(activate(selection, packId(a)), selection, 'schon gewählt');
assert.deepEqual(activate(activate(['vanilla'], packId(a)), packId(b)), ['vanilla', packId(a), packId(b)], 'zweites Paket baut auf dem aktuellen Stand auf');
assert.deepEqual(deactivate(selection, packId(a)), ['vanilla', 'fabric', packId(b)]);
assert.deepEqual(moveTo(selection, packId(a), 0, managed), ['vanilla', packId(b), 'fabric', packId(a)], 'nach oben = weiter hinten, über Eingebautes hinweg');
assert.deepEqual(moveTo(selection, packId(b), 1, managed), ['vanilla', packId(b), 'fabric', packId(a)], 'nach unten');
assert.equal(moveTo(selection, packId(b), -1, managed), selection, 'oben am Rand');
assert.equal(moveTo(selection, packId(a), 2, managed), selection, 'unten am Rand');
assert.equal(moveTo(selection, 'file/none.zip', 0, managed), selection, 'nicht gewählt');
const three = ['file/c.zip', 'vanilla', 'file/b.zip', 'file/a.zip'];
const isFile = (id) => id.startsWith('file/');
assert.deepEqual(moveTo(three, 'file/c.zip', 0, isFile), ['file/b.zip', 'vanilla', 'file/a.zip', 'file/c.zip'], 'über mehrere Plätze, die anderen rücken nach');
assert.deepEqual(three, ['file/c.zip', 'vanilla', 'file/b.zip', 'file/a.zip'], 'Eingabe bleibt unberührt');

// --- Shader: an ist nur der eingeschaltete, den Iris auch lädt
const first = mod('s1', { kind: 'shader', fileName: 's1.zip' });
const second = mod('s2', { kind: 'shader', fileName: 's2.zip' });
const parked = mod('s3', { kind: 'shader', fileName: 's3.zip', enabled: false });
assert.equal(isShaderOn(first, 's1.zip'), true);
assert.equal(isShaderOn(first, null), false, 'eingeschaltete Datei allein reicht nicht („Ohne Shader“)');
assert.equal(isShaderOn(first, 's2.zip'), false, 'ein anderer ist gewählt');
assert.equal(isShaderOn(parked, 's3.zip'), false, 'gewählt, aber nicht im Ordner');
assert.equal(shaderAfterSwitch([first], true, null), first);
assert.equal(shaderAfterSwitch([first], true, 's2.zip'), first, 'löst den anderen ab');
assert.equal(shaderAfterSwitch([first], true, 's1.zip'), undefined, 'schon an');
assert.equal(shaderAfterSwitch([parked], true, 's3.zip'), parked, 'gewählt, muss noch in den Ordner');
assert.equal(shaderAfterSwitch([first, second], true, 's2.zip'), undefined, 'von mehreren bleibt der gewählte');
assert.equal(shaderAfterSwitch([first, second], true, null), first, 'sonst der erste');
assert.equal(shaderAfterSwitch([first], false, 's1.zip'), null, 'aus heißt „Ohne Shader“');
assert.equal(shaderAfterSwitch([first], false, 's2.zip'), undefined, 'den anderen nicht abwählen');
assert.equal(shaderAfterSwitch([], true, null), undefined);
assert.equal(shaderAfterSwitch([], false, 's1.zip'), undefined);

// --- Suche: Name oder Dateiname ohne Endung
assert.equal(matchesSearch('Sodium', 'sodium-0.6.jar', 'sod'), true);
assert.equal(matchesSearch('Schöne Welt', 'pretty-1.2.zip', 'pretty'), true, 'Dateiname zählt');
assert.equal(matchesSearch('Sodium', 'sodium-0.6.jar', 'a'), false, 'nicht jedes „.jar“ trifft');
assert.equal(matchesSearch('Fresh', 'fresh.zip', 'zip'), false);
assert.equal(matchesSearch('Sodium', 'sodium-0.6.jar', '0.6'), true, 'Punkte im Namen bleiben');
assert.equal(matchesSearch('Sodium', 'sodium-0.6.jar', ''), true);

// --- Sortierung
const rows = ['Mod 10', 'mod 2', 'Zeta', 'alpha'].map((name) => ({ mod: mod(name, { name, enabled: name !== 'Zeta' }) }));
const sizes = { 'Mod 10': 50, 'mod 2': 900, Zeta: 900 };
const context = {
  titleOf: (m) => m.name,
  sizeOf: (m) => sizes[m.name],
  urgencyOf: (m) => ({ Zeta: 0, alpha: 1 })[m.name] ?? 2,
  isOn: (m) => m.enabled,
  placeOf: (m) => rows.findIndex((r) => r.mod === m),
  language: 'de',
};
const order = (sort) => sortRows(rows, sort, context).map((r) => r.mod.name);
assert.deepEqual(order('urgent'), ['Zeta', 'alpha', 'Mod 10', 'mod 2'], 'Hinweise, Updates, dann wie eingegeben');
assert.deepEqual(order('name'), ['alpha', 'mod 2', 'Mod 10', 'Zeta'], 'Zahlen als Zahlen, ohne Groß/Klein');
assert.deepEqual(order('added'), ['alpha', 'Zeta', 'mod 2', 'Mod 10'], 'zuletzt Hinzugefügtes zuerst');
assert.deepEqual(order('off'), ['Zeta', 'Mod 10', 'mod 2', 'alpha'], 'Ausgeschaltetes zuerst');
assert.deepEqual(order('size'), ['mod 2', 'Zeta', 'Mod 10', 'alpha'], 'groß zuerst, ohne Angabe zuletzt');
assert.deepEqual(rows.map((r) => r.mod.name), ['Mod 10', 'mod 2', 'Zeta', 'alpha'], 'Eingabe bleibt unberührt');

// --- Rückgängig nach einem Update
const old = (id, v) => mod(id, { version: v, fileName: `${id}-${v}.jar`, sha1: `${id}${v}` });
const before = [old('sodium', '1'), old('lithium', '1'), mod('iris')];
const after = [old('sodium', '2'), old('lithium', '1'), mod('iris'), mod('cloth')];
const restored = undoUpdate(after, before, after);
assert.deepEqual(restored.map((m) => [m.id, m.version]), [['sodium', '1'], ['lithium', '1'], ['iris', '1']], 'neue Abhängigkeit fällt weg');
assert.equal(restored[0].fileName, 'sodium-1.jar');
const meanwhile = [{ ...after[0], enabled: false, pinned: true }, after[1], after[2], after[3], mod('later')];
const kept = undoUpdate(meanwhile, before, after);
assert.deepEqual(kept.map((m) => m.id), ['sodium', 'lithium', 'iris', 'later'], 'später Hinzugefügtes bleibt');
assert.equal(kept[0].version, '1');
assert.ok(!kept[0].enabled && kept[0].pinned, 'Schalter und Festhalten seit dem Update bleiben');
assert.deepEqual(undoUpdate(before, before, before), before, 'ohne Änderung nichts zu tun');

console.log('contentList.check: ok');
