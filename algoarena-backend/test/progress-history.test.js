import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildProgressHistory } from '../server/services/progress-history.js';
const now = new Date('2026-12-18T12:00:00Z');
const solve = (problemId, createdAt, status = 'ACCEPTED') => ({ problemId, createdAt, status });
test('empty history contains every day with honest zero totals', () => {
  const history = buildProgressHistory([], now);
  assert.equal(history.length, 90);
  assert.equal(history.at(-1).date, '2026-12-18');
  assert.ok(history.every(day => day.solved === 0 && day.totalSolved === 0));
});
test('first solves deduplicate unsorted submissions and retain totals before the window', () => {
  const history = buildProgressHistory([
    solve(1, '2026-12-18T09:00:00Z'),
    solve(2, '2026-12-17T23:59:59Z'),
    solve(1, '2026-01-01T00:00:00Z'),
    solve(3, '2026-12-18T00:00:00Z'),
    solve(4, '2026-12-18T08:00:00Z', 'WRONG_ANSWER'),
    solve(5, '2026-12-19T00:00:00Z'),
    solve(6, 'invalid'),
  ], now, 3);
  assert.deepEqual(history, [
    { date: '2026-12-16', solved: 0, totalSolved: 1 },
    { date: '2026-12-17', solved: 1, totalSolved: 2 },
    { date: '2026-12-18', solved: 1, totalSolved: 3 },
  ]);
});
test('timestamps with timezone offsets are grouped by their UTC date', () => {
  const history = buildProgressHistory([solve(1, '2026-12-18T01:00:00+05:30')], now, 2);
  assert.equal(history[0].solved, 1);
  assert.equal(history[1].solved, 0);
});
