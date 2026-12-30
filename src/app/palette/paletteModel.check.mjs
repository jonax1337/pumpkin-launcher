// Run: node src/app/palette/paletteModel.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import { arrangeItems, firstRunnableIndex, flattenSections, matchRank, moveActive, normalizeText } from './paletteModel.ts';

const run = { verb: 'Öffnen', run() {} };
const item = (id, name, extra = {}) => ({ id, group: 'actions', name, art: { icon: 'settings' }, first: run, ...extra });
const instance = (id, name, extra = {}) => item(id, name, { group: 'instances', ...extra });
const idsOf = (sections) => flattenSections(sections).map((entry) => entry.id);
const shape = (sections) => sections.map((section) => [section.id, section.items.map((entry) => entry.id)]);

// Normalisierung: Groß-/Kleinschreibung, Akzente und ß.
assert.equal(normalizeText('Über Café Straße'), 'uber cafe strasse');
assert.equal(matchRank('ÜBER', item('a', 'uber')), 0);
assert.equal(matchRank('strasse', item('a', 'Straße öffnen')), 0);

// Stufen: Namensanfang, Wortanfang (auch nach Bindestrich), mitten im Namen, nur in Zeile oder Suchbegriffen.
assert.equal(matchRank('fab', item('a', 'Fabric testen')), 0);
assert.equal(matchRank('fab', item('a', 'Create-Fabrik')), 1);
assert.equal(matchRank('abr', item('a', 'Fabric')), 2);
assert.equal(matchRank('fabric', item('a', 'Survival', { detail: 'Fabric 1.21.4' })), 3);
assert.equal(matchRank('welt', item('a', 'Survival', { keywords: ['Testwelt'] })), 3);
assert.equal(matchRank('forge', item('a', 'Fabric')), null);

// Kurze Eingaben gelten nur für den Namen.
assert.equal(matchRank('sp', item('a', 'Java', { detail: 'Spiel' })), null);
assert.equal(matchRank('spi', item('a', 'Java', { detail: 'Spiel' })), 3);

// Mehrere Wörter: jedes muss vorkommen, die Reihenfolge ist egal.
assert.equal(matchRank('survival play', item('a', 'Survival', { keywords: ['play'] })), 0);
assert.equal(matchRank('play forge', item('a', 'Play Fabric')), null);

// Abkürzung: Buchstaben in der Reihenfolge des Namens, erst ab drei Zeichen und nie über die Zeile darunter.
assert.equal(matchRank('pfb', item('a', 'Play Fabric')), 4);
assert.equal(matchRank('pf', item('a', 'Play Fabric')), null);
assert.equal(matchRank('fbz', item('a', 'Fabric')), null);
assert.equal(matchRank('server', item('a', 'Beim Start reservieren')), null, 'beginnt nicht wie der Name');
assert.equal(matchRank('pfb', item('a', 'Java', { detail: 'Play Fabric' })), null);
// Sie zählt nur, wenn nichts direkt passt.
const loose = [item('loose', 'Survival Create'), item('direct', 'Ordner svc')];
assert.deepEqual(idsOf(arrangeItems(loose, 'svc', [])), ['direct']);
assert.deepEqual(idsOf(arrangeItems(loose.slice(0, 1), 'svc', [])), ['loose']);

// Anordnung: feste Reihenfolge der Gruppen, auch wenn ein späterer Treffer besser ist; in der Gruppe nach Güte.
const mixed = [
  item('s', 'Fabric Einstellung', { group: 'settings' }),
  item('a', 'Zeig Fabric', { group: 'actions' }),
  item('n', 'Fabric Bereich', { group: 'areas' }),
  item('w', 'Fabric Welt', { group: 'worlds' }),
  instance('i1', 'Mein Fabric'),
  instance('i2', 'Fabric Test'),
];
assert.deepEqual(shape(arrangeItems(mixed, 'fabric', [])), [['instances', ['i2', 'i1']], ['worlds', ['w']], ['actions', ['a']], ['areas', ['n']], ['settings', ['s']]]);
assert.deepEqual(arrangeItems(mixed, 'nope', []), []);

// Je Gruppe höchstens fünf.
const many = Array.from({ length: 8 }, (_, at) => instance(`i${at}`, `Test ${at}`));
assert.deepEqual(idsOf(arrangeItems(many, 'test', [])), ['i0', 'i1', 'i2', 'i3', 'i4']);

// Gleiche Güte: der zuletzt benutzte zuerst, sonst die Reihenfolge der Quelle.
const twins = [item('a', 'Alpha'), item('b', 'Alpha'), item('c', 'Alpha')];
assert.deepEqual(idsOf(arrangeItems(twins, 'alpha', [])), ['a', 'b', 'c']);
assert.deepEqual(idsOf(arrangeItems(twins, 'alpha', ['c', 'b'])), ['c', 'b', 'a']);

// Leeres Feld: zuletzt Benutztes, dann die zuletzt gespielten Instanzen ohne Doppelung; nie gespielte fehlen.
const idle = [instance('p1', 'Eins', { played: true }), instance('p2', 'Zwei', { played: true }), instance('neu', 'Drei'), item('a', 'Aktion')];
assert.deepEqual(shape(arrangeItems(idle, '  ', [])), [['played', ['p1', 'p2']]]);
assert.deepEqual(shape(arrangeItems(idle, '', ['a', 'gone', 'p1'])), [['recent', ['a', 'p1']], ['played', ['p2']]]);
// Ist noch nichts gespielt oder benutzt, stehen die Instanzen da.
assert.deepEqual(shape(arrangeItems([instance('neu', 'Drei'), item('a', 'Aktion')], '', [])), [['instances', ['neu']]]);
assert.deepEqual(arrangeItems([item('a', 'Aktion')], '', []), []);

// Tastatur: Auf/Ab im Kreis, Pos1/Ende an den Enden, leere Liste bleibt bei 0.
assert.equal(moveActive(2, 3, 'down'), 0);
assert.equal(moveActive(0, 3, 'up'), 2);
assert.equal(moveActive(1, 3, 'home'), 0);
assert.equal(moveActive(0, 3, 'end'), 2);
assert.equal(moveActive(0, 0, 'down'), 0);

// Enter trifft den ersten Eintrag, der gerade etwas tun kann.
const blocked = item('p', 'Spielen', { first: undefined });
assert.equal(firstRunnableIndex([blocked, item('o', 'Öffnen')]), 1);
assert.equal(firstRunnableIndex([blocked]), 0);
assert.equal(firstRunnableIndex([]), 0);

console.log('paletteModel.check: ok');
