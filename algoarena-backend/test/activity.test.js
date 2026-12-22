import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeActivity } from '../server/services/activity.js';
const signals = { activeEditingSeconds: 40, editEvents: 20, pasteEvents: 0, pastedCharacters: 0, largestInsertion: 1, tabSwitches: 0, focusLosses: 0, hiddenSeconds: 0 };
test('missing tracking is unknown rather than verified', () => {
  assert.equal(summarizeActivity(null, signals).available, false);
});
test('elapsed time uses the server timestamp and caps claimed editing duration', () => {
  const result = summarizeActivity({ startedAt: new Date(1000) }, signals, 11000);
  assert.equal(result.elapsedSeconds, 10);
  assert.equal(result.activeEditingSeconds, 10);
  assert.match(result.flags[0], /30 seconds/);
});
test('long elapsed time is not authorship verification and focus signals are contextual', () => {
  const clean = summarizeActivity({ startedAt: new Date(0) }, signals, 120000);
  assert.equal(clean.reviewStatus, 'NO_FLAGS_OBSERVED');
  assert.match(clean.interpretation, /neither prove copying nor verify/);
  const flagged = summarizeActivity({ startedAt: new Date(0) }, { ...signals, pasteEvents: 2, largestInsertion: 130, tabSwitches: 3, focusLosses: 4 }, 120000);
  assert.equal(flagged.flags.length, 4);
  assert.equal(flagged.reviewStatus, 'REVIEW_SIGNALS');
});
