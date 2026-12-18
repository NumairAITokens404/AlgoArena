import { readFileSync } from 'node:fs';
import { pythonRunner, cppSource } from './native-execution.js';
import { HttpError } from '../errors.js';

const endpoint = 'https://api.onlinecompiler.io/api/run-code-sync/';
const javascriptRunner = readFileSync(new URL('./runner.cjs', import.meta.url), 'utf8');
const compilers = { JavaScript: 'nodejs-24', Python: 'python-3.14', 'C++': 'g++-15' };
const failure = (status, error) => ({ results: [{ status, error }] });

export function buildOnlineProgram(problem, code, language) {
  if (!compilers[language]) throw new HttpError(400, 'Unsupported programming language.');
  // Expected answers stay in our backend. Send only the input arguments to the sandbox.
  const safeProblem = { ...problem, id: problem.id ?? problem._id, testCases: problem.testCases.map(test => ({ args: test.args })) };
  const input = JSON.stringify({ code, functionName: problem.functionName, problemId: safeProblem.id, testCases: safeProblem.testCases });
  return {
    compiler: compilers[language],
    code: language === 'JavaScript' ? javascriptRunner : language === 'Python' ? pythonRunner.replace('resource.setrlimit(resource.RLIMIT_CPU, (4, 4))\n', '') : cppSource(safeProblem, code),
    input: language === 'C++' ? '' : input,
    time_limit: 5,
    memory_limit: 512,
  };
}

export async function onlineExecute(problem, code, language, { apiKey, fetchImpl = fetch, timeoutMs = 40000 } = {}) {
  if (!apiKey) throw new HttpError(503, 'Online compiler is not configured.');
  const program = buildOnlineProgram(problem, code, language);
  if (Buffer.byteLength(program.code) > 100000) throw new HttpError(422, 'This solution exceeds the compiler source-size limit.');
  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST', redirect: 'error',
      headers: { Authorization: apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(program), signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new HttpError(error.name === 'TimeoutError' || error.name === 'AbortError' ? 504 : 503,
      'The compiler service did not respond. Please try again shortly.');
  }
  // Never forward provider response bodies: they can contain source or sensitive inputs.
  if (!response.ok) throw new HttpError(response.status === 429 ? 429 : 503,
    response.status === 429 ? 'Compiler usage limit reached. Please try again later.' : 'The compiler service is unavailable. Please check the server configuration or try again later.');
  let result;
  try {
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 512 * 1024) { await reader.cancel(); throw new Error('Oversized response'); }
      chunks.push(Buffer.from(value));
    }
    result = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(502, 'The compiler returned an invalid response. Please try again.');
  }
  if (result.exit_code === 124 || result.signal === 'SIGXCPU') return failure('TIME_LIMIT', 'Execution exceeded the time limit.');
  if (result.truncated) return failure('ERROR', 'Output exceeded the size limit.');
  if (typeof result.exit_code !== 'number') throw new HttpError(502, 'The compiler returned an incomplete response. Please try again.');
  if (result.exit_code !== 0) {
    const compileError = language === 'C++' && /error:/i.test(result.error || '');
    return failure(compileError ? 'COMPILE_ERROR' : 'ERROR', compileError ? 'C++ compilation failed. Check your solution syntax and function signature.' : 'Execution stopped unexpectedly. Check your solution for runtime errors.');
  }
  let parsed;
  try { parsed = JSON.parse(result.output); }
  catch { return failure('ERROR', 'Solution must return a serializable result without writing to standard output.'); }
  if (!Array.isArray(parsed?.results) || !parsed.results.length || parsed.results.length > problem.testCases.length || (parsed.results.length < problem.testCases.length && !parsed.results.at(-1)?.error)) throw new HttpError(502, 'The compiler returned invalid test results.');
  return { results: parsed.results.map(item => {
    if (!item || typeof item !== 'object') return { status: 'ERROR', error: 'Invalid solution output.' };
    if (item.error) {
      const status = ['COMPILE_ERROR', 'TIME_LIMIT', 'ERROR'].includes(item.status) ? item.status : 'ERROR';
      return { status, error: status === 'COMPILE_ERROR' ? 'Compilation failed. Check your solution syntax.' : status === 'TIME_LIMIT' ? 'Execution exceeded the time limit.' : 'Your solution raised a runtime error.' };
    }
    return { output: item.output };
  }) };
}
