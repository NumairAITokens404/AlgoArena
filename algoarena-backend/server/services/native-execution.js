import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { signature, cppType } from './languages.js';
import { HttpError } from '../errors.js';

// Additional local-development runners. macOS sandbox denies network access and
// access to user files. Public hosting still requires a dedicated judge service.
function profile(directory) {
  const path = JSON.stringify(directory);
  return `(version 1)(deny default)(allow file-read* (literal "/"))(allow process*)(allow file-read-metadata (literal "/") (literal "/Library") (literal "/private") (literal "/private/var") (literal "/private/var/folders"))(allow sysctl-read)(allow mach-lookup)
    (allow file-read* file-map-executable (subpath "/usr") (subpath "/bin") (subpath "/System") (subpath "/Library/Developer") (subpath "/Applications/Xcode.app") (subpath "/private/var/db") (subpath "/dev") (subpath ${path}))
    (allow file-write* (subpath ${path}) (literal "/dev/null"))`;
}
function run(command, args, directory, input = '', timeout = 6000) {
  return new Promise(resolve => {
    const child = spawn('/usr/bin/sandbox-exec', ['-p', profile(directory), command, ...args], {
      cwd: directory, env: { PATH: '/usr/bin:/bin', HOME: directory, TMPDIR: directory }, detached: true, stdio: ['pipe', 'pipe', 'pipe'],
    });
    let output = '', errors = '', timedOut = false, exceeded = false, size = 0;
    const kill = () => { try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); } };
    const timer = setTimeout(() => { timedOut = true; kill(); }, timeout);
    const collect = (chunk, stderr) => { size += chunk.length; if (size > 256 * 1024) { exceeded = true; kill(); } else if (stderr) errors += chunk; else output += chunk; };
    child.stdout.on('data', c => collect(c, false)); child.stderr.on('data', c => collect(c, true));
    child.on('error', error => { clearTimeout(timer); resolve({ error: error.message, status: 'ERROR' }); });
    child.on('close', (code, signal) => {
      clearTimeout(timer); kill();
      resolve(timedOut || signal === 'SIGXCPU' || signal === 'SIGKILL' ? { error: 'Execution exceeded the time limit.', status: 'TIME_LIMIT' } : exceeded ? { error: 'Output exceeded the size limit.', status: 'ERROR' } : { output, errors, code });
    });
    child.stdin.on('error', () => {}); child.stdin.end(input);
  });
}
export const pythonRunner = `import sys, json, resource, contextlib, io, copy
resource.setrlimit(resource.RLIMIT_CPU, (4, 4))
resource.setrlimit(resource.RLIMIT_FSIZE, (262144, 262144))
payload = json.load(sys.stdin)
results = []
for test in payload['testCases']:
    try:
        env = {}
        with contextlib.redirect_stdout(io.StringIO()):
            exec(compile(payload['code'], '<solution>', 'exec'), env)
            args = copy.deepcopy(test['args'])
            if payload['problemId'] == 10:
                node = env.get('ListNode')
                if node is None:
                    class ListNode:
                        def __init__(self, val=0, next=None): self.val, self.next = val, next
                    node = ListNode
                head = None
                for value in reversed(args[0]): head = node(value, head)
                args[0] = head
            value = env[payload['functionName']](*args)
            if payload['problemId'] == 6: value = args[0]
            if payload['problemId'] == 10:
                values, seen = [], set()
                while value is not None:
                    if id(value) in seen or len(values) > 10000: raise ValueError('Returned list contains a cycle or is too long.')
                    seen.add(id(value)); values.append(value.val); value = value.next
                value = values
        results.append({'output': value})
    except BaseException as error:
        results.append({'error': str(error)[:500], 'status': 'COMPILE_ERROR' if isinstance(error, SyntaxError) else 'ERROR'})
        break
print(json.dumps({'results': results}, allow_nan=False))
`;
const headers = `#include <iostream>
#include <vector>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <map>
#include <set>
#include <stack>
#include <queue>
#include <deque>
#include <algorithm>
#include <numeric>
#include <cmath>
#include <climits>
#include <iomanip>
#include <stdexcept>
using namespace std;
template<class T> void emit(const T& v){cout << v;}
void emit(bool v){cout << (v ? "true" : "false");}
template<class T> void emit(const vector<T>& v){cout << "[";for(size_t i=0;i<v.size();i++){if(i)cout << ",";emit(v[i]);}cout << "]";}
`;
const literal = v => Array.isArray(v) ? `{${v.map(literal).join(',')}}` : JSON.stringify(v);
export function cppSource(problem, code) {
  const { id, types } = signature(problem);
  const cases = problem.testCases.map((test, n) => {
    const args = test.args.map((arg, i) => types[i] === 'list'
      ? `ListNode* a${i}=nullptr; for(int v: vector<int>${literal([...arg].reverse())}) a${i}=new ListNode(v,a${i});`
      : `${cppType[types[i]]} a${i}=${literal(arg)};`).join('\n');
    const call = `${problem.functionName}(${types.map((_, i) => `a${i}`).join(',')})`;
    const result = id === 6 ? `${call}; emit(a0);` : id === 10 ? `auto value=${call}; vector<int> values; unordered_set<ListNode*> seen; while(value){if(!seen.insert(value).second || values.size()>10000) throw runtime_error("Returned list contains a cycle or is too long."); values.push_back(value->val); value=value->next;} emit(values);` : `emit(${call});`;
    return `{${n ? 'cout << ",";' : ''} ${args} cout << "{\\\"output\\\":"; ${result} cout << "}";}`;
  }).join('\n');
  return `${headers}\n${code}\nint main(){cout << setprecision(17) << "{\\\"results\\\":[";${cases}cout << "]}";}`.replaceAll('\\"', '\\"');
}
export async function nativeExecute(problem, code, language) {
  if (process.platform !== 'darwin') throw new HttpError(503, 'Python and C++ local runners require macOS sandbox support on this server.');
  const directory = await realpath(await mkdtemp(join(tmpdir(), 'algoarena-run-')));
  try {
    let result;
    if (language === 'Python') {
      await writeFile(join(directory, 'runner.py'), pythonRunner);
      result = await run('/Library/Developer/CommandLineTools/usr/bin/python3', ['-I', '-B', join(directory, 'runner.py')], directory, JSON.stringify({ code, functionName: problem.functionName, problemId: problem.id ?? problem._id, testCases: problem.testCases }));
    } else {
      await writeFile(join(directory, 'solution.cpp'), cppSource(problem, code));
      const compiled = await run('/Library/Developer/CommandLineTools/usr/bin/clang++', ['-std=c++17', '-O1', '-isysroot', '/Library/Developer/CommandLineTools/SDKs/MacOSX.sdk', join(directory, 'solution.cpp'), '-o', join(directory, 'solution')], directory, '', 20000);
      if (compiled.error) return { results: [compiled] };
      if (compiled.code !== 0) return { results: [{ status: 'COMPILE_ERROR', error: compiled.errors.slice(0, 500) || 'C++ compilation failed.' }] };
      result = await run(join(directory, 'solution'), [], directory);
    }
    if (result.error) return { results: [result] };
    if (result.code !== 0) return { results: [{ status: 'ERROR', error: result.errors.slice(0, 500) || 'Execution stopped unexpectedly.' }] };
    try { return JSON.parse(result.output); }
    catch { return { results: [{ status: 'ERROR', error: 'Solution must return a serializable result without writing to standard output.' }] }; }
  } finally { await rm(directory, { recursive: true, force: true }); }
}
