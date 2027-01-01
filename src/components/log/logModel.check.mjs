// Selbstprüfung der Protokoll-Einträge: `node src/components/log/logModel.check.mjs`
import assert from "node:assert/strict";
import { buildEntries, findEntry, searchPattern } from "./logModel.ts";

const lines = (...texts) => texts.map((line, id) => ({ id, line, stream: "stdout", tone: /\/ERROR\]/.test(line) ? "error" : /\/WARN\]/.test(line) ? "warn" : "normal" }));
const stderr = (id, line) => ({ id, line, stream: "stderr", tone: "error" });

// latest.log: Zeit und Thread/Stufe gehen aus der Meldung, der Stacktrace bleibt beim Eintrag.
const [first, crash, after] = buildEntries(lines(
  "[16:48:00] [main/INFO]: Loading Minecraft",
  "[16:48:05] [Server thread/ERROR]: Encountered an unexpected exception",
  "java.lang.OutOfMemoryError: Java heap space",
  "\tat net.minecraft.Chunk.copy(Chunk.java:386)",
  "Caused by: java.lang.IllegalStateException: full",
  "[16:48:06] [Server thread/INFO]: Stopping server",
));
assert.deepEqual([first.time, first.level, first.source, first.text, first.trace], ["16:48:00", "info", "main/INFO", "Loading Minecraft", []]);
assert.equal(crash.level, "error");
assert.deepEqual(crash.trace, ["java.lang.OutOfMemoryError: Java heap space", "at net.minecraft.Chunk.copy(Chunk.java:386)", "Caused by: java.lang.IllegalStateException: full"]);
assert.equal(after.text, "Stopping server");

// Live aus Mojangs XML: ohne Zeit, die Ausnahme trägt denselben Vorsatz wie die Meldung davor.
const live = buildEntries(lines("[Render thread/ERROR] Failed", "[Render thread/ERROR] java.net.SocketTimeoutException: Connect timed out", "\tat sun.nio.Net.connect(Net.java:1)", "[Render thread/ERROR] second message"));
assert.deepEqual(live.map((entry) => [entry.text, entry.trace.length]), [["Failed", 2], ["second message", 0]]);

// Ankunftszeit, wo die Zeile keine nennt; eigene Zeit geht vor.
const at = new Date(2026, 0, 2, 9, 5, 7).getTime();
assert.equal(buildEntries([{ ...lines("[main/INFO] a")[0], at }])[0].time, "09:05:07");
assert.equal(buildEntries([{ ...lines("[6:22:12 PM] [main/INFO]: a")[0], at }])[0].time, "6:22:12 PM");
assert.equal(buildEntries(lines("[27Sep2026 12:00:00.123] [main/INFO]: a"))[0].time, "12:00:00");

// stderr nach einer normalen Zeile ist ein eigener Fehler, sein Trace gehört zu ihm.
const mixed = buildEntries([...lines("[main/INFO] ok"), stderr(1, "java.lang.Error: boom"), stderr(2, "\tat a.B.c(B.java:1)")]);
assert.deepEqual(mixed.map((entry) => [entry.level, entry.trace.length]), [["info", 0], ["error", 1]]);

// Leere Zeilen sind kein Eintrag; verschachtelte Mod-Listen behalten ihre Ebene.
const mods = buildEntries(lines("[main/INFO] Loading 2 mods:", "\t- sodium 0.6", "\t\t- inner 1.0", ""));
assert.deepEqual([mods.length, mods[0].trace], [1, ["- sodium 0.6", "\t- inner 1.0"]]);

assert.equal(findEntry([first, crash, after], ["  java.lang.OutOfMemoryError: Java heap space  "]), crash);
assert.equal(findEntry([first, crash, after], ["", "not there"]), undefined);

assert.deepEqual("a.b(c) A.B".split(searchPattern("a.b")), ["", "a.b", "(c) ", "A.B", ""]);
assert.equal(searchPattern(""), null);
console.log("ok");
