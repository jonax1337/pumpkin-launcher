// Run: node src/pages/skins/skinLooks.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import { capeFacing, isWorn, libraryOrder, outfitChange, wornEntry } from './skinLooks.ts';

const skin = (id, variant = 'classic') => ({ id, name: id, variant, addedAt: 0 });
const entry = (id, signature, variant) => ({ skin: skin(id, variant), signature });
const library = [entry('a', 'red'), entry('b', 'blue', 'classic'), entry('c', 'blue', 'slim')];

// Getragen: gleiche Pixel und gleiches Modell; sonst wenigstens gleiche Pixel, ohne Konto oder Treffer keiner.
assert.equal(wornEntry(library, { signature: 'blue', variant: 'slim' }).skin.id, 'c');
assert.equal(wornEntry(library, { signature: 'red', variant: 'slim' }).skin.id, 'a');
assert.equal(wornEntry(library, { signature: 'green', variant: 'classic' }), undefined);
assert.equal(wornEntry(library, undefined), undefined);
assert.ok(isWorn(library[0], { signature: 'red', variant: 'classic' }));
assert.ok(!isWorn(library[0], { signature: 'red', variant: 'slim' }));
assert.ok(!isWorn({ skin: skin('unread') }, undefined));

const [a, b] = [skin('a'), skin('b')];
// Skin und Umhang wechseln, beides lässt sich zurücknehmen.
assert.deepEqual(outfitChange({ skin: b, capeId: 'new' }, { skin: a, capeId: 'old' }), {
  change: { skin: b, capeId: 'new' },
  undo: { skin: a, capeId: 'old' },
});
// Nur der Umhang: der Skin bleibt außen vor, auch wenn der getragene nicht in der Bibliothek liegt.
assert.deepEqual(outfitChange({ capeId: null }, { capeId: 'old' }), {
  change: { skin: undefined, capeId: null },
  undo: { skin: undefined, capeId: 'old' },
});
// Nur der Skin: zurück geht es auch zum Standardskin.
assert.deepEqual(outfitChange({ skin: b, capeId: null }, { skin: null, capeId: null }), {
  change: { skin: b, capeId: undefined },
  undo: { skin: null, capeId: undefined },
});
// Ein getragener Skin, den die Bibliothek nicht kennt, kommt nicht zurück: kein Rückgängig.
assert.equal(outfitChange({ skin: b, capeId: null }, { capeId: null }).undo, undefined);
// Reihenfolge der Bibliothek: neueste zuerst; was „Anziehen“ selbst sichert, kommt hinten an, damit keine Kachel rückt.
const at = (id, addedAt) => ({ ...skin(id), addedAt });
const ids = (skins) => skins.map(({ id }) => id);
const saved = [at('old', 1), at('new', 2), at('rescued', 3), at('rescued2', 4)];
assert.deepEqual(ids(libraryOrder(saved.slice(0, 2), [])), ['new', 'old']);
assert.deepEqual(ids(libraryOrder(saved.slice(0, 3), ['rescued'])), ['new', 'old', 'rescued']);
assert.deepEqual(ids(libraryOrder(saved, ['rescued', 'rescued2'])), ['new', 'old', 'rescued', 'rescued2']);

// Umhangwahl: mit Umhang von hinten, ohne von vorn, immer vorwärts gedreht.
const PI = Math.PI;
assert.equal(capeFacing(0, true, false), PI);
assert.equal(capeFacing(0, false, false), 0);
assert.equal(capeFacing(PI, false, false), 2 * PI);
assert.equal(capeFacing(2 * PI, true, false), 3 * PI);
// Schon auf der Seite: ohne eigenes Drehen bleibt die Vorgabe, danach ist sie eine neue, sonst drehte die Bühne nicht zurück.
assert.equal(capeFacing(PI, true, false), PI);
assert.equal(capeFacing(3 * PI, true, false), 3 * PI);
assert.equal(capeFacing(PI, true, true), 3 * PI);
assert.equal(capeFacing(0, false, true), 2 * PI);
// Das Ersatzbild dreht die Vorgabe selbst, sie liegt dann zwischen den Seiten.
assert.equal(capeFacing(PI / 8, true, false), PI);
assert.equal(capeFacing(PI + PI / 8, true, false), 3 * PI);
console.log('skinLooks ok');
