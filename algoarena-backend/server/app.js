import { summarizeActivity } from './services/activity.js';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { User, Problem, Attempt, Submission, QuizQuestion, QuizAnswer, Evaluation, create } from './models.js';
import { issueSession, requireUser, logout } from './auth.js';
import { HttpError, positiveId } from './errors.js';
import { publicProblem } from './data/problems.js';
import { createAi } from './services/ai.js';
import { languages } from './services/languages.js';
import { execute } from './services/execution.js';
import { createLearning } from './services/learning.js';
import { dashboard, understandingSummary } from './services/dashboard.js';

const credentials = z.object({ email: z.string().trim().toLowerCase().email().max(254), password: z.string().min(6).max(72) });
const registration = credentials.extend({ name: z.string().trim().min(1).max(100) });
const signalsSchema = z.object({
  activeEditingSeconds: z.number().int().min(0).max(604800),
  editEvents: z.number().int().min(0).max(1000000),
  pasteEvents: z.number().int().min(0).max(1000000),
  pastedCharacters: z.number().int().min(0).max(10000000),
  largestInsertion: z.number().int().min(0).max(10000000),
  tabSwitches: z.number().int().min(0).max(1000000),
  focusLosses: z.number().int().min(0).max(1000000),
  hiddenSeconds: z.number().int().min(0).max(604800),
});
const executionInput = z.object({ problemId: z.coerce.number().int().positive(), code: z.string().trim().min(1).max(50000), language: z.enum(languages).default('JavaScript'), attemptId: z.number().int().positive().optional(), signals: signalsSchema.optional() });
const quizInput = z.object({ submissionId: z.coerce.number().int().positive(), problemId: z.coerce.number().int().positive().optional() });
const answerInput = z.object({ questionId: z.coerce.number().int().positive(), submissionId: z.coerce.number().int().positive(), answer: z.string().trim().min(1).max(10000) });

