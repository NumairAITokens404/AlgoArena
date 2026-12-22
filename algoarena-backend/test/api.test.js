import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { initializeModels, User, Evaluation, Submission, QuizQuestion } from '../server/models.js';
import { seedProblems } from '../server/data/problems.js';
import { createAi } from '../server/services/ai.js';

let mongo, app, agent, user;
const code = 'function twoSum(nums,target){for(let i=0;i<nums.length;i++)for(let j=i+1;j<nums.length;j++)if(nums[i]+nums[j]===target)return [i,j];}';
before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri('algoarena-tests'));
  await initializeModels();
  await seedProblems();
  app = createApp({ ai: createAi({ apiKey: '' }), localExecution: true, onlineCompilerKey: '' });
  agent = request.agent(app);
  const response = await agent.post('/api/users/register').send({ name: 'Test User', email: 'TEST@example.com', password: 'password123' }).expect(201);
  user = response.body;
});
after(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
test('registration returns a safe payload, hashes passwords, and uses a session', async () => {
  assert.equal(user.email, 'test@example.com');
  assert.equal(typeof user.userId, 'number');
  assert.equal(user.password, undefined);
  const stored = await User.findById(user.userId).select('+password');
  assert.notEqual(stored.password, 'password123');
  await agent.get('/api/users/me').expect(200);
  await request(app).get(`/api/dashboard/user/${user.userId}`).expect(401);
  await agent.post('/api/users/register').send({ name: 'Again', email: 'test@example.com', password: 'password123' }).expect(409);
  await request(app).post('/api/users/login').send({ email: 'test@example.com', password: 'incorrect' }).expect(401);
});
test('seeds complete problems once and never exposes hidden test cases', async () => {
  await seedProblems();
  const { body } = await request(app).get('/api/problems').expect(200);
  assert.equal(body.length, 30);
  assert.equal(body[0].testCases, undefined);
  assert.equal(body[0].learning, undefined);
  assert.ok(body[0].examples.every(example => !example.hidden));
  await request(app).get('/api/problems/nope').expect(400);
  await request(app).get('/api/problems/999').expect(404);
});
test('guests can browse descriptions but cannot execute or submit code', async () => {
  await request(app).get('/api/problems').expect(200);
  await request(app).get('/api/problems/1').expect(200);
  const beforeCount = await Submission.countDocuments();
  await request(app).post('/api/code-execution/run').send({ problemId: 1, code, userId: user.userId }).expect(401);
  await request(app).post('/api/submissions').send({ problemId: 1, code, userId: user.userId }).expect(401);
  assert.equal(await Submission.countDocuments(), beforeCount);
});
test('attempt timing and client signals are saved, and attempts enforce ownership', async () => {
  const attempt = await agent.post('/api/attempts').send({ problemId: 1 }).expect(201);
  const signals = { activeEditingSeconds: 999, editEvents: 3, pasteEvents: 1, pastedCharacters: 130, largestInsertion: 130, tabSwitches: 1, focusLosses: 1, hiddenSeconds: 2 };
  const run = await agent.post('/api/code-execution/run').send({ problemId: 1, code: 'function twoSum(){return []}', attemptId: attempt.body.attemptId, signals }).expect(200);
  assert.equal(run.body.activity.available, true);
  assert.equal(run.body.activity.pasteEvents, 1);
  assert.ok(run.body.activity.activeEditingSeconds <= run.body.activity.elapsedSeconds);
  assert.match(run.body.activity.interpretation, /neither prove copying/);
  const stored = await Submission.findById(run.body.submissionId);
  assert.equal(stored.activity.tabSwitches, 1);
  const other = request.agent(app);
  await other.post('/api/users/register').send({ name: 'Attempt Test', email: 'attempt@example.com', password: 'password123' }).expect(201);
  await other.post('/api/code-execution/run').send({ problemId: 1, code, attemptId: attempt.body.attemptId, signals }).expect(403);
  await agent.post('/api/code-execution/run').send({ problemId: 2, code, attemptId: attempt.body.attemptId, signals }).expect(403);
  await agent.post('/api/code-execution/run').send({ problemId: 1, code, signals: { ...signals, pasteEvents: -1 } }).expect(400);
});
test('full practice journey saves answers, caches feedback, deduplicates quizzes and updates progress', async () => {
  const run = await agent.post('/api/code-execution/run').send({ problemId: 1, code, userId: 99999 }).expect(200);
  assert.equal(run.body.status, 'ACCEPTED');
  const submissionId = run.body.submissionId;
  assert.equal((await Submission.findById(submissionId)).userId, user.userId);
  const [first, second] = await Promise.all([1,2].map(() => agent.post('/api/quiz-questions/generate').send({ submissionId, problemId: 1 }).expect(200)));
  assert.equal(first.body.length, 5);
  assert.deepEqual(first.body.map(q => q.id), second.body.map(q => q.id));
  assert.equal(await QuizQuestion.countDocuments({ submissionId }), 5);
  await agent.post(`/api/quiz-questions/generate?submissionId=${submissionId}&problemId=1`).expect(200);
  await agent.post('/api/quiz-questions/generate').expect(400);
  await agent.post('/api/quiz-questions/generate').set('Origin', 'http://127.0.0.1:5173').send({ submissionId }).expect(200);
  await agent.post('/api/quiz-questions/generate').set('Origin', 'https://untrusted.example').send({ submissionId }).expect(403);
  await agent.get(`/api/evaluations/submission/${submissionId}/final-feedback`).expect(409);
  for (const q of first.body) {
    await agent.post('/api/quiz-answers').send({ submissionId, questionId: q.id, userId: 99999, answer: 'I compare each pair of distinct indices and return the pair that adds up to target.' }).expect(201);
  }
  const report = await agent.get(`/api/evaluations/submission/${submissionId}/final-feedback`).expect(200);
  assert.equal(report.body.provider, 'practice');
  assert.match(report.body.overallUnderstanding, /not been graded/);
  assert.equal(await Evaluation.countDocuments({ submissionId }), 0);
  const cached = await agent.get(`/api/evaluations/submission/${submissionId}/final-feedback`).expect(200);
  assert.deepEqual(cached.body, report.body);
  const dashboard = await agent.get(`/api/dashboard/user/${user.userId}`).expect(200);
  assert.equal(dashboard.body.solvedQuestions, 1);
  assert.equal(dashboard.body.progressHistory.length, 90);
  assert.equal(dashboard.body.progressHistory.at(-1).totalSolved, 1);
  assert.equal(dashboard.body.progressHistory.reduce((sum, day) => sum + day.solved, 0), 1);
  assert.equal(dashboard.body.overallPercentage, 3.3);
  assert.equal(dashboard.body.recommendations[0].problems[0].problemId, 2);
  await agent.post('/api/code-execution/run').send({ problemId: 1, code }).expect(200);
  assert.equal((await agent.get(`/api/dashboard/user/${user.userId}`)).body.solvedQuestions, 1);
});
test('account boundaries prevent reading or attaching answers to other users submissions', async () => {
  const other = request.agent(app);
  await other.post('/api/users/register').send({ name: 'Other', email: 'other@example.com', password: 'password123' }).expect(201);
  const submission = await Submission.findOne({ userId: user.userId });
  await other.get(`/api/dashboard/user/${user.userId}`).expect(403);
  await other.get(`/api/quiz-questions/submission/${submission.id}`).expect(403);
  await other.get(`/api/evaluations/submission/${submission.id}/final-feedback`).expect(403);
  await other.post('/api/quiz-questions/generate').send({ submissionId: submission.id }).expect(403);
  await agent.post('/api/quiz-answers').send({ submissionId: submission.id, questionId: 99999, answer: 'not valid' }).expect(400);
});
test('AI journey analyses the submitted code and grades all five answers once', async () => {
  let analyzed = 0, graded = 0, reported = 0;
  const ai = {
    enabled: true,
    analyze: async (_problem, actualCode, activity) => { assert.equal(activity.available, false); assert.equal(actualCode, code); analyzed++; return { approach: 'Brute Force', technique: 'Nested Loops', timeComplexity: 'O(n²)', spaceComplexity: 'O(1)', strengths: 'Checks pairs', improvementOpportunity: 'Avoid repeated lookups', optimalApproach: 'Hash Map', optimalTimeComplexity: 'O(n)', optimalSpaceComplexity: 'O(n)' }; },
    questions: async () => ['Explain your loops.', 'Why does it work?', 'What is the complexity?', 'Which edge cases matter?', 'How could you improve it?'],
    evaluate: async () => { graded++; return { understandingLevel: 'PARTIAL', feedback: 'Explain why the inner loop starts after the outer index.' }; },
    report: async (_problem, _code, _analysis, _evaluations, activity) => { assert.equal(activity.available, false); reported++; return { activitySummary: 'Activity was not recorded; authorship cannot be verified.', overallUnderstanding: 'You understand pair comparisons.', whatYouUnderstand: ['Pair enumeration'], whatYouShouldImprove: ['Complexity reasoning'], keyTakeaway: 'Nested loops compare many pairs.', nextFocus: 'Hash Map' }; },
  };
  const aiAgent = request.agent(createApp({ ai, localExecution: true, onlineCompilerKey: '' }));
  await aiAgent.post('/api/users/login').send({ email: 'test@example.com', password: 'password123' }).expect(200);
  const run = await aiAgent.post('/api/code-execution/run').send({ problemId: 1, code }).expect(200);
  const submissionId = run.body.submissionId;
  const quiz = await aiAgent.post('/api/quiz-questions/generate').send({ submissionId }).expect(200);
  for (const q of quiz.body) await aiAgent.post('/api/quiz-answers').send({ submissionId, questionId: q.id, answer: 'I test each pair.' }).expect(201);
  const [first, second] = await Promise.all([1,2].map(() => aiAgent.get(`/api/evaluations/submission/${submissionId}/final-feedback`).expect(200)));
  assert.equal(first.body.provider, 'gemini');
  assert.equal(first.body.activity.available, false);
  assert.match(first.body.activitySummary, /authorship cannot be verified/);
  assert.deepEqual(first.body, second.body);
  assert.equal(analyzed, 1); assert.equal(graded, 5); assert.equal(reported, 1);
  assert.equal(await Evaluation.countDocuments({ submissionId }), 5);
});
test('logout invalidates the session', async () => {
  await agent.post('/api/users/logout').expect(200);
  await agent.get('/api/users/me').expect(401);
});

test('public templates and Python submissions use the selected language end to end', {skip:process.platform!=='darwin'}, async()=>{
  await agent.post('/api/users/login').send({email:'test@example.com',password:'password123'}).expect(200);
  const problem=await request(app).get('/api/problems/1').expect(200);
  assert.deepEqual(problem.body.languages,['JavaScript','Python','C++']);
  assert.match(problem.body.starterCodes.Python,/def twoSum/);
  const attempt=await agent.post('/api/attempts').send({problemId:1}).expect(201);
  const result=await agent.post('/api/code-execution/run').send({problemId:1,language:'Python',attemptId:attempt.body.attemptId,code:'def twoSum(nums,target):\n    return next([i,j] for i in range(len(nums)) for j in range(i+1,len(nums)) if nums[i]+nums[j]==target)',signals:{activeEditingSeconds:0,editEvents:1,pasteEvents:0,pastedCharacters:0,largestInsertion:1,tabSwitches:2,focusLosses:2,hiddenSeconds:0}}).expect(200);
  assert.equal(result.body.status,'ACCEPTED');
  const saved=await Submission.findById(result.body.submissionId);
  assert.equal(saved.language,'Python'); assert.equal(saved.activity.tabSwitches,2);
  await agent.post('/api/code-execution/run').send({problemId:1,language:'Ruby',code:'something'}).expect(400);
});

test('a temporary grading failure resumes saved evaluations without repeating completed work', async () => {
  let analyzed = 0, gradingCalls = 0, reported = 0;
  const ai = {
    enabled: true,
    analyze: async () => { analyzed++; return { approach: 'Pair comparisons', timeComplexity: 'O(n²)', spaceComplexity: 'O(1)' }; },
    questions: async () => ['Approach?', 'Correctness?', 'Complexity?', 'Edge cases?', 'Improvement?'],
    evaluate: async () => {
      gradingCalls++;
      if (gradingCalls === 3) throw Object.assign(new Error('Synthetic temporary provider outage'), { status: 503 });
      return { understandingLevel: 'GOOD', feedback: 'The explanation is consistent with the code.' };
    },
    report: async () => { reported++; return { overallUnderstanding: 'You understand the implementation.', activitySummary: 'No activity recorded; authorship cannot be verified.' }; },
  };
  const client = request.agent(createApp({ ai, localExecution: true, onlineCompilerKey: '' }));
  await client.post('/api/users/login').send({ email: 'test@example.com', password: 'password123' }).expect(200);
  const run = await client.post('/api/code-execution/run').send({ problemId: 1, code }).expect(200);
  const submissionId = run.body.submissionId;
  const quiz = await client.post('/api/quiz-questions/generate').send({ submissionId }).expect(200);
  for (const question of quiz.body) await client.post('/api/quiz-answers').send({ submissionId, questionId: question.id, answer: 'I compare each pair of distinct indices.' }).expect(201);
  await client.get(`/api/evaluations/submission/${submissionId}/final-feedback`).expect(503);
  assert.equal(await Evaluation.countDocuments({ submissionId }), 2);
  const response = await client.get(`/api/evaluations/submission/${submissionId}/final-feedback`).expect(200);
  assert.equal(response.body.provider, 'gemini');
  assert.equal(await Evaluation.countDocuments({ submissionId }), 5);
  assert.equal(gradingCalls, 6); assert.equal(analyzed, 1); assert.equal(reported, 1);
  await client.get(`/api/evaluations/submission/${submissionId}/final-feedback`).expect(200);
  assert.equal(gradingCalls, 6); assert.equal(reported, 1);
});


test('remote execution works with local execution disabled and provider outages do not save submissions', async () => {
  let fail = false;
  const remote = request.agent(createApp({ ai: createAi({ apiKey: '' }), localExecution: false, onlineCompilerKey: 'test-key', compilerFetch: async () => fail ? new Response('{}', {status:503}) : new Response(JSON.stringify({exit_code:0,output:JSON.stringify({results:[{output:[0,1]},{output:[1,2]},{output:[0,1]},{output:[0,2]}]})})) }));
  await remote.post('/api/users/login').send({email:'test@example.com',password:'password123'}).expect(200);
  const health = await remote.get('/api/health').expect(200);
  assert.equal(health.body.executionProvider, 'onlinecompiler');
  assert.equal(health.body.executionEnabled, true);
  assert.equal((await remote.post('/api/code-execution/run').send({problemId:1,code})).body.status,'ACCEPTED');
  const before = await Submission.countDocuments();
  fail = true;
  await remote.post('/api/code-execution/run').send({problemId:1,code}).expect(503);
  assert.equal(await Submission.countDocuments(),before);
});
