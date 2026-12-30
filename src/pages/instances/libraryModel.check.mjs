// Run: node src/pages/instances/libraryModel.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import { hasFilters, matchesFilters, movedGroup, nearestInDirection, NO_FILTERS, orderedGroups, rangeBetween, sectionsOf, shelfSize, versionsOf } from './libraryModel.ts';

const inst = (id, name, minecraftVersion, loader, group = null) => ({ id, name, minecraftVersion, loader, group });
const survival = inst('a', 'Survival', '1.21.4', 'fabric', 'Freunde');
const create = inst('b', 'Create', '1.20.1', 'forge', 'Modpacks');
const vanilla = inst('c', 'Vanilla', '1.21.4', 'vanilla');

// Filter: Suche (Name, Loader, Version, Gruppe), Loader und Version wirken zusammen.
assert.ok(matchesFilters(survival, NO_FILTERS));
assert.ok(matchesFilters(survival, { ...NO_FILTERS, query: ' SURV ' }));
assert.ok(matchesFilters(create, { ...NO_FILTERS, query: '1.20' }));
assert.ok(!matchesFilters(create, { ...NO_FILTERS, loader: 'fabric' }));
assert.ok(matchesFilters(vanilla, { ...NO_FILTERS, version: '1.21.4' }));
assert.ok(!matchesFilters(create, { ...NO_FILTERS, version: '1.21.4' }));

assert.ok(matchesFilters(create, { ...NO_FILTERS, query: 'forge modpacks' }));
assert.ok(matchesFilters(survival, { ...NO_FILTERS, query: 'fabric 1.21' }));
assert.ok(!matchesFilters(survival, { ...NO_FILTERS, query: 'surv forge' }));
assert.ok(matchesFilters(vanilla, { ...NO_FILTERS, query: 'vanilla' }));
assert.ok(matchesFilters(vanilla, { ...NO_FILTERS, query: 'minecraft 1.21' }));

assert.ok(!hasFilters(NO_FILTERS));
assert.ok(!hasFilters({ ...NO_FILTERS, query: '  ' }));
assert.ok(hasFilters({ ...NO_FILTERS, version: '1.20.1' }));

// Versionen: einmal je Version, die höchste zuerst (numerisch, nicht alphabetisch).
assert.deepEqual(versionsOf([create, survival, vanilla, inst('d', 'Alt', '1.9', 'vanilla')]), ['1.21.4', '1.20.1', '1.9']);

// Gruppen: gewählte Reihenfolge zuerst, Neue und Unbekannte danach; Verschieben tauscht Nachbarn und hält am Rand an.
assert.deepEqual(orderedGroups(['A', 'B', 'C'], ['C', 'X', 'A']), ['C', 'A', 'B']);
assert.deepEqual(movedGroup(['A', 'B', 'C'], 'B', -1), ['B', 'A', 'C']);
assert.deepEqual(movedGroup(['A', 'B', 'C'], 'B', 1), ['A', 'C', 'B']);
assert.deepEqual(movedGroup(['A', 'B', 'C'], 'A', -1), ['A', 'B', 'C']);
assert.deepEqual(movedGroup(['A', 'B', 'C'], 'C', 1), ['A', 'B', 'C']);
assert.deepEqual(movedGroup(['A', 'B'], 'Z', 1), ['A', 'B']);

// Abschnitte: Reihenfolge der Gruppen, ohne Gruppe zuletzt, leere Abschnitte entfallen.
const sections = sectionsOf([survival, create, vanilla], ['Modpacks', 'Freunde', 'Leer']);
assert.deepEqual(sections.map(([group, members]) => [group, members.map((i) => i.id)]), [['Modpacks', ['b']], ['Freunde', ['a']], [null, ['c']]]);
assert.deepEqual(sectionsOf([survival], ['Freunde']).map(([group]) => group), ['Freunde']);

// Bereich (Umschalt-Klick): in beide Richtungen gleich, ohne bekannte Enden leer.
const ids = ['a', 'b', 'c', 'd'];
assert.deepEqual(rangeBetween(ids, 'b', 'd'), ['b', 'c', 'd']);
assert.deepEqual(rangeBetween(ids, 'd', 'b'), ['b', 'c', 'd']);
assert.deepEqual(rangeBetween(ids, 'a', 'a'), ['a']);
assert.deepEqual(rangeBetween(ids, 'a', 'z'), []);

// Regal: Wenige Instanzen werden groß und passen ganz ins Fenster, viele bekommen eine feste Spaltenzahl zum Scrollen.
const few = shelfSize([{ count: 2, closed: false }, { count: 2, closed: false }, { count: 3, closed: false }], 1440, 900, 56);
// 752 px Höhe, zwei Reihen mit Kopf: (752 - 2*48 - 28 - 2*54) / 2 / 0.86 = 302.
assert.deepEqual(few, { columns: 4, picture: 302 });
const many = shelfSize([{ count: 60, closed: false }], 1440, 900, 56);
assert.deepEqual(many, { columns: 5, picture: 243 });
// Zugeklappte Gruppen brauchen nur ihren Kopf: Der Rest darf wieder größer werden.
assert.ok(shelfSize([{ count: 60, closed: true }, { count: 3, closed: false }], 1440, 900, 56).picture > many.picture);
// Kleinstes Fenster: drei Spalten in der Breite.
assert.deepEqual(shelfSize([{ count: 30, closed: false }], 980, 620, 56), { columns: 3, picture: 273 });

// Pfeiltasten: der nächste in der Richtung, die Abweichung zur Seite zählt mehr; am Rand nichts.
const centers = [[100, 100], [300, 100], [100, 300], [320, 300]];
assert.equal(nearestInDirection(centers, 0, 'ArrowRight'), 1);
assert.equal(nearestInDirection(centers, 0, 'ArrowDown'), 2);
assert.equal(nearestInDirection(centers, 1, 'ArrowDown'), 3);
assert.equal(nearestInDirection(centers, 3, 'ArrowLeft'), 2);
assert.equal(nearestInDirection(centers, 0, 'ArrowLeft'), -1);
assert.equal(nearestInDirection(centers, 0, 'ArrowUp'), -1);

console.log('libraryModel.check.mjs: ok');
