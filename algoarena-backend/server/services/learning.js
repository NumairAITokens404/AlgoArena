import { Problem, Submission, QuizQuestion, QuizAnswer, Evaluation, Feedback, create } from '../models.js';
import { HttpError } from '../errors.js';
import { practiceQuestions } from './ai.js';

export function createLearning(ai) {
  const jobs = new Map();
  // Generation/evaluation must not run twice when a client retries or reloads.
  function exclusive(id, work) {
    if (jobs.has(id)) return jobs.get(id);
    const job = work().finally(() => jobs.delete(id));
    jobs.set(id, job);
    return job;
  }
  async function context(submissionId) {
    const submission = await Submission.findById(submissionId);
    if (!submission) throw new HttpError(404, 'Submission not found.');
    const problem = await Problem.findById(submission.problemId);
    if (!problem) throw new HttpError(404, 'Problem not found.');
    return { submission, problem };
  }
  async function analysisFor(submission, problem) {
    if (!submission.analysis) {
      submission.analysis = await ai.analyze(problem, submission.code, submission.activity, submission.language);
      await submission.save();
    }
    return submission.analysis;
  }
  async function evaluate(submission, problem, answers) {
    if (!ai.enabled || submission.quizProvider !== 'gemini') return [];
    const analysis = await analysisFor(submission, problem);
    const evaluations = [];
    for (const answer of answers) {
      let evaluation = await Evaluation.findOne({ answerId: answer.id });
      if (!evaluation) {
        const question = await QuizQuestion.findById(answer.questionId);
        const result = await ai.evaluate(problem, submission.code, analysis, question.question, answer.answer, submission.activity, submission.language);
        evaluation = await create(Evaluation, { ...result, concept: problem.concept, answerId: answer.id, questionId: question.id, submissionId: submission.id, userId: submission.userId });
      }
      evaluations.push(evaluation);
    }
    return evaluations;
  }
  return {
    generateQuestions: submissionId => exclusive(`quiz:${submissionId}`, async () => {
      const { submission, problem } = await context(submissionId);
      if (submission.status !== 'ACCEPTED') throw new HttpError(409, 'Pass all test cases before starting the quiz.');
      const existing = await QuizQuestion.find({ submissionId }).sort('questionNumber');
      if (existing.length) return existing;
      const provider = ai.enabled ? 'gemini' : 'practice';
      const questions = ai.enabled ? await ai.questions(problem, submission.code, await analysisFor(submission, problem), submission.activity, submission.language) : practiceQuestions(problem);
      // The unique index prevents duplicate question numbers.
      const created = [];
      for (let i = 0; i < questions.length; i++) {
        created.push(await create(QuizQuestion, { submissionId, problemId: problem.id, questionNumber: i + 1, question: questions[i], provider }));
      }
      submission.quizProvider = provider;
      await submission.save();
      return created;
    }),
    finalFeedback: submissionId => exclusive(`feedback:${submissionId}`, async () => {
      const cached = await Feedback.findOne({ submissionId });
      if (cached) return cached.report;
      const { submission, problem } = await context(submissionId);
      const questions = await QuizQuestion.find({ submissionId }).sort('questionNumber');
      const answers = await QuizAnswer.find({ submissionId });
      if (questions.length !== 5 || answers.length !== questions.length || !questions.every(q => answers.some(a => a.questionId === q.id))) {
        throw new HttpError(409, 'Answer every quiz question before requesting feedback.');
      }
      const evaluations = await evaluate(submission, problem, answers);
      let report;
      if (submission.quizProvider === 'gemini') {
        if (!ai.enabled) throw new HttpError(503, 'AI grading is unavailable. Restore the Gemini configuration and try again; your answers are saved.');
        const analysis = await analysisFor(submission, problem);
        report = { submissionId, ...analysis, ...await ai.report(problem, submission.code, analysis, evaluations, submission.activity, submission.language), provider: 'gemini' };
      } else {
        report = {
          submissionId, provider: 'practice', approach: 'Not assessed', timeComplexity: 'Not assessed', spaceComplexity: 'Not assessed',
          strengths: 'Your implementation passed all available test cases.',
          overallUnderstanding: 'Practice completed. Your answers are saved, but conceptual understanding has not been graded because AI assessment is not enabled.',
          whatYouUnderstand: [], whatYouShouldImprove: [],
          keyTakeaway: problem.learning.hint, nextFocus: problem.concept,
          optimalApproach: 'Not assessed', optimalTimeComplexity: 'Not assessed', optimalSpaceComplexity: 'Not assessed',
        };
      }
      report.activity = submission.activity || { available: false, interpretation: 'Activity was not recorded for this submission.' };
      report.feedback = JSON.stringify(report);
      await create(Feedback, { submissionId, report });
      return report;
    }),
  };
}
