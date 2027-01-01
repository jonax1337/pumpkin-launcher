// Run: node src/components/catalog/catalogModel.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import { addressParams, readAddress } from './address.ts';
import { compareMc, isPackFile, mcSpan, mergeSearches, misfitOf, newFromPack, undoAdd, withInstance } from './catalogModel.ts';

// ---------- Adresse ----------
const read = (search) => readAddress(new URLSearchParams(search));
const again = (address) => readAddress(new URLSearchParams(addressParams(address)));

assert.equal(read('').aims, null, 'ohne Angabe gilt die aktuelle Instanz');
assert.deepEqual(read('ziel=ohne').aims, [], '„ohne“ ist kein Name einer Instanz');
assert.deepEqual(read('ziel=a,b').aims, ['a', 'b']);
assert.equal(read('tab=quatsch').type, null);
assert.equal(read('quelle=quatsch').source, 'all');
assert.equal(read('projekt=x').projectSource, 'modrinth');
const full = {
  type: 'datapack', source: 'modrinth', project: 'x1', projectSource: 'modrinth', query: 'Wasser & Co', aims: ['a'], world: 'Neue Welt',
  category: 'magic', version: '1.21.4', loader: 'fabric', misfits: true,
};
assert.deepEqual(again(full), full);
assert.deepEqual(again({ ...full, aims: [], world: null }).aims, []);

// ---------- Was passt ----------
assert.ok(compareMc('1.21', '1.21.4') < 0);
assert.ok(compareMc('1.9', '1.21') < 0, 'Zahlen, keine Zeichen');
assert.ok(compareMc('26.1', '1.21.11') > 0);
assert.deepEqual(mcSpan(['1.21.4', '1.9', '24w10a', '1.21']), { from: '1.9', to: '1.21.4' });
assert.deepEqual(mcSpan(['24w10a']), { from: '24w10a', to: '24w10a' });
assert.equal(mcSpan([]), null);

const version = (loaders, ...game_versions) => ({ loaders, game_versions });
const fabricMod = [version(['fabric'], '1.20.1'), version(['fabric'], '1.21', '1.21.4'), version(['neoforge'], '1.21.8')];
assert.equal(misfitOf(fabricMod, { mc: '1.21.4', loader: 'fabric' }), null);
assert.equal(misfitOf(fabricMod, { mc: '1.21.4', loader: 'quilt' }), null, 'Quilt lädt Fabric-Mods');
assert.deepEqual(misfitOf(fabricMod, { mc: '1.21.4', loader: 'vanilla' }), { type: 'needsLoader' });
assert.deepEqual(misfitOf(fabricMod, { mc: '1.21.4', loader: 'forge' }), { type: 'loaders', loaders: ['fabric', 'neoforge'] });
assert.deepEqual(misfitOf(fabricMod, { mc: '1.19.2', loader: 'fabric' }), { type: 'from', version: '1.20.1' });
assert.deepEqual(misfitOf(fabricMod, { mc: '1.21.8', loader: 'fabric' }), { type: 'until', version: '1.21.4' }, 'nur Versionen für den Loader zählen');
assert.deepEqual(misfitOf(fabricMod, { mc: '1.20.4', loader: 'fabric' }), { type: 'notFor', version: '1.20.4' });
assert.deepEqual(misfitOf([version(['minecraft'], '1.21')], { mc: '1.20', loader: null }), { type: 'only', version: '1.21' });

// ---------- Rückgängig ----------
const mod = (id, more = {}) => ({
  id, name: id, version: '1', fileName: id + '.jar', source: { type: 'modrinth', projectId: 'p-' + id, versionId: 'v' }, enabled: true, pinned: false, requiredBy: [], ...more,
});
const api = mod('api'), iris = mod('iris', { enabled: false });
const added = [mod('api', { requiredBy: ['p-shader', 'p-other'] }), mod('iris'), mod('shader'), mod('dep', { requiredBy: ['p-shader'] })];
assert.deepEqual(undoAdd(added, [mod('api', { requiredBy: ['p-other'] }), iris], added, ['iris']), [mod('api', { requiredBy: ['p-other'] }), iris]);
const later = mod('later');
assert.deepEqual(undoAdd([...added, later], [api], added).map((m) => m.id), ['api', 'later'], 'Späteres bleibt');
const newer = mod('api', { version: '2', fileName: 'api-2.jar' });
assert.deepEqual(undoAdd([newer], [api], [newer]), [api], 'ein Versionswechsel geht zurück');

// ---------- Datenpakete im Ordner ----------
assert.ok(isPackFile('Terralith_1.21_v2.5.8.zip', 'Terralith'));
assert.ok(isPackFile('veinminer.zip', 'VeinMiner'));
assert.ok(!isPackFile('Terralith Nether Addon.zip', 'Terralith'), 'ein anderes Paket mit demselben Anfang');
assert.ok(!isPackFile('Better Terralith.zip', 'Terralith'));
assert.ok(!isPackFile('irgendwas.zip', '!!!'));

// ---------- Treffer mischen ----------
const hit = (project_id, downloads = 0, source = 'modrinth') => ({ project_id, downloads, source });
const ids = (hits) => hits.map((h) => h.project_id);
assert.deepEqual(ids(mergeSearches([], 'relevance')), []);
assert.deepEqual(ids(mergeSearches([[[hit('a'), hit('b')]], [[hit('c'), hit('a')]]], 'relevance')), ['a', 'c', 'b']);
assert.deepEqual(ids(mergeSearches([[[hit('a', 1)]], [[hit('b', 9)]]], 'downloads')), ['b', 'a']);
assert.deepEqual(ids(mergeSearches([[[hit('a', 5)], [hit('z', 99)]]], 'downloads')), ['a', 'z'], 'Nachgeladenes schiebt sich nicht davor');
assert.equal(mergeSearches([[[hit('1', 0, 'ftb'), hit('1', 0, 'technic')]]], 'relevance').length, 2, 'gleiche Nummer, andere Quelle');

// ---------- Liste nach einem Lauf ----------
const [first, second] = [{ id: 'a', mods: [] }, { id: 'b', mods: [] }];
const changed = { id: 'a', mods: ['sodium'] };
assert.deepEqual(withInstance([first, second], changed), [changed, second], 'gleicher Platz, neuer Stand');
assert.deepEqual(withInstance([first], second), [first, second], 'eine neue Instanz kommt hinten an');
assert.deepEqual(withInstance([], first), [first]);

// ---------- Gerade angelegtes Modpack ----------
const packed = (id, projectId, type = 'modrinth') => ({ id, modpack: { type, projectId } });
const owned = [packed('old', 'p'), packed('file', 'p', 'file'), { id: 'own', modpack: null }, packed('other', 'q')];
assert.equal(newFromPack(owned, 'p', ['old']), undefined, 'Abbruch oder Fehler: nichts Neues');
assert.equal(newFromPack([...owned, packed('new', 'p')], 'p', ['old']).id, 'new');
assert.equal(newFromPack([packed('ftb', 7, 'ftb')], '7', []).id, 'ftb', 'Nummern als Zeichenkette');

console.log('catalogModel.check: ok');
