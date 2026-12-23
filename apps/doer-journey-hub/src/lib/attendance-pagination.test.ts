import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mapWithConcurrency, readAllPages, sproutToday } from './attendance-pagination';

describe('Sprout attendance reads', () => {
  test('bounds concurrent attendance chunks and retains ordering and every row', async () => {
    let running = 0;
    let peak = 0;
    const source = Array.from({ length: 20 }, (_, i) => i);
    const rows = await mapWithConcurrency(source, 5, async (i) => {
      peak = Math.max(peak, ++running);
      await new Promise(resolve => setTimeout(resolve, 2));
      running--;
      return i;
    });
    assert.equal(peak, 5);
    assert.deepEqual(rows, source);
  });
  test('retains all 17257 mirror rows across service pages', async () => {
    const source = Array.from({ length: 17257 }, (_, i) => i);
    const result = await readAllPages(async (from, to) => source.slice(from, to + 1));
    assert.deepEqual(result, source);
  });
  test('does not conceal a failed page as missing attendance', async () => {
    await assert.rejects(readAllPages(async () => { throw new Error('Read failed'); }), /Read failed/);
  });
  test('uses the Philippine date for overnight shifts', () => {
    assert.equal(sproutToday(new Date('2026-10-20T22:36:00Z')), '2026-10-21');
  });
});