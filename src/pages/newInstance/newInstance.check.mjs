// Prüft die reinen Regeln der Seite „Neue Instanz“. Run: node src/pages/newInstance/newInstance.check.mjs
import assert from 'node:assert/strict';
import { LANDSCAPES } from '../../stage/landscapes.ts';
import { cornerHeights, labelTops, openPlace } from './layerPlaces.ts';
import { candidatesOf, contentsOf, freshLandscapes, landscapeAmong, STARTERS, starterFits, usableLoader, usableStarter } from './ownPlan.ts';
import { updateName } from './updateNames.ts';

// ---------- Loader ----------
const states = (missing, unreachable = []) => (loader) => (missing.includes(loader) ? 'missing' : unreachable.includes(loader) ? 'unreachable' : 'ready');
assert.equal(usableLoader('neoforge', states([])), 'neoforge');
assert.equal(usableLoader('neoforge', states(['neoforge'])), 'fabric');
assert.equal(usableLoader('neoforge', states(['neoforge', 'fabric'])), 'forge');
assert.equal(usableLoader('fabric', states(['fabric', 'forge', 'quilt', 'neoforge'])), 'vanilla');
// Nicht erreichbar heißt unbekannt: Die Wahl bleibt stehen, statt still auf einen anderen Loader zu springen.
assert.equal(usableLoader('neoforge', states([], ['neoforge'])), 'neoforge');

// ---------- Landschaft ----------
assert.deepEqual(freshLandscapes(['village', 'snow', 'cave'], []), ['cave', 'snow', 'village']);
assert.deepEqual(freshLandscapes(['village', 'snow', 'cave'], ['cave', 'cave', 'snow']), ['village', 'snow', 'cave']);
// Dieselbe Kennung zeigt immer dieselbe Landschaft, und nur eine der vier seltensten.
assert.equal(landscapeAmong(LANDSCAPES, 5), LANDSCAPES[1]);
assert.equal(landscapeAmong(LANDSCAPES, 3), LANDSCAPES[3]);

// ---------- Startpakete ----------
const starter = (id) => STARTERS.find((s) => s.id === id);
const [SODIUM, EMBEDDIUM, LITHIUM, IRIS, COMPLEMENTARY, FABRIC_API] = ['AANobbMI', 'sk9rgfiA', 'gvQqBUqZ', 'YL57xq9U', 'HVnmMxH1', 'P7dR8mSH'];
const only = (...ids) => (id) => ids.includes(id);
const ids = (mods) => mods.map(({ id }) => id);
assert.deepEqual(ids(contentsOf(starter('speed'), 'fabric', only(SODIUM, LITHIUM, FABRIC_API))), [SODIUM, LITHIUM, FABRIC_API]);
// Forge bekommt den Zwilling, NeoForge ihn nur, wenn es Sodium für die Version nicht gibt.
assert.deepEqual(ids(contentsOf(starter('speed'), 'forge', only(SODIUM, EMBEDDIUM))), [EMBEDDIUM]);
assert.deepEqual(ids(contentsOf(starter('speed'), 'neoforge', only(SODIUM, EMBEDDIUM))), [SODIUM]);
assert.deepEqual(ids(contentsOf(starter('speed'), 'neoforge', only(EMBEDDIUM))), [EMBEDDIUM]);
assert.ok(!ids(candidatesOf(starter('speed'), 'neoforge')).includes(FABRIC_API));
assert.equal(starterFits(starter('speed'), 'fabric', only(LITHIUM)), false);
assert.equal(starterFits(starter('shader'), 'fabric', only(SODIUM, IRIS)), false);
assert.equal(starterFits(starter('shader'), 'fabric', only(SODIUM, IRIS, COMPLEMENTARY)), true);
assert.equal(starterFits(starter('none'), 'vanilla', only()), true);
assert.equal(usableStarter('shader', (id) => id !== 'shader'), 'speed');
assert.equal(usableStarter('shader', (id) => id === 'none'), 'none');
assert.equal(usableStarter('build', () => true), 'build');

// ---------- Beschriftungen ----------
assert.deepEqual(labelTops([400, 300, 200, 100], 54, 4), [373, 273, 173, 73]);
// Zu dicht: Die oberen behalten ihren Platz, die unteren rücken nach; keine steht über dem Rand.
assert.deepEqual(labelTops([120, 110, 100, 10], 54, 4), [189, 131, 73, 0]);
const place = openPlace(634, 650);
assert.ok(place.size > 0 && place.x > 0 && place.y > 112);
for (const landscape of LANDSCAPES) {
  const heights = cornerHeights(landscape, place);
  assert.ok(heights.every((y, i) => i === 0 || y < heights[i - 1]), `${landscape}: Die Ecken müssen nach oben steigen`);
}

// ---------- Namen der Updates ----------
assert.equal(updateName('1.21.5'), 'Spring to Life');
assert.equal(updateName('1.21.8'), 'Chase the Skies');
assert.equal(updateName('1.21'), 'Tricky Trials');
assert.equal(updateName('1.20.2'), 'Trails & Tales');
assert.equal(updateName('26.1.2'), 'Tiny Takeover');
assert.equal(updateName('1.7.10'), 'The Update that Changed the World');
// Ohne bekannten Namen bleibt die Spalte leer, auch bei künftigen Versionen.
assert.equal(updateName('1.3.2'), '');
assert.equal(updateName('26.9'), '');

console.log('newInstance: ok');
