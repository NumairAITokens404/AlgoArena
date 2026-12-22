import test from 'node:test';
import assert from 'node:assert/strict';
import { createAi } from '../server/services/ai.js';
const questions = ['Approach?', 'Correctness?', 'Time?', 'Space?', 'Improvement?'];
test('temporary Gemini errors retry and recover with validated output', async () => {
  let calls = 0;
  const ai = createAi({ retryDelayMs: 0, client: { models: { generateContent: async () => {
    if (++calls < 3) throw Object.assign(new Error('temporary'), { status: 503 });
    return { text: JSON.stringify({ questions }) };
  } } } });
  assert.deepEqual(await ai.questions({ description: 'Two Sum' }, 'code', {}), questions);
  assert.equal(calls, 3);
});
test('permanent Gemini errors do not retry', async () => {
  let calls = 0;
  const ai = createAi({ retryDelayMs: 0, client: { models: { generateContent: async () => {
    calls++; throw Object.assign(new Error('unauthorized'), { status: 401 });
  } } } });
  await assert.rejects(ai.questions({ description: 'Two Sum' }, 'code', {}), /temporarily unavailable/);
  assert.equal(calls, 1);
});

test('Gemini receives the actual language, elapsed timing and tab-switch metrics with limitations', async()=>{
  const prompts=[];
  const ai=createAi({client:{models:{generateContent:async input=>{prompts.push(input.contents);return {text:JSON.stringify({questions})};}}}});
  await ai.questions({description:'Two Sum'},'def twoSum(nums,target): pass',{}, {available:true,elapsedSeconds:120,activeEditingSeconds:75,tabSwitches:2,focusLosses:3},'Python');
  assert.match(prompts[0],/"language":"Python"/);
  assert.match(prompts[0],/"elapsedSeconds":120/);
  assert.match(prompts[0],/"tabSwitches":2/);
  assert.match(prompts[0],/never infer cheating or original authorship/);
});
