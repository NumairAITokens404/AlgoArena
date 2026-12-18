import { config } from '../config.js';
import { onlineExecute } from './online-compiler.js';
import { nativeExecute } from './native-execution.js';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { performance } from 'node:perf_hooks';
import { HttpError } from '../errors.js';
const runner = fileURLToPath(new URL('./runner.cjs', import.meta.url));
let activeRuns = 0;
export async function execute(problem, code, language = 'JavaScript', { onlineCompilerKey = config.onlineCompilerKey, localExecution = config.localExecution, fetchImpl } = {}) {
  if (!onlineCompilerKey && !localExecution) throw new HttpError(503, 'Code execution is disabled. Configure ONLINE_COMPILER_API_KEY on the backend.');
  if (activeRuns >= 2) throw new HttpError(429, 'The runner is busy. Please try again shortly.');
  activeRuns++;
  const start = performance.now();
  try {
    const result = onlineCompilerKey ? await onlineExecute(problem, code, language, { apiKey: onlineCompilerKey, fetchImpl }) : language !== 'JavaScript' ? await nativeExecute(problem, code, language) : await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, ['--permission', `--allow-fs-read=${runner}`, '--max-old-space-size=64', runner], {
        env: {}, stdio: ['pipe', 'pipe', 'pipe'], cwd: fileURLToPath(new URL('.', import.meta.url)),
      });
      let output = '', size = 0, timedOut = false, tooLarge = false;
      const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, 6000);
      child.stdout.on('data', chunk => {
        size += chunk.length;
        if (size > 256 * 1024) { tooLarge = true; child.kill('SIGKILL'); }
        else output += chunk;
      });
      child.stderr.on('data', () => {});
      child.on('error', error => { clearTimeout(timer); reject(error); });
      child.on('close', () => {
        clearTimeout(timer);
        if (timedOut) return resolve({ results: [{ status: 'TIME_LIMIT', error: 'Execution exceeded the time limit.' }] });
        if (tooLarge) return resolve({ results: [{ status: 'ERROR', error: 'Output exceeded the size limit.' }] });
        try { resolve(JSON.parse(output)); }
        catch { resolve({ results: [{ status: 'ERROR', error: 'Execution stopped unexpectedly (possibly out of memory).' }] }); }
      });
      child.stdin.on('error', () => {});
      child.stdin.end(JSON.stringify({ code, functionName: problem.functionName, problemId: problem.id, testCases: problem.testCases }));
    });
    const totalTestCases = problem.testCases.length;
    if (!totalTestCases) throw new HttpError(422, 'This problem has no test cases.');
    let passedTestCases = 0;
    for (let i = 0; i < totalTestCases; i++) {
      const test = problem.testCases[i];
      const actual = result.results?.[i];
      if (!actual || actual.error || !isDeepStrictEqual(actual.output, test.expected)) {
        const message = test.hidden ? 'A hidden test case failed.' : actual?.error || `Expected ${JSON.stringify(test.expected)}; received ${JSON.stringify(actual?.output ?? null)}.`;
        return { status: actual?.status || 'WRONG_ANSWER', totalTestCases, passedTestCases, message, executionTime: Math.round(performance.now() - start) };
      }
      passedTestCases++;
    }
    return { status: 'ACCEPTED', totalTestCases, passedTestCases, message: 'All test cases passed.', executionTime: Math.round(performance.now() - start) };
  } finally { activeRuns--; }
}