export function createApp({ ai = createAi(), localExecution = config.localExecution, onlineCompilerKey = config.onlineCompilerKey, compilerFetch } = {}) {
  const app = express();
  const learning = createLearning(ai);
  app.disable('x-powered-by');
  const allowedOrigins = new Set([config.clientOrigin, ...(!config.production ? ['http://127.0.0.1:5173', 'http://localhost:5173'] : []), `http://localhost:${config.port}`, `http://127.0.0.1:${config.port}`]);
  app.use(cors({ origin(origin, callback) { callback(null, !origin || allowedOrigins.has(origin)); }, credentials: true }));
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers.origin && !allowedOrigins.has(req.headers.origin)) {
      return next(new HttpError(403, 'This origin is not allowed.'));
    }
    next();
  });
  app.use(express.json({ limit: '128kb' }));
  app.use(cookieParser());
  // Keep credential guessing and account creation bounded for the local API.
  const attempts = new Map();
  app.use('/api/users', (req, _res, next) => {
    if (req.method !== 'POST' || !['/login', '/register'].includes(req.path)) return next();
    const now = Date.now();
    for (const [key, item] of attempts) if (item.reset < now) attempts.delete(key);
    const key = req.ip;
    const entry = attempts.get(key) || { count: 0, reset: now + 60000 };
    if (++entry.count > 30) throw new HttpError(429, 'Too many attempts. Please wait a minute.');
    attempts.set(key, entry);
    next();
  });
  app.get('/api/health', (_req, res) => res.json({ status: 'ok', backend: 'node-express', database: 'mongodb', aiEnabled: ai.enabled, executionEnabled: Boolean(onlineCompilerKey || localExecution), executionProvider: onlineCompilerKey ? 'onlinecompiler' : localExecution ? 'local' : 'disabled' }));
  app.get('/api/test', (_req, res) => res.json({ message: 'AlgoArena Node API is running.' }));
  app.post('/api/users/register', async (req, res) => {
    const input = registration.parse(req.body);
    if (await User.exists({ email: input.email })) throw new HttpError(409, 'An account with this email already exists.');
    const user = await create(User, { ...input, password: await bcrypt.hash(input.password, 12) });
    res.status(201).json(await issueSession(res, user));
  });
  app.post('/api/users/login', async (req, res) => {
    const input = credentials.parse(req.body);
    const user = await User.findOne({ email: input.email }).select('+password');
    if (!user || !await bcrypt.compare(input.password, user.password)) throw new HttpError(401, 'Invalid email or password.');
    res.json(await issueSession(res, user));
  });
  app.post('/api/users/logout', logout);
  app.get('/api/users/me', requireUser, async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) throw new HttpError(401, 'Please log in again.');
    res.json({ userId: user.id, name: user.name, email: user.email });
  });
  app.get('/api/problems', async (_req, res) => res.json((await Problem.find().sort('_id')).map(publicProblem)));
  app.get('/api/problems/:id', async (req, res) => {
    const problem = await Problem.findById(positiveId(req.params.id));
    if (!problem) throw new HttpError(404, 'Problem not found.');
    res.json(publicProblem(problem));
  });

  app.use('/api', requireUser);
  // Existing userId payloads are accepted for frontend compatibility, but never
  // grant authority: every private resource belongs to the authenticated session.
  function ownUser(req) {
    const userId = positiveId(req.params.userId);
    if (userId !== req.userId) throw new HttpError(403, 'You cannot access another account.');
    return userId;
  }
  async function ownSubmission(req, submissionId) {
    const submission = await Submission.findById(positiveId(submissionId));
    if (!submission) throw new HttpError(404, 'Submission not found.');
    if (submission.userId !== req.userId) throw new HttpError(403, 'You cannot access this submission.');
    return submission;
  }
  app.post('/api/attempts', async (req, res) => {
    const problemId = positiveId(req.body?.problemId);
    if (!await Problem.exists({ _id: problemId })) throw new HttpError(404, 'Problem not found.');
    const attempt = await create(Attempt, { userId: req.userId, problemId, startedAt: new Date() });
    res.status(201).json({ attemptId: attempt.id, startedAt: attempt.startedAt });
  });
  async function run(req, res) {
    if (!onlineCompilerKey && !localExecution) throw new HttpError(503, 'Code execution is disabled on this server.');
    const input = executionInput.parse(req.body);
    const problem = await Problem.findById(input.problemId);
    if (!problem) throw new HttpError(404, 'Problem not found.');
    let attempt;
    if (input.attemptId) {
      attempt = await Attempt.findById(input.attemptId);
      if (!attempt || attempt.userId !== req.userId || attempt.problemId !== input.problemId) throw new HttpError(403, 'Attempt does not belong to this account and problem.');
    }
    const activity = summarizeActivity(attempt, input.signals);
    const result = await execute(problem, input.code, input.language, { onlineCompilerKey, localExecution, fetchImpl: compilerFetch });
    const submission = await create(Submission, { ...input, activity, userId: req.userId, status: result.status, executionTime: result.executionTime });
    res.json({ ...result, activity, submissionId: submission.id });
  }
  app.post('/api/code-execution/run', run);
  app.post('/api/submissions', run);
  app.get('/api/submissions/user/:userId', async (req, res) => res.json(await Submission.find({ userId: ownUser(req) }).sort('-_id').select('-analysis')));
  app.get('/api/submissions/problem/:problemId', async (req, res) => res.json(await Submission.find({ userId: req.userId, problemId: positiveId(req.params.problemId) }).select('-analysis')));
  app.get('/api/code-execution/test-cases/:problemId', async (req, res) => {
    const problem = await Problem.findById(positiveId(req.params.problemId));
    if (!problem) throw new HttpError(404, 'Problem not found.');
    res.json(problem.testCases.filter(test => !test.hidden));
  });
  app.post('/api/quiz-questions/generate', async (req, res) => {
    const input = quizInput.parse(req.body ?? req.query);
    const submission = await ownSubmission(req, input.submissionId);
    if (input.problemId != null && input.problemId !== submission.problemId) throw new HttpError(400, 'Problem does not match the submission.');
    res.json(await learning.generateQuestions(submission.id));
  });
  app.get('/api/quiz-questions/submission/:submissionId', async (req, res) => {
    const submission = await ownSubmission(req, req.params.submissionId);
    res.json(await QuizQuestion.find({ submissionId: submission.id }).sort('questionNumber'));
  });
  app.post('/api/quiz-answers', async (req, res) => {
    const input = answerInput.parse(req.body);
    await ownSubmission(req, input.submissionId);
    const question = await QuizQuestion.findById(input.questionId);
    if (!question || question.submissionId !== input.submissionId) throw new HttpError(400, 'Question does not belong to this submission.');
    const existing = await QuizAnswer.findOne({ submissionId: input.submissionId, questionId: input.questionId });
    if (existing) {
      if (existing.answer !== input.answer) throw new HttpError(409, 'This question has already been answered.');
      return res.json(existing);
    }
    res.status(201).json(await create(QuizAnswer, { ...input, userId: req.userId }));
  });
  app.get('/api/quiz-answers/submission/:submissionId', async (req, res) => {
    const submission = await ownSubmission(req, req.params.submissionId);
    res.json(await QuizAnswer.find({ submissionId: submission.id }).sort('_id'));
  });
  app.get('/api/quiz-answers/user/:userId', async (req, res) => res.json(await QuizAnswer.find({ userId: ownUser(req) }).sort('_id')));
  const finalFeedback = async (req, res) => {
    const submission = await ownSubmission(req, req.params.submissionId);
    res.json(await learning.finalFeedback(submission.id));
  };
  app.get('/api/evaluations/submission/:submissionId/final-feedback', finalFeedback);
  app.get('/api/final-feedback/submission/:submissionId', finalFeedback);
  app.get('/api/evaluations/submission/:submissionId', async (req, res) => {
    const submission = await ownSubmission(req, req.params.submissionId);
    res.json(await Evaluation.find({ submissionId: submission.id }));
  });
  app.get('/api/evaluations/user/:userId', async (req, res) => res.json(await Evaluation.find({ userId: ownUser(req) }).sort('_id')));
  app.get('/api/evaluations/user/:userId/summary', async (req, res) => res.json(await understandingSummary(ownUser(req))));
  app.get('/api/evaluations/user/:userId/recommendations', async (req, res) => res.json((await dashboard(ownUser(req))).recommendations.flatMap(group => group.problems)));
  app.get('/api/evaluations/user/:userId/concept-status', async (req, res) => res.json((await dashboard(ownUser(req))).conceptStatuses));
  app.get('/api/dashboard/user/:userId', async (req, res) => res.json(await dashboard(ownUser(req))));
  app.use('/api', (_req, res) => res.status(404).json({ message: 'API endpoint not found.' }));
  const frontend = fileURLToPath(new URL('../../algoarena-frontend/dist', import.meta.url));
  if (existsSync(frontend)) {
    app.use(express.static(frontend));
    app.get('/{*splat}', (_req, res) => res.sendFile(`${frontend}/index.html`));
  }
  app.use((error, _req, res, _next) => {
    if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; ') });
    if (error.code === 11000) return res.status(409).json({ message: 'This record already exists. Please refresh and try again.' });
    const status = error.status || 500;
    if (status >= 500) console.error(error);
    res.status(status).json({ message: status === 500 ? 'An unexpected server error occurred.' : error.message });
  });
  return app;
}
