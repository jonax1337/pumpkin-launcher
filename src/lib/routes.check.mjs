// Run: node src/lib/routes.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import {
  discoverUrl, instanceUrl, newInstanceUrl, readDiscoverParams, readInstanceLayer, readInstanceTab, readNewInstanceStart, readSettingsOption, readSettingsSection, settingsUrl,
} from './routes.ts';

const params = (url) => new URL(url, 'app://launcher').searchParams;

// Neue Instanz: jede Adresse, die der Absender baut, liest die Seite wieder als derselbe Start.
assert.equal(newInstanceUrl(), '/instances/new');
assert.equal(newInstanceUrl({ type: 'import' }), '/instances/new?start=import');
assert.equal(newInstanceUrl({ type: 'file', path: '' }), '/instances/new?start=file');
for (const start of [{ type: 'blank' }, { type: 'import' }, { type: 'file', path: '' }, { type: 'file', path: 'C:\\Spiele\\Mein Pack & mehr.mrpack' }]) {
  assert.deepEqual(readNewInstanceStart(params(newInstanceUrl(start))), start);
}
assert.deepEqual(readNewInstanceStart(params('/instances/new?start=gibtsnicht')), { type: 'blank' });

// Entdecken: „alle Quellen“ bleibt aus der Adresse, jede einzelne Quelle nicht; ein Projekt nennt seine Quelle als „anbieter“.
assert.equal(discoverUrl(), '/discover');
assert.equal(discoverUrl({ tab: 'mod', source: 'all' }), '/discover?tab=mod');
assert.equal(discoverUrl({ tab: 'mod', source: 'modrinth' }), '/discover?tab=mod&quelle=modrinth');
assert.equal(
  discoverUrl({ tab: 'modpack', project: 'abc', projectSource: 'curseforge' }),
  '/discover?tab=modpack&projekt=abc&anbieter=curseforge',
);
const ftbPack = { tab: 'modpack', source: 'ftb', project: 'abc', projectSource: 'ftb' };
assert.deepEqual(readDiscoverParams(params(discoverUrl(ftbPack))), { ...ftbPack, query: null, instance: null, world: null });
// Mit Ziel: die Instanz, für die gesucht wird.
assert.equal(readDiscoverParams(params(discoverUrl({ tab: 'mod', instance: 'x1' }))).instance, 'x1');
// Mit Welt: der Ordnername kommt unverändert zurück; ohne Instanz steht sie nicht in der Adresse.
assert.equal(readDiscoverParams(params(discoverUrl({ tab: 'datapack', instance: 'x1', world: 'Neue Welt & mehr' }))).world, 'Neue Welt & mehr');
assert.equal(discoverUrl({ world: 'Neue Welt' }), '/discover');
// Ohne Projekt gibt es keinen Anbieter in der Adresse.
assert.equal(discoverUrl({ source: 'ftb', projectSource: 'ftb' }), '/discover?quelle=ftb');
// Suchbegriff: wird kodiert und kommt unverändert zurück; leer steht nicht in der Adresse.
assert.equal(discoverUrl({ query: 'Sodium & Co' }), '/discover?suche=Sodium+%26+Co');
assert.equal(readDiscoverParams(params(discoverUrl({ query: 'Sodium & Co' }))).query, 'Sodium & Co');
assert.equal(discoverUrl({ query: '' }), '/discover');

// Instanz: der Aufbau ist der Standard, unbekannte Reiter und Schichten fallen auf ihn zurück.
assert.equal(instanceUrl('x1'), '/instances/x1');
assert.equal(instanceUrl('x1', 'content'), '/instances/x1');
assert.equal(instanceUrl('x1', 'console'), '/instances/x1?tab=console');
assert.equal(readInstanceTab(params(instanceUrl('x1', 'worlds'))), 'worlds');
assert.equal(readInstanceTab(params('/instances/x1?tab=gibtsnicht')), 'content');
assert.equal(readInstanceLayer(params(instanceUrl('x1', 'content', 'loader'))), 'loader');
assert.equal(readInstanceLayer(params('/instances/x1?layer=gibtsnicht')), null);
// Eine Schicht gibt es nur im Aufbau.
assert.equal(instanceUrl('x1', 'worlds', 'loader'), '/instances/x1?tab=worlds');

// Einstellungen: ohne oder mit unbekanntem Abschnitt der erste.
assert.equal(settingsUrl(), '/settings');
assert.equal(readSettingsSection(params(settingsUrl('storage'))), 'storage');
assert.equal(readSettingsSection(params('/settings?section=gibtsnicht')), 'accounts');
// „Zeigen“ trägt die Einstellung mit; ohne sie nennt die Adresse keine.
assert.equal(settingsUrl('storage'), '/settings?section=storage');
assert.equal(readSettingsOption(params(settingsUrl('game', 'settings.discord.label'))), 'settings.discord.label');
assert.equal(readSettingsOption(params(settingsUrl('game'))), null);
console.log('routes ok');
