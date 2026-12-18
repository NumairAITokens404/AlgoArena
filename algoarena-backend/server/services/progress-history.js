// Daily first-time solves use UTC consistently across clients and timezones.
const DAY = 86400000;
export function buildProgressHistory(submissions, now = new Date(), days = 90) {
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const start = end - (days - 1) * DAY;
  const firstSolves = new Map();
  for (const submission of submissions) {
    if (submission.status !== 'ACCEPTED') continue;
    const time = new Date(submission.createdAt).getTime();
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const previous = firstSolves.get(submission.problemId);
    if (previous === undefined || time < previous) firstSolves.set(submission.problemId, time);
  }
  let total = 0;
  const counts = new Map();
  for (const time of firstSolves.values()) {
    if (time < start) total++;
    else {
      const date = new Date(time).toISOString().slice(0, 10);
      counts.set(date, (counts.get(date) || 0) + 1);
    }
  }
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(start + index * DAY).toISOString().slice(0, 10);
    const solved = counts.get(date) || 0;
    total += solved;
    return { date, solved, totalSolved: total };
  });
}
