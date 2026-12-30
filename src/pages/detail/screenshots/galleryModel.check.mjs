// Prüft die Aufteilung der Bilderseite: node src/pages/detail/screenshots/galleryModel.check.mjs
import assert from "node:assert/strict";
import { setCurrentLanguage } from "../../../i18n/core.ts";
import { dayName, galleryParts, pickShot } from "./galleryModel.ts";

/** Bilder eines Tages im Juli 2026; die Nummer ist der Name. */
const day = (date, count) => Array.from({ length: count }, (_, i) => ({ takenAt: new Date(2026, 6, date, 20, 0, -i).getTime(), name: `${date}-${i}` }));
const layout = (shots) => galleryParts(shots).map((part) => part.rows.map((row) => `${row.kind}:${row.shots.length}`).join(" "));

assert.deepEqual(layout([]), []);
assert.deepEqual(layout(day(9, 1)), ["one:1"]);
assert.deepEqual(layout(day(9, 2)), ["two:2"]);
assert.deepEqual(layout(day(9, 3)), ["side3:3"]);
assert.deepEqual(layout(day(9, 4)), ["side4:4"]);
assert.deepEqual(layout(day(9, 5)), ["two:2 three:3"]);
assert.deepEqual(layout(day(9, 9)), ["side3:3 three:3 three:3"]);

// Zwei aufeinanderfolgende Tage mit je einem Bild teilen sich eine Reihe, ein dritter steht allein.
const single = [...day(9, 1), ...day(8, 1), ...day(7, 1)];
assert.deepEqual(layout(single), ["two:2", "one:1"]);
assert.equal(galleryParts(single)[0].days.length, 2);
// Ein voller Tag dazwischen verhindert das Zusammenlegen.
assert.deepEqual(layout([...day(9, 1), ...day(8, 2), ...day(7, 1)]), ["one:1", "two:2", "one:1"]);

setCurrentLanguage("de");
const now = new Date(2026, 6, 9, 12).getTime();
assert.equal(dayName(new Date(2026, 6, 9, 23).getTime(), now), "Heute");
assert.equal(dayName(new Date(2026, 6, 8, 1).getTime(), now), "Gestern");
assert.equal(dayName(new Date(2026, 5, 27).getTime(), now), "27. Juni");
assert.equal(dayName(new Date(2025, 0, 1).getTime(), now), "1. Januar 2025");
setCurrentLanguage("en");
assert.equal(dayName(new Date(2026, 5, 27).getTime(), now), "June 27");

const names = ["a", "b", "c", "d"];
const picked = (...args) => [...pickShot(...args)].sort().join("");
assert.equal(picked(new Set(), names, "b", null, false), "b");
assert.equal(picked(new Set(["b"]), names, "b", "b", false), "");
assert.equal(picked(new Set(["a"]), names, "c", "a", true), "abc");
// Rückwärts, und was schon gewählt war, bleibt.
assert.equal(picked(new Set(["d"]), names, "a", "c", true), "abcd");
// Umschalt ohne vorigen Klick ist ein gewöhnlicher Klick.
assert.equal(picked(new Set(), names, "c", null, true), "c");

console.log("galleryModel: ok");
