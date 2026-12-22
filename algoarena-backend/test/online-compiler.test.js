import test from 'node:test';
import assert from 'node:assert/strict';
import { onlineExecute, buildOnlineProgram } from '../server/services/online-compiler.js';
import { execute } from '../server/services/execution.js';
const problem = { id: 1, functionName: 'twoSum', starterCode: 'function twoSum(nums, target) {}', testCases: [{ args: [[2, 7], 9], expected: [0, 1] }, { args: [[3, 3], 6], expected: [0, 1], hidden: true }] };
const reply = (payload, status = 200) => new Response(JSON.stringify(payload), { status });
const ok = outputs => reply({ exit_code: 0, output: JSON.stringify({ results: outputs.map(output => ({ output })) }) });
test('remote request authenticates server-side and never sends expected answers', async () => {
  const result = await onlineExecute(problem, 'function twoSum(){return [0,1]}', 'JavaScript', { apiKey: 'private-test-key', fetchImpl: async (url, options) => {
    assert.equal(url, 'https://api.onlinecompiler.io/api/run-code-sync/');
    assert.equal(options.headers.Authorization, 'private-test-key');
    const body = JSON.parse(options.body);
    assert.equal(body.compiler, 'nodejs-24');
    assert.ok(options.signal);
    assert.ok(!options.body.includes('private-test-key'));
    assert.ok(!body.input.includes('expected'));
    assert.ok(!body.input.includes('hidden'));
    return ok([[0,1],[0,1]]);
  }});
  assert.deepEqual(result.results[0].output,[0,1]);
});
test('backend judges remote results instead of trusting provider verdicts', async () => {
  const accepted = await execute(problem, 'source', 'Python', { onlineCompilerKey: 'test', localExecution: false, fetchImpl: async () => ok([[0,1],[0,1]]) });
  assert.equal(accepted.status, 'ACCEPTED');
  const wrong = await execute(problem, 'source', 'Python', { onlineCompilerKey: 'test', localExecution: false, fetchImpl: async () => ok([[0,1],[1,0]]) });
  assert.equal(wrong.status, 'WRONG_ANSWER');
  assert.equal(wrong.passedTestCases, 1);
  assert.equal(wrong.message, 'A hidden test case failed.');
});
test('provider failures remain HTTP failures and never fall back to local execution', async () => {
  for (const [status, expected] of [[401,503],[403,503],[429,429],[500,503]]) {
    await assert.rejects(execute(problem, 'source', 'JavaScript', {onlineCompilerKey:'test',localExecution:true,fetchImpl:async()=>reply({error:'secret upstream diagnostics'},status)}), error => error.status===expected && !error.message.includes('secret'));
  }
  await assert.rejects(onlineExecute(problem,'source','Python',{apiKey:'test',fetchImpl:async()=>{throw new DOMException('secret','TimeoutError');}}), error=>error.status===504);
});
test('malformed, incomplete and oversized provider responses are rejected', async () => {
  for (const response of [new Response('not-json'), reply({}), reply({exit_code:0,output:'{"results":{}}'}), reply({exit_code:0,output:'{"results":[]}'}), new Response('x'.repeat(512*1024+1))]) {
    await assert.rejects(onlineExecute(problem,'source','Python',{apiKey:'test',fetchImpl:async()=>response}),error=>error.status===502);
  }
});
test('timeouts, compiler errors, runtime errors and truncated output are distinct', async () => {
  for (const [payload,language,status] of [
    [{exit_code:124},'Python','TIME_LIMIT'],
    [{exit_code:1,error:'code.cc: error: expected expression'},'C++','COMPILE_ERROR'],
    [{exit_code:1,error:'runtime exception'},'C++','ERROR'],
    [{exit_code:0,truncated:true},'JavaScript','ERROR'],
    [{exit_code:0,output:JSON.stringify({results:[{error:'Syntax error',status:'COMPILE_ERROR'}]})},'JavaScript','COMPILE_ERROR'],
  ]) {
    const result=await onlineExecute(problem,'source',language,{apiKey:'test',fetchImpl:async()=>reply(payload)});
    assert.equal(result.results[0].status,status);
  }
});
test('missing configuration and unsupported languages fail before network calls', async()=>{
  await assert.rejects(onlineExecute(problem,'source','Python'),e=>e.status===503);
  assert.throws(()=>buildOnlineProgram(problem,'source','Ruby'),e=>e.status===400);
  await assert.rejects(execute(problem,'source','Python',{onlineCompilerKey:'',localExecution:false}),e=>e.status===503);
});
