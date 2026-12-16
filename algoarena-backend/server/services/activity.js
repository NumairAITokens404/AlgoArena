export function summarizeActivity(attempt, signals, now = Date.now()) {
  if (!attempt || !signals) return { available: false, interpretation: 'Attempt activity was not recorded. Authorship cannot be verified.' };
  const elapsedSeconds = Math.max(0, Math.floor((now - new Date(attempt.startedAt).getTime()) / 1000));
  const activeEditingSeconds = Math.min(elapsedSeconds, signals.activeEditingSeconds);
  const flags = [];
  if (elapsedSeconds < 30) flags.push('Submitted within 30 seconds of the server-recorded attempt start.');
  if (signals.pasteEvents) flags.push(`${signals.pasteEvents} paste event(s) observed in the editor.`);
  if (signals.largestInsertion >= 100) flags.push('A large insertion was observed; paste, autofill or accessibility tools may cause this.');
  if (signals.tabSwitches) flags.push(`${signals.tabSwitches} page-hidden event(s) observed.`);
  if (signals.focusLosses) flags.push(`${signals.focusLosses} window focus loss(es) observed; these may overlap page-hidden events.`);
  return { available: true, elapsedSeconds, ...signals, activeEditingSeconds,
    reviewStatus: flags.length ? 'REVIEW_SIGNALS' : 'NO_FLAGS_OBSERVED', flags,
    interpretation: 'Elapsed time is server-observed. Editing, paste and focus counts are client-reported and can be incomplete or manipulated. These signals neither prove copying nor verify original authorship. Tab changes can have legitimate reasons. Do not penalize speed, paste, accessibility tools or focus changes alone.' };
}
