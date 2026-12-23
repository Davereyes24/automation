import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { batchNotifications, coalesceInFlight } from './request-coalescing';

describe('shift-start request deduplication', () => {
  test('overlapping checks for one user share work, different users do not', async () => {
    let calls = 0;
    const run = coalesceInFlight(async (id: string) => { calls++; return id; });
    assert.deepEqual(await Promise.all([run('a'), run('a'), run('b')]), ['a', 'a', 'b']);
    assert.equal(calls, 2);
    await run('a');
    assert.equal(calls, 3);
  });
  test('failed requests can be retried', async () => {
    let calls = 0;
    const run = coalesceInFlight(async () => { if (++calls === 1) throw new Error('offline'); return true; });
    await assert.rejects(run('a'), /offline/);
    assert.equal(await run('a'), true);
  });
  test('a sync burst causes one refresh and cleanup prevents a later refresh', async () => {
    let calls = 0;
    const batch = batchNotifications(() => { calls++; }, 5);
    for (let i = 0; i < 100; i++) batch.schedule();
    await new Promise(resolve => setTimeout(resolve, 15));
    assert.equal(calls, 1);
    batch.schedule();
    batch.cancel();
    await new Promise(resolve => setTimeout(resolve, 15));
    assert.equal(calls, 1);
  });
});