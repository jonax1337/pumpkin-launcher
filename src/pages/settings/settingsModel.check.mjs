// Run: node src/pages/settings/settingsModel.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import { textSizeForKey, textSizeNotice } from './areas.ts';
import { edgeLimit, matchesQuery, modelEdges, pathParts } from './settingsModel.ts';

// Strg + / - / 0 gehen die Textgrößen wie einen Zoom durch und bleiben an den Enden stehen.
assert.equal(textSizeForKey('m', '+'), 'l');
assert.equal(textSizeForKey('l', '='), 'xl', 'ohne Umschalt liegt dort "="');
assert.equal(textSizeForKey('xl', '+'), 'xl');
assert.equal(textSizeForKey('xl', '-'), 'l');
assert.equal(textSizeForKey('l', '_'), 'm');
assert.equal(textSizeForKey('m', '-'), 'm');
assert.equal(textSizeForKey('xl', '0'), 'm');
assert.equal(textSizeForKey('l', 'a'), null);
assert.equal(textSizeForKey('l', '1'), null, 'Strg+Zahl wechselt den Bereich');

// Nach der Taste wird die Größe genannt; steht sie schon am Ende, auch das.
assert.equal(textSizeNotice('m', 'l', '+'), 'pages.settings.textSizeNow');
assert.equal(textSizeNotice('xl', 'xl', '+'), 'pages.settings.textSizeMax');
assert.equal(textSizeNotice('xl', 'xl', '='), 'pages.settings.textSizeMax');
assert.equal(textSizeNotice('m', 'm', '-'), 'pages.settings.textSizeMin');
assert.equal(textSizeNotice('m', 'm', '0'), 'pages.settings.textSizeNow', 'Strg+0 bei normaler Größe ist kein Ende');

// Ein Pfad bricht nur nach einem Trennzeichen um, Leerzeichen bleiben im Stück.
assert.deepEqual(pathParts('C:\\Users\\Pumpkin Launcher\\Instances'), ['C:\\', 'Users\\', 'Pumpkin Launcher\\', 'Instances']);
assert.deepEqual(pathParts('/home/steve/'), ['/', 'home/', 'steve/']);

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

// Die größte Kante steht schon vor der Messung fest (Anzahl und Breite) und wird nie überschritten.
assert.equal(edgeLimit(4, 424), 150);
assert.equal(Math.round(modelEdges([1_000_000_000, 1, 1, 1], 424)[0]), 150);
assert.equal(edgeLimit(9, 2000), undefined);
assert.equal(edgeLimit(0, 800), undefined);
// Bei größerer Schrift braucht jeder Name mehr Platz: früher zur Liste.
assert.ok(modelEdges([100, 100, 100], 210));
assert.equal(modelEdges([100, 100, 100], 210, 1.25), undefined);

// Liste statt Modelle: nichts da, nichts belegt, mehr als acht oder zu schmal.
assert.equal(modelEdges([], 800), undefined);
assert.equal(modelEdges([0, 0], 800), undefined);
assert.equal(modelEdges(Array(9).fill(100), 2000), undefined);
assert.ok(modelEdges(Array(8).fill(100), 2000));
assert.equal(modelEdges([100, 100, 100], 190), undefined);

console.log('settingsModel.check: ok');
