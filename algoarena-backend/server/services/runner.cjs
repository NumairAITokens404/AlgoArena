// Runs in a disposable Node process. This is a local-development runner,
// not a security boundary for hostile submissions on a public service.
const vm = require('node:vm');
let payload = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { payload += chunk; });
process.stdin.on('end', () => {
  try {
    const { code, functionName, testCases, problemId } = JSON.parse(payload);
    const results = [];
    for (const test of testCases) {
      // Construct inputs inside the context; do not expose host callbacks/objects.
      const context = vm.createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false } });
      const invocation = `
        const args = ${JSON.stringify(test.args)};
        if (${problemId} === 10) {
          let head = null;
          for (let i = args[0].length - 1; i >= 0; i--) head = { val: args[0][i], next: head };
          args[0] = head;
        }
        let result = ${functionName}(...args);
        if (${problemId} === 6) result = args[0];
        if (${problemId} === 10) {
          const values = [], seen = new Set();
          while (result != null) {
            if (seen.has(result) || values.length > 10000) throw new Error('Returned list contains a cycle or is too long.');
            seen.add(result); values.push(result.val); result = result.next;
          }
          result = values;
        }
        JSON.stringify(result === undefined ? null : result);
      `;
      try {
        const script = new vm.Script(`"use strict";\n${code}\n${invocation}`);
        const output = script.runInContext(context, { timeout: 1000, microtaskMode: 'afterEvaluate' });
        results.push({ output: JSON.parse(output) });
      } catch (error) {
        results.push({ error: String(error.message).slice(0, 500), status: error.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT' ? 'TIME_LIMIT' : error.name === 'SyntaxError' ? 'COMPILE_ERROR' : 'ERROR' });
        break;
      }
    }
    process.stdout.write(JSON.stringify({ results }));
  } catch (error) {
    process.stdout.write(JSON.stringify({ error: String(error.message).slice(0, 500) }));
    process.exitCode = 1;
  }
});
