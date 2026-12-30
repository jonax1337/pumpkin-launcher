// Run: node src/store/tasks.check.mjs (Node with TypeScript stripping).
import assert from 'node:assert/strict';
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

console.log('tasks.check: ok');
