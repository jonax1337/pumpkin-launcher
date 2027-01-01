// Run: node src/components/accounts/accountModel.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import { headPixels, invalidNameReason, keyOf, microsoftAddKey, pickLaunchAccount } from './accountModel.ts';

const ms = { kind: 'microsoft', id: 'm1', username: 'Alex' };
const offline = { kind: 'offline', name: 'Steve' };
const known = [ms, offline];

assert.equal(keyOf(ms), 'ms:m1');
assert.equal(keyOf(offline), 'off:Steve');

// „Weiteres Microsoft-Konto“ nur, wenn es schon eines gibt; Spielernamen zählen nicht.
assert.equal(microsoftAddKey([]), 'components.account.msLogin');
assert.equal(microsoftAddKey([offline]), 'components.account.msLogin');
assert.equal(microsoftAddKey(known), 'accounts.addMicrosoft');

// Das eigene Konto der Instanz gewinnt gegen das aktive: Der Beitritt prüft dieses, nicht das aktive Konto.
assert.equal(pickLaunchAccount(known, 'off:Steve', ms), offline);
assert.equal(pickLaunchAccount(known, 'ms:m1', offline), ms);

// Ohne eigenes Konto, oder wenn es nicht mehr existiert, startet das aktive.
assert.equal(pickLaunchAccount(known, null, ms), ms);
assert.equal(pickLaunchAccount(known, 'ms:gone', offline), offline);
assert.equal(pickLaunchAccount([ms], 'off:Steve', ms), ms, 'ein Offline-Konto, das nicht mehr starten darf, zählt nicht');

// Gibt es kein nutzbares Konto, startet nichts.
assert.equal(pickLaunchAccount([], null, null), null);

// Warum ein abgelehnter Name nicht geht.
assert.equal(invalidNameReason(''), 'short');
assert.equal(invalidNameReason('ab'), 'short');
assert.equal(invalidNameReason('a'.repeat(17)), 'long');
assert.equal(invalidNameReason('a b'), 'chars');
assert.equal(invalidNameReason('Jörg'), 'chars');

/** Leere Textur; `paint` füllt ein Rechteck in Texturpixeln deckend in einer Farbe. */
function texture(rows, unit = 1) {
  const width = 64 * unit, height = rows * unit, data = new Uint8ClampedArray(width * height * 4);
  const paint = (u0, v0, w, h, [r, g, b], alpha = 255) => {
    for (let y = v0 * unit; y < (v0 + h) * unit; y++)
      for (let x = u0 * unit; x < (u0 + w) * unit; x++) data.set([r, g, b, alpha], (y * width + x) * 4);
  };
  return { width, height, data, paint };
}
const FACE = [200, 150, 100], HAT = [30, 40, 50];
const pixel = (head, x, y) => [...head.subarray((y * 8 + x) * 4, (y * 8 + x) * 4 + 4)];

// Das Gesicht, darüber nur die deckenden Pixel der Hutschicht.
for (const unit of [1, 2]) {
  const skin = texture(64, unit);
  skin.paint(8, 8, 8, 8, FACE);
  skin.paint(40, 8, 8, 2, HAT);
  const head = headPixels(skin);
  assert.equal(head.length, 8 * 8 * 4);
  assert.deepEqual(pixel(head, 0, 0), [...HAT, 255]);
  assert.deepEqual(pixel(head, 7, 1), [...HAT, 255]);
  assert.deepEqual(pixel(head, 0, 2), [...FACE, 255]);
  assert.deepEqual(pixel(head, 7, 7), [...FACE, 255]);
}

// Alter 64×32-Skin: eine durchgehend gefüllte Hutschicht ist keine, eine mit Löchern schon.
const legacy = texture(32);
legacy.paint(8, 8, 8, 8, FACE);
legacy.paint(32, 0, 32, 16, HAT);
assert.deepEqual(pixel(headPixels(legacy), 3, 3), [...FACE, 255]);
legacy.paint(32, 0, 1, 1, HAT, 0);
assert.deepEqual(pixel(headPixels(legacy), 3, 3), [...HAT, 255]);

console.log('accountModel.check: ok');
