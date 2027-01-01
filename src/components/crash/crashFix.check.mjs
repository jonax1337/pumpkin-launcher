// Selbstprüfung der Absturz-Regeln: `node src/components/crash/crashFix.check.mjs`
import assert from "node:assert/strict";
import { startFix } from "./crashFix.ts";

const found = (...actions) => ({ actions });
const raise = { type: "raiseMemory", suggestedMb: 6144 };
const java = { type: "useManagedJava" };
const repair = { type: "reinstallGameFiles" };
const own = { memoryMb: 4096, javaPath: "C:/java/javaw.exe" };

assert.equal(startFix(found(raise), own, ""), raise);
assert.equal(startFix(found(raise), { memoryMb: null, javaPath: null }, ""), raise);
// Schon erhöht: kein zweites Mal.
assert.equal(startFix(found(raise), { memoryMb: 6144, javaPath: null }, ""), null);
assert.equal(startFix(found(java), own, ""), java);
assert.equal(startFix(found(java), { memoryMb: null, javaPath: null }, ""), null);
// Der Java-Pfad des Launchers bliebe bestehen: nicht sicher behoben.
assert.equal(startFix(found(java), own, "C:/other/javaw.exe"), null);
assert.equal(startFix(found(repair), own, ""), repair);
// Suchen, Ausschalten und Hilfeseiten sind Vermutungen oder brauchen den Nutzer.
assert.equal(startFix(found({ type: "installDependency", projectQuery: "sodium" }, { type: "disableMod", modId: "a" }, { type: "openUrl", url: "x" }), own, ""), null);
assert.equal(startFix(found(), own, ""), null);
console.log("ok");
