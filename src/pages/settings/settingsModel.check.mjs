// Run: node src/pages/settings/settingsModel.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import { matchesQuery, modelEdges } from './settingsModel.ts';

// Suche: jedes Wort, in beliebiger Reihenfolge; Umlaute lassen sich umschreiben, in beide Richtungen.
assert.ok(matchesQuery('Fenstergröße Fenster', 'groesse'));
assert.ok(matchesQuery('Fenstergroesse', 'größe'));
assert.ok(matchesQuery('Arbeitsspeicher ram gb', 'GB ram'));
assert.ok(!matchesQuery('Arbeitsspeicher ram', 'ram java'), 'ein fehlendes Wort genügt nicht');

// Modelle: die Kante wächst mit der dritten Wurzel und endet bei 200 px.
assert.deepEqual(modelEdges([8000, 1000], 2000).map(Math.round), [200, 100]);
// Passen sie nicht in voller Größe, teilen sie sich die Breite ohne die Abstände.
assert.deepEqual(modelEdges([1000, 1000], 248).map(Math.round), [120, 120]);
// Ein sehr kleines Modell behält die Mindestgröße, die großen den Rest.
const [big, tiny] = modelEdges([1_000_000, 1], 300);
assert.equal(Math.round(tiny), 34);
assert.equal(Math.round(big), 200);

// Liste statt Modelle: nichts da, nichts belegt, mehr als acht oder zu schmal.
assert.equal(modelEdges([], 800), undefined);
assert.equal(modelEdges([0, 0], 800), undefined);
assert.equal(modelEdges(Array(9).fill(100), 2000), undefined);
assert.ok(modelEdges(Array(8).fill(100), 2000));
assert.equal(modelEdges([100, 100, 100], 190), undefined);

console.log('settingsModel.check: ok');
