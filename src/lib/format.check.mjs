// Run: node src/lib/format.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import {
  autoMemoryMb, dayLabel, dayStart, formatCount, formatDate, formatPlaytime, formatSize, formatTime, maxMemoryMb, memoryAdvice, memoryTooHigh,
  relativeTime, shortPaths,
} from './format.ts';
import { setCurrentLanguage } from '../i18n/core.ts';
import { lightOfDayTime } from './time.ts';

assert.equal(autoMemoryMb(16384), 8192);
assert.equal(autoMemoryMb(32768), 8192, 'höchstens 8 GB');
assert.equal(autoMemoryMb(3000), 2048, 'mindestens 2 GB');
assert.equal(autoMemoryMb(12000), 6144, 'Hälfte, auf 512 gerundet');
assert.equal(maxMemoryMb(16384), 14336);
assert.equal(maxMemoryMb(16000), 13824, 'abgerundet auf 512');
assert.equal(maxMemoryMb(3000), 2048);
assert.ok(memoryTooHigh(12800, 16384) && !memoryTooHigh(12288, 16384));
assert.equal(memoryAdvice(12, 300), 'manyMods', 'große Packs: Empfehlung, kein „bringt nichts“');
assert.equal(memoryAdvice(4, 151), 'manyMods');
assert.equal(memoryAdvice(12, 10), 'fewMods', 'wenige Mods und viel RAM');
assert.equal(memoryAdvice(8, 10), null, 'bis 8 GB ist es in Ordnung');
assert.equal(memoryAdvice(12, 80), null, 'mittlere Packs: kein Urteil');
assert.equal(memoryAdvice(12, undefined), null, 'Standard für alle: kein Urteil');
assert.equal(formatPlaytime(59), 'unter 1 Min.');
assert.equal(formatPlaytime(45 * 60 + 59), '45 Min.', 'Minuten abgerundet');
assert.equal(formatPlaytime(3.5 * 3600), '3,5 Std.');
assert.equal(formatPlaytime(37 * 3600 + 25 * 60), '37 Std.', 'ab 10 Stunden ganze Stunden');
assert.equal(formatPlaytime(1200 * 3600), '1.200 Std.');
assert.equal(formatSize(512), '512 Bytes');
assert.equal(formatSize(850 * 1024), '850 KB');
assert.equal(formatSize(12.4 * 1024 * 1024), '12,4 MB', 'unter 100 eine Nachkommastelle');
assert.equal(formatSize(182.6 * 1024 * 1024), '183 MB');
assert.equal(formatSize(3 * 1024 ** 3), '3 GB');
assert.equal(formatCount(3480), '3 480', 'schmales Leerzeichen statt Punkt');
// Lange Pfade: nur der letzte Teil bleibt, alles darum herum auch.
assert.equal(shortPaths('libraries/com/mojang/brigadier/1.3.10/brigadier-1.3.10.jar ließ sich nicht laden (HTTP 404)'), '…/brigadier-1.3.10.jar ließ sich nicht laden (HTTP 404)');
assert.equal(shortPaths('„C:\\Users\\a\\mods\\x.jar“ fehlt'), '„…\\x.jar“ fehlt', 'Anführungszeichen bleiben');
assert.equal(shortPaths('https://example.org/a/b.zip antwortet nicht'), '…/b.zip antwortet nicht');
assert.equal(shortPaths('mods/config/x.toml und 1/2'), 'mods/config/x.toml und 1/2', 'kurze Pfade bleiben ganz');
assert.equal(shortPaths('C:\\Users\\Max Mustermann\\Documents\\Pumpkin Launcher\\Instances\\abc\\mods\\x.jar fehlt'), '…\\x.jar fehlt', 'Leerzeichen in Ordnern');
assert.equal(shortPaths('/Users/a/Library/Application Support/launcher/cache/x.jar fehlt'), '…/x.jar fehlt');
assert.equal(shortPaths('C:\\a\\b\\x.jar nach D:\\c d\\e\\y.jar'), '…\\x.jar nach …\\y.jar', 'zwei Pfade bleiben zwei');
assert.equal(shortPaths('/a/b/x.jar und mods/y.jar'), '…/x.jar und mods/y.jar', 'der Satz hinter der Datei bleibt');
assert.equal(shortPaths('Kein Pfad.'), 'Kein Pfad.');
// Tage laut lokaler Zeitzone; 29.03.2026 ist in Europa der Tag der Zeitumstellung (23 Stunden).
const noon = new Date(2026, 2, 30, 12).getTime();
assert.equal(dayStart(noon), new Date(2026, 2, 30).getTime());
assert.equal(dayStart(new Date(2026, 2, 30, 23, 59, 59).getTime()), new Date(2026, 2, 30).getTime(), 'bis Mitternacht derselbe Tag');
assert.equal(dayLabel(new Date(2026, 2, 30).getTime(), noon), 'Heute');
assert.equal(dayLabel(new Date(2026, 2, 29).getTime(), noon), 'Gestern', 'auch über die Zeitumstellung');
assert.equal(dayLabel(new Date(2026, 2, 28).getTime(), noon), '28. März 2026');

// Uhrzeit aus einem Zeitstempel (nicht die Dauer seit 1970), in der Ortszeit.
const morning = new Date(2026, 2, 30, 9, 5, 59).getTime();
assert.equal(formatTime(morning), '09:05');

// Unter einer Minute „gerade eben“, in beide Richtungen; ab einer Minute zählt sie.
assert.equal(relativeTime(Date.now()), 'gerade eben');
assert.equal(relativeTime(Date.now() - 59_000), 'gerade eben');
assert.equal(relativeTime(Date.now() + 59_000, true), 'gerade eben');
assert.equal(relativeTime(Date.now() - 61_000), 'vor 1 Minute');

// Englisch: dieselben Zahlen, andere Wörter und Intl-Formate.
setCurrentLanguage('en');
assert.equal(formatPlaytime(59), 'under 1 min');
assert.equal(formatPlaytime(45 * 60 + 59), '45 min', 'Minuten abgerundet');
assert.equal(formatPlaytime(3.5 * 3600), '3.5 h');
assert.equal(formatPlaytime(1200 * 3600), '1,200 h');
assert.equal(formatSize(512), '512 bytes');
assert.equal(formatSize(12.4 * 1024 * 1024), '12.4 MB');
assert.equal(formatCount(3480), '3,480', 'Komma bleibt');
assert.equal(formatDate(noon), 'Mar 30, 2026');
assert.equal(formatTime(morning), '09:05 AM');
assert.equal(relativeTime(Date.now()), 'just now');
assert.equal(dayLabel(new Date(2026, 2, 30).getTime(), noon), 'Today');
assert.equal(dayLabel(new Date(2026, 2, 29).getTime(), noon), 'Yesterday');
assert.equal(dayLabel(new Date(2026, 2, 28).getTime(), noon), 'Mar 28, 2026');

// Licht einer Welt nach ihrer Tageszeit, an beiden Seiten jeder Grenze.
assert.deepEqual([0, 6000, 10999, 23000, 23999].map(lightOfDayTime), ['day', 'day', 'day', 'day', 'day']);
assert.deepEqual([11000, 12999].map(lightOfDayTime), ['evening', 'evening']);
assert.deepEqual([13000, 18000, 22999].map(lightOfDayTime), ['night', 'night', 'night']);
assert.equal(lightOfDayTime(null), null);
console.log('format ok');
