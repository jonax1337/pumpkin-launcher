// Run: node src/store/tasks.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
import { jobOn } from './contentQueue.ts';
import { useTasks } from './tasks.ts';

const state = () => useTasks.getState();
const labels = () => state().history.map((task) => task.label);

let attempts = 0;
state().push({ label: 'done', sub: '', state: 'done' });
const failed = state().push({ label: 'failed', sub: 'offline', state: 'fail', retry: () => attempts++ });
state().push({ label: 'no retry', sub: 'broken', state: 'fail' });

state().retry(failed);
state().retry(failed);
assert.equal(attempts, 1, 'a second click must not start the operation again');
assert.deepEqual(labels(), ['no retry', 'done'], 'the old failure row is gone once it is retried');

state().retry(state().history[0].id);
assert.deepEqual(labels(), ['no retry', 'done'], 'a failure without retry stays');

state().clearDone();
assert.deepEqual(labels(), ['no retry'], 'clearing finished tasks keeps the failures');

state().remove(state().history[0].id);
assert.deepEqual(labels(), []);

// Eine gescheiterte Installation oder ein gescheiterter Start bleibt unmarkiert, bis das Menü offen war.
state().push({ label: 'other', sub: '', state: 'done' });
state().push({ label: 'Survival', sub: 'offline', state: 'fail', failedRun: 'inst-a' });
state().push({ label: 'Sodium', sub: 'offline', state: 'fail' });
assert.deepEqual(state().history.map((task) => !!task.seen), [false, false, false]);
state().markSeen();
assert.deepEqual(state().history.map((task) => !!task.seen), [true, true, false], 'only failures are marked');

// Je Instanz eine solche Zeile: ein neuer Fehler ersetzt sie und ist wieder ungesehen.
state().push({ label: 'Survival', sub: 'disk full', state: 'fail', failedRun: 'inst-a' });
assert.deepEqual(labels(), ['Survival', 'Sodium', 'other']);
assert.equal(state().history[0].sub, 'disk full');
assert.equal(!!state().history[0].seen, false);

// „Erneut versuchen“ kann noch warten müssen; erst der neue Versuch räumt die Zeile weg.
let asked = 0;
const blocked = state().push({ label: 'Survival', sub: 'offline', state: 'fail', failedRun: 'inst-a', retry: () => asked++ });
state().retry(blocked);
assert.equal(asked, 1);
assert.deepEqual(labels(), ['Survival', 'Sodium', 'other']);

// Ein neuer Versuch räumt sie weg, die Fehler anderer Vorgänge bleiben.
state().push({ label: 'Create', sub: '', state: 'fail', failedRun: 'inst-b' });
state().clearFailedRun('inst-a');
assert.deepEqual(labels(), ['Create', 'Sodium', 'other']);

const idle = { label: null, instanceIds: [] };
const waiting = [{ id: '1', target: 'a', label: 'Export', instanceIds: ['x', 'y'], start: async () => {} }, { id: '2', target: 'b', label: 'New pack', start: async () => {} }];
assert.equal(jobOn('x', idle, []), null);
assert.deepEqual(jobOn('y', idle, waiting), { label: 'Export', queued: true }, 'every instance of a waiting job is taken, not only the first');
assert.deepEqual(jobOn('x', { label: 'Update', instanceIds: ['x'] }, waiting), { label: 'Update', queued: false }, 'the running job is named before a waiting one');
assert.equal(jobOn('z', { label: 'Update', instanceIds: ['x'] }, waiting), null, 'jobs on other instances do not matter');

console.log('tasks.check: ok');
