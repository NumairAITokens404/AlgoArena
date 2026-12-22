import { Problem, Submission, Evaluation } from '../models.js';
import { buildProgressHistory } from './progress-history.js';
export async function understandingSummary(userId) {
  const evaluations = await Evaluation.find({ userId }).sort('_id');
  const groups = new Map();
  for (const item of evaluations) {
    if (!groups.has(item.concept)) groups.set(item.concept, { concept: item.concept, good: 0, partial: 0, poor: 0 });
    const group = groups.get(item.concept);
    group[item.understandingLevel.toLowerCase()]++;
  }
  return [...groups.values()].map(group => ({ ...group, status: group.poor > group.good ? 'WEAK' : group.partial > group.good ? 'PARTIAL' : 'GOOD' }));
}
export async function dashboard(userId) {
  const [problems, submissions, summary] = await Promise.all([
    Problem.find().sort('_id'), Submission.find({ userId, status: 'ACCEPTED' }), understandingSummary(userId),
  ]);
  const solved = new Set(submissions.map(s => s.problemId));
  const concepts = [...new Set(problems.map(p => p.concept))];
  const progress = concepts.map(concept => {
    const items = problems.filter(p => p.concept === concept);
    const solvedQuestions = items.filter(p => solved.has(p.id)).length;
    const assessed = summary.find(s => s.concept === concept);
    return {
      concept, solvedQuestions, totalQuestions: items.length,
      percentage: Math.round(solvedQuestions / items.length * 1000) / 10,
      status: assessed?.status === 'GOOD' ? 'GOOD' : solvedQuestions ? 'IMPROVING' : 'NOT ATTEMPTED YET',
    };
  }).sort((a, b) => b.percentage - a.percentage);
  const recommendations = progress.filter(p => p.status === 'IMPROVING').map(p => ({
    concept: p.concept,
    problems: problems.filter(item => item.concept === p.concept && !solved.has(item.id)).slice(0, 3).map(item => ({ problemId: item.id, title: item.title, description: item.description, concept: item.concept })),
  })).filter(group => group.problems.length);
  return {
    progressHistory: buildProgressHistory(submissions),
    solvedQuestions: solved.size, totalQuestions: problems.length,
    overallPercentage: problems.length ? Math.round(solved.size / problems.length * 1000) / 10 : 0,
    progress, conceptStatuses: progress.map(({ concept, status }) => ({ concept, status })), recommendations,
  };
}
