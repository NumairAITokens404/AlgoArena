// Opt-in live smoke test: uses Gemini quota and an isolated disposable database.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { config } from '../algoarena-backend/server/config.js';
import { initializeModels } from '../algoarena-backend/server/models.js';
import { seedProblems } from '../algoarena-backend/server/data/problems.js';
import { createApp } from '../algoarena-backend/server/app.js';

if (!config.geminiKey || config.geminiKey.includes('PASTE_YOUR')) throw new Error('Configure the private backend .env first.');
let database;
async function providerRequest(label, requestFactory) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await requestFactory();
    if (response.status === 200) return response;
    if (![429, 502, 503, 504].includes(response.status) || attempt === 2) {
      assert.equal(response.status, 200, `${label}: HTTP ${response.status}; ${response.body?.message || 'request failed'}`);
    }
    const delay = 5000 * 2 ** attempt;
    console.log(`${label}: provider temporarily unavailable; retrying the saved stage in ${delay / 1000}s…`);
    await new Promise(resolve => setTimeout(resolve, delay));
  }
}
try {
  database = await MongoMemoryServer.create({ binary: { downloadDir: config.mongoCachePath } });
  await mongoose.connect(database.getUri('algoarena-live-smoke'));
  await initializeModels();
  await seedProblems();
  const app = createApp({ localExecution: true });
  const user = request.agent(app);
  await user.post('/api/users/register').send({ name: 'Synthetic Smoke Test', email: 'smoke@example.com', password: 'TemporarySmoke123!' }).expect(201);
  const attempt = await user.post('/api/attempts').send({ problemId: 1 }).expect(201);
  const language = process.argv.includes('--python') ? 'Python' : 'JavaScript';
  const pythonCode = 'def twoSum(nums,target):\n    seen={}\n    for i,n in enumerate(nums):\n        if target-n in seen: return [seen[target-n],i]\n        seen[n]=i';
  const run = await user.post('/api/code-execution/run').send({
    problemId: 1, language,
    code: language === 'Python' ? pythonCode : 'function twoSum(nums,target){const seen=new Map();for(let i=0;i<nums.length;i++){const other=target-nums[i];if(seen.has(other))return [seen.get(other),i];seen.set(nums[i],i);}}',
    attemptId: attempt.body.attemptId,
    signals: { activeEditingSeconds: 1, editEvents: 4, pasteEvents: 1, pastedCharacters: 170, largestInsertion: 170, tabSwitches: 2, focusLosses: 2, hiddenSeconds: 1 },
  }).expect(200);
  assert.equal(run.body.status, 'ACCEPTED');
  const submissionId = run.body.submissionId;
  console.log('Code accepted. Generating five live Gemini questions…');
  const quiz = await providerRequest('Question generation', () => user.post('/api/quiz-questions/generate').send({ submissionId, problemId: 1 }));
  assert.equal(quiz.body.length, 5);
  const explanations = [
    'I scan the array left to right and store earlier values and their indices in a Map. At each index I look up target minus the current value. A match gives two distinct indices because I look up before inserting.',
    'For [2,7,11,15] and target 9, store 2 at index 0. At index 1 the complement of 7 is 2, so return [0,1]. The Map invariant is that it contains earlier values only.',
    'Expected time is O(n), assuming average constant-time Map lookup and insertion, and auxiliary space is O(n). A brute-force nested-loop solution uses O(n squared) time and O(1) space.',
    'Duplicate values such as [3,3] with target 6 work because lookup happens before insertion. Negative values and zero also work. Exactly one valid pair is guaranteed; otherwise the function would need an explicit no-solution return.',
    'This Map solution already improves brute force by avoiding repeated pair comparisons. It trades O(n) storage for expected linear time. Sorting and two pointers would require preserving original indices and sorting costs O(n log n).',
  ];
  for (let i = 0; i < quiz.body.length; i++) await user.post('/api/quiz-answers').send({ submissionId, questionId: quiz.body[i].id, answer: explanations[i] }).expect(201);
  console.log('Answers saved. Evaluating them and generating the live Gemini summary…');
  const response = await providerRequest('Answer grading and report', () => user.get(`/api/evaluations/submission/${submissionId}/final-feedback`));
  const report = response.body;
  await mkdir(new URL('../.cache/', import.meta.url), { recursive: true });
  await writeFile(new URL('../.cache/gemini-smoke-report.json', import.meta.url), JSON.stringify({model:config.geminiModel, language, report},null,2));
  assert.equal(report.provider, 'gemini');
  assert.ok(report.activitySummary?.length > 20);
  assert.equal(report.activity.pasteEvents, 1);
  assert.equal(report.activity.tabSwitches, 2);
  assert.equal(typeof report.activity.elapsedSeconds, 'number');
  assert.match(report.activitySummary, /tab|switch|focus|hidden/i);
  assert.ok(report.overallUnderstanding);
  const evaluations = await user.get(`/api/evaluations/submission/${submissionId}`).expect(200);
  assert.equal(evaluations.body.length, 5);
  const cached = await user.get(`/api/evaluations/submission/${submissionId}/final-feedback`).expect(200);
  assert.deepEqual(cached.body, report);
  await mkdir(new URL('../.cache/', import.meta.url), { recursive: true });
  await writeFile(new URL('../.cache/gemini-smoke-report.json', import.meta.url), JSON.stringify({ model: config.geminiModel, language, questions: quiz.body, evaluations: evaluations.body, report }, null, 2));
  console.log(JSON.stringify({ passed: true, model: config.geminiModel, language, evaluatedAnswers: evaluations.body.length, approach: report.approach, activitySummary: report.activitySummary }));
} catch (error) {
  console.error('Live Gemini smoke test failed:', error.status || error.name, String(error.message).slice(0,1000));
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
  if (database) await database.stop();
}
